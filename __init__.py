import asyncio
import json
import mimetypes
import os
import re
import time
import urllib.parse
import uuid
from aiohttp import web
from server import PromptServer

try:
    import folder_paths
except Exception:
    folder_paths = None

from .config_store import ConfigStore
from .skills_store import SkillsStore
from .ai_engine import ComfyAiChatEngine, detect_local_clis, detect_local_downloaders, translate_to_zh

NODE_CLASS_MAPPINGS = {}
NODE_DISPLAY_NAME_MAPPINGS = {}
WEB_DIRECTORY = "./web"

PLUGIN_DIR = os.path.dirname(os.path.abspath(__file__))
FALLBACK_UPLOAD_DIR = os.path.join(PLUGIN_DIR, "data", "uploads")
SESSIONS_FILE = os.path.join(PLUGIN_DIR, "data", "sessions.json")

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"}
TEXT_EXTS = {".json", ".txt", ".md", ".py", ".yaml", ".yml", ".csv", ".js", ".ts", ".css", ".html", ".xml", ".toml"}
MEDIA_EXTS = {".mp4", ".webm", ".mov", ".mkv", ".avi", ".mp3", ".wav", ".flac", ".ogg", ".m4a"}

_config_store = ConfigStore()
_skills_store = SkillsStore()
_ai_engine = ComfyAiChatEngine(_config_store, _skills_store)


def _read_sessions_file():
    if not os.path.exists(SESSIONS_FILE):
        return {"sessions": [], "activeSessionId": None}
    try:
        with open(SESSIONS_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict) and isinstance(data.get("sessions"), list):
            return {
                "sessions": data["sessions"],
                "activeSessionId": data.get("activeSessionId"),
            }
    except Exception:
        pass
    return {"sessions": [], "activeSessionId": None}


def _write_sessions_file(payload):
    os.makedirs(os.path.dirname(SESSIONS_FILE), exist_ok=True)
    sessions = payload.get("sessions") if isinstance(payload, dict) else []
    if not isinstance(sessions, list):
        sessions = []
    clean = {
        "sessions": sessions[:60],
        "activeSessionId": payload.get("activeSessionId") if isinstance(payload, dict) else None,
        "updatedAt": int(time.time() * 1000),
    }
    tmp_path = SESSIONS_FILE + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(clean, f, ensure_ascii=False, indent=2)
    os.replace(tmp_path, SESSIONS_FILE)
    return clean


def _get_comfy_input_dir():
    if folder_paths is not None and hasattr(folder_paths, "get_input_directory"):
        try:
            d = folder_paths.get_input_directory()
            if d:
                os.makedirs(d, exist_ok=True)
                return d, True
        except Exception:
            pass
    os.makedirs(FALLBACK_UPLOAD_DIR, exist_ok=True)
    return FALLBACK_UPLOAD_DIR, False


def _safe_filename(raw_name):
    base = os.path.basename(str(raw_name or "upload.bin")).strip()
    base = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", base)
    if not base or base in (".", ".."):
        base = f"upload_{int(time.time())}.bin"
    return base


def _allocate_unique_path(directory, filename):
    stem, ext = os.path.splitext(filename)
    candidate = filename
    full_path = os.path.join(directory, candidate)
    counter = 1
    while os.path.exists(full_path):
        candidate = f"{stem}_{counter}{ext}"
        full_path = os.path.join(directory, candidate)
        counter += 1
    return candidate, full_path


