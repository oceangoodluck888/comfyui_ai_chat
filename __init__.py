import asyncio
import json
from aiohttp import web
from server import PromptServer

from .config_store import ConfigStore
from .ai_engine import ComfyAiChatEngine, detect_local_clis

NODE_CLASS_MAPPINGS = {}
NODE_DISPLAY_NAME_MAPPINGS = {}
WEB_DIRECTORY = "./web"

_config_store = ConfigStore()
_ai_engine = ComfyAiChatEngine(_config_store)


def _register_routes():
    routes = PromptServer.instance.routes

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