def _register_routes():
    routes = PromptServer.instance.routes
    instance_id = uuid.uuid4().hex

    @routes.get("/comfyui_ai_chat/restart-status")
    async def restart_status(request):
        # Manager may register after this plugin. Prefer POST when both methods exist.
        methods = {r.method for r in routes if isinstance(r, web.RouteDef) and r.path == "/manager/reboot"}
        return web.json_response(
            {
                "instanceId": instance_id,
                "rebootMethod": next((method for method in ("POST", "GET") if method in methods), None),
                "queueRemaining": PromptServer.instance.prompt_queue.get_tasks_remaining(),
                "chatBusy": bool(_ai_engine.active_tasks),
            },
            headers={"Cache-Control": "no-store"},
        )

    @routes.get("/comfyui_ai_chat/config")
    async def get_config(request):
        return web.json_response(_config_store.get())

    @routes.post("/comfyui_ai_chat/config")
    async def update_config(request):
        patch = await request.json()
        updated = _config_store.update(patch)
        await _ai_engine.close_all_sessions()
        return web.json_response(updated)

    @routes.get("/comfyui_ai_chat/detect-local")
    async def detect_local(request):
        data = detect_local_clis()
        data["cachedCatalog"] = _ai_engine.get_cached_catalog()
        return web.json_response(data)

    @routes.get("/comfyui_ai_chat/detect-downloaders")
    async def detect_downloaders_get(request):
        dl_cfg = (_config_store.get().get("downloader") or {})
        data = await detect_local_downloaders(dl_cfg)
        return web.json_response({"ok": True, **data})

    @routes.post("/comfyui_ai_chat/detect-downloaders")
    async def detect_downloaders_post(request):
        body = {}
        try:
            body = await request.json()
        except Exception:
            pass
        base_dl = dict(_config_store.get().get("downloader") or {})
        if isinstance(body, dict):
            for k in ("mode", "gopeedApiUrl", "gopeedToken", "idmPath", "idmSilent", "aria2RpcUrl", "aria2Secret", "customCommand"):
                if k in body and body[k] is not None:
                    base_dl[k] = body[k]
        data = await detect_local_downloaders(base_dl)
        return web.json_response({"ok": True, **data})

    @routes.post("/comfyui_ai_chat/models")
    async def list_models(request):
        body = {}
        try:
            body = await request.json()
        except Exception:
            pass
        res = await _ai_engine.list_available_models(
            mode=body.get("mode"),
            engine=body.get("engine"),
            command=body.get("command"),
            base_url=body.get("baseUrl"),
            api_key=body.get("apiKey"),
            provider=body.get("provider"),
            proxy_url=body.get("proxyUrl"),
            refresh=bool(body.get("refresh")),
        )
        return web.json_response(res)

    @routes.get("/comfyui_ai_chat/skills")
    async def get_skills(request):
        return web.json_response(_skills_store.list_payload())

    @routes.post("/comfyui_ai_chat/skills")
    async def save_skill(request):
        try:
            body = await request.json()
            saved = _skills_store.save_user_skill(body)
            return web.json_response({"ok": True, "skill": saved, **_skills_store.list_payload()})
        except Exception as e:
            return web.json_response({"ok": False, "error": str(e)}, status=400)

    @routes.delete("/comfyui_ai_chat/skills/{skill_id}")
    async def delete_skill(request):
        skill_id = request.match_info.get("skill_id", "")
        deleted = _skills_store.delete_user_skill(skill_id)
        return web.json_response({"ok": deleted, **_skills_store.list_payload()})

    @routes.get("/comfyui_ai_chat/sessions")
    async def get_sessions(request):
        return web.json_response({"ok": True, **_read_sessions_file()})

    @routes.post("/comfyui_ai_chat/sessions")
    async def save_sessions(request):
        try:
            body = await request.json()
            saved = _write_sessions_file(body)
            return web.json_response({"ok": True, "count": len(saved["sessions"])})
        except Exception as e:
            return web.json_response({"ok": False, "error": str(e)}, status=500)

    @routes.post("/comfyui_ai_chat/upload")
    async def upload_file(request):
        try:
            reader = await request.multipart()
            if reader is None:
                return web.json_response({"ok": False, "error": "未收到上传数据"}, status=400)
            part = None
            while True:
                field = await reader.next()
                if field is None:
                    break
                if field.name in ("file", "image", "upload"):
                    part = field
                    break
            if part is None:
                return web.json_response({"ok": False, "error": "缺少 file 字段"}, status=400)

            orig_name = _safe_filename(part.filename or "upload.bin")
            ext = os.path.splitext(orig_name)[1].lower()
            raw_bytes = bytearray()
            max_bytes = 50 * 1024 * 1024
            while True:
                chunk = await part.read_chunk(size=1024 * 1024)
                if not chunk:
                    break
                raw_bytes.extend(chunk)
                if len(raw_bytes) > max_bytes:
                    return web.json_response({"ok": False, "error": "单个文件不能超过 50MB"}, status=413)

            data_bytes = bytes(raw_bytes)
            mime_type = part.headers.get("Content-Type") or mimetypes.guess_type(orig_name)[0] or "application/octet-stream"
            is_image = ext in IMAGE_EXTS or mime_type.startswith("image/")
            is_text = ext in TEXT_EXTS or mime_type.startswith("text/") or mime_type == "application/json"
            is_media = ext in MEDIA_EXTS or mime_type.startswith("video/") or mime_type.startswith("audio/")

            if is_image or is_media:
                target_dir, in_comfy_input = _get_comfy_input_dir()
            else:
                os.makedirs(FALLBACK_UPLOAD_DIR, exist_ok=True)
                target_dir, in_comfy_input = FALLBACK_UPLOAD_DIR, False

            saved_name, full_path = _allocate_unique_path(target_dir, orig_name)
            with open(full_path, "wb") as f:
                f.write(data_bytes)

            kind = "image" if is_image else ("workflow" if ext == ".json" else ("text" if is_text else ("media" if is_media else "file")))
            text_preview = ""
            if is_text:
                try:
                    decoded = data_bytes.decode("utf-8", errors="replace")
                    text_preview = decoded[:16000]
                except Exception:
                    text_preview = ""

            preview_url = ""
            if is_image and in_comfy_input:
                preview_url = f"/view?filename={urllib.parse.quote(saved_name)}&type=input"

            return web.json_response(
                {
                    "ok": True,
                    "attachment": {
                        "id": f"att_{int(time.time() * 1000)}_{os.getpid()}",
                        "name": orig_name,
                        "comfyFilename": saved_name if in_comfy_input else "",
                        "localPath": full_path,
                        "kind": kind,
                        "mimeType": mime_type,
                        "size": len(data_bytes),
                        "previewUrl": preview_url,
                        "textPreview": text_preview,
                    },
                }
            )
        except Exception as e:
            return web.json_response({"ok": False, "error": str(e)}, status=500)

    @routes.post("/comfyui_ai_chat/session/reset")
    async def reset_session(request):
        body = {}
        try:
            body = await request.json()
        except Exception:
            pass
        await _ai_engine.reset_session(body.get("sessionId"))
        return web.json_response({"ok": True})

    @routes.post("/comfyui_ai_chat/chat/cancel")
    async def cancel_chat(request):
        body = {}
        try:
            body = await request.json()
        except Exception:
            pass
        cancelled = await _ai_engine.cancel_turn(body.get("sessionId") or "default")
        return web.json_response({"ok": True, "cancelled": cancelled})

    @routes.post("/comfyui_ai_chat/chat/steer")
    async def steer_chat(request):
        body = {}
        try:
            body = await request.json()
        except Exception:
            pass
        session_id = str(body.get("sessionId") or "default")
        text = str(body.get("text") or "").strip()
        if not text:
            return web.json_response({"ok": False, "error": "引导内容为空"}, status=400)
        result = await _ai_engine.steer_turn(session_id, text)
        return web.json_response(result)

    @routes.post("/comfyui_ai_chat/translate")
    async def translate_text(request):
        body = {}
        try:
            body = await request.json()
        except Exception:
            pass
        text = str(body.get("text") or "").strip()
        if not text:
            return web.json_response({"ok": False, "error": "待翻译内容为空"}, status=400)
        cfg = _config_store.get()
        res = await translate_to_zh(
            text,
            proxy_url=(cfg.get("proxyUrl") or "").strip(),
            api_cfg=cfg.get("api") if cfg.get("aiMode") == "api" else None,
        )
        return web.json_response(res)

    @routes.post("/comfyui_ai_chat/tool_result")
    async def tool_result(request):
        body = await request.json()
        call_id = body.get("callId")
        result = body.get("result")
        resolved = _ai_engine.resolve_canvas_tool(call_id, result)
        return web.json_response({"ok": resolved})

    @routes.post("/comfyui_ai_chat/chat")
    async def chat_stream(request):
        body = await request.json()
        messages = body.get("messages") or []
        session_id = str(body.get("sessionId") or "default")
        graph_snapshot = body.get("graphSnapshot")
        overrides = body.get("overrides") if isinstance(body.get("overrides"), dict) else {}
        attachments = body.get("attachments") if isinstance(body.get("attachments"), list) else []
        active_skills = body.get("activeSkills") if isinstance(body.get("activeSkills"), list) else []

        resp = web.StreamResponse(
            status=200,
            reason="OK",
            headers={
                "Content-Type": "text/event-stream; charset=utf-8",
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
            },
        )
        await resp.prepare(request)

        async def emit(event):
            try:
                chunk = f"data: {json.dumps(event, ensure_ascii=False)}\n\n".encode("utf-8")
                await resp.write(chunk)
            except Exception:
                pass

        try:
            await _ai_engine.run_chat(
                messages=messages,
                session_id=session_id,
                graph_snapshot=graph_snapshot,
                overrides=overrides,
                attachments=attachments,
                active_skills=active_skills,
                emit=emit,
            )
        except asyncio.CancelledError:
            await emit({"type": "ai_cancelled", "message": "已停止本轮生成"})
        except Exception as e:
            await emit({"type": "ai_error", "error": str(e)})
        finally:
            await emit({"type": "stream_end"})
            try:
                await resp.write_eof()
            except Exception:
                pass

        return resp


try:
    _register_routes()
    print("[ComfyUI AI Chat] 原生 ComfyUI 对话插件已注册 (/comfyui_ai_chat/*)")
except Exception as _err:
    print(f"[ComfyUI AI Chat] 注册路由失败: {_err}")
