import asyncio
import base64
import fnmatch
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.parse
import uuid

import aiohttp

from .config_store import resolve_relay_base_url

MIN_DECODE_MS = 500

COMFY_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "list_comfy_models",
            "description": "查询 ComfyUI 本地已安装的 Checkpoint、LoRA、VAE、ControlNet、UNet/Diffusion、CLIP、放大模型列表。搭建或修改工作流前建议先调用。",
            "parameters": {
                "type": "object",
                "properties": {
                    "category": {
                        "type": "string",
                        "description": "可选：checkpoints / loras / vae / controlnet / diffusion_models / clip / upscale_models，留空返回全部摘要",
                    }
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_node_types",
            "description": "按关键词搜索当前 ComfyUI（含所有已安装自定义插件）支持的节点类名（class_type）。",
            "parameters": {
                "type": "object",
                "properties": {
                    "keyword": {"type": "string", "description": "搜索关键词，如 KSampler、ControlNet、GGUF、Wan、Flux、RMBG"},
                },
                "required": ["keyword"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_node_info",
            "description": "获取指定节点 class_type 的完整输入端口、参数选项和输出端口定义，确保连线和参数名 100% 准确。",
            "parameters": {
                "type": "object",
                "properties": {
                    "class_type": {"type": "string", "description": "节点类名，例如 KSampler、CheckpointLoaderSimple"},
                },
                "required": ["class_type"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_graph_summary",
            "description": "读取当前 ComfyUI 原生画布（含当前打开的 Subgraph 子图）上所有节点 ID、类型、参数值、选中状态和连线关系。",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "capture_canvas_screenshot",
            "description": "截取当前 ComfyUI 画布的实时可视化画面（包含节点排布、连线、红框报错及节点预览图），用于视觉检查画布内容或出图效果。",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "load_template_workflow",
            "description": "在当前原生画布上快速搭建一套标准工作流模板（会清空旧画布）。",
            "parameters": {
                "type": "object",
                "properties": {
                    "template": {"type": "string", "enum": ["txt2img", "txt2img_lora", "img2img"]},
                    "ckpt_name": {"type": "string", "description": "主模型文件名"},
                    "lora_name": {"type": "string", "description": "LoRA 文件名（仅 txt2img_lora）"},
                    "positive": {"type": "string", "description": "正向提示词"},
                    "negative": {"type": "string", "description": "负向提示词"},
                    "width": {"type": "integer"},
                    "height": {"type": "integer"},
                    "steps": {"type": "integer"},
                    "cfg": {"type": "number"},
                },
                "required": ["template"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "add_node",
            "description": "在 ComfyUI 原生画布上创建一个新节点并可选设置参数值。",
            "parameters": {
                "type": "object",
                "properties": {
                    "class_type": {"type": "string", "description": "ComfyUI 节点类名"},
                    "title": {"type": "string", "description": "可选中文或自定义标题"},
                    "widgets": {"type": "object", "description": "按参数名设置的控件值字典，例如 {\"steps\": 25, \"cfg\": 7}"},
                    "x": {"type": "number", "description": "可选画布 X 坐标"},
                    "y": {"type": "number", "description": "可选画布 Y 坐标"},
                },
                "required": ["class_type"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "update_node",
            "description": "修改原生画布上指定节点的参数值或标题。",
            "parameters": {
                "type": "object",
                "properties": {
                    "node_id": {"type": "integer", "description": "节点 ID"},
                    "title": {"type": "string"},
                    "widgets": {"type": "object", "description": "要修改的参数键值对"},
                },
                "required": ["node_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "connect_nodes",
            "description": "在原生画布上连接两个节点的输出端口和输入端口。",
            "parameters": {
                "type": "object",
                "properties": {
                    "from_node": {"type": "integer", "description": "源节点 ID"},
                    "from_slot": {"type": "integer", "description": "源输出槽位索引（从 0 开始，也可传输出名）"},
                    "to_node": {"type": "integer", "description": "目标节点 ID"},
                    "to_input": {"type": "string", "description": "目标输入端口名称（如 model、positive、latent_image）或槽位索引"},
                },
                "required": ["from_node", "to_node", "to_input"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "remove_node",
            "description": "从原生画布删除指定节点。",
            "parameters": {
                "type": "object",
                "properties": {"node_id": {"type": "integer"}},
                "required": ["node_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "clear_canvas",
            "description": "清空当前原生画布上的所有节点。",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "queue_prompt",
            "description": "提交当前 ComfyUI 原生画布的工作流到队列开始生图。",
            "parameters": {
                "type": "object",
                "properties": {"reason": {"type": "string"}},
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "interrupt_execution",
            "description": "中断当前正在执行的 ComfyUI 任务。",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "save_user_skill",
            "description": "创建或更新一条用户自定义技能（命令），保存后用户可在界面直接点选或在输入框输入 /技能名 调用。当用户要求创建技能时务必调用此工具。",
            "parameters": {
                "type": "object",
                "properties": {
                    "name": {"type": "string", "description": "技能简短名称（中英文均可，如 国风图标、电商换背景、anime-poster）"},
                    "command": {"type": "string", "description": "可选触发命令，如 /国风图标（留空自动根据 name 生成）"},
                    "summary": {"type": "string", "description": "1~2 句话描述何时启用该技能及核心作用"},
                    "instructions": {"type": "string", "description": "智能体执行该技能时必须遵循的详细步骤、参数偏好、节点习惯与输出规范"},
                },
                "required": ["name", "summary", "instructions"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_comfy_dir",
            "description": "列出 ComfyUI 安装目录内指定相对路径下的子目录与文件（如 custom_nodes、input、output、user）。",
            "parameters": {
                "type": "object",
                "properties": {
                    "path": {"type": "string", "description": "相对于 ComfyUI 安装根目录的路径，留空或 '.' 表示根目录"},
                    "pattern": {"type": "string", "description": "可选文件名通配符过滤，如 *.py、*.yaml、*.json"},
                    "max_entries": {"type": "integer", "description": "最多返回条目数，默认 100"},
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_comfy_files",
            "description": "在 ComfyUI 安装目录指定相对路径下搜索文件内容关键词（适合定位自定义节点源码、配置项或日志报错）。",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "要搜索的关键字（不区分大小写）"},
                    "path": {"type": "string", "description": "相对目录或文件路径，如 custom_nodes/某个插件"},
                    "file_pattern": {"type": "string", "description": "可选文件名通配符，如 *.py、*.js、*.json"},
                    "max_results": {"type": "integer", "description": "最多返回匹配行数，默认 30"},
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "read_comfy_file",
            "description": "读取 ComfyUI 安装目录内的文本文件（插件源码、yaml/json 配置、日志等），返回带行号内容。",
            "parameters": {
                "type": "object",
                "properties": {
                    "path": {"type": "string", "description": "相对于 ComfyUI 安装根目录的文件路径"},
                    "start_line": {"type": "integer", "description": "起始行号（从 1 开始，默认 1）"},
                    "end_line": {"type": "integer", "description": "结束行号（单次最多读取 400 行）"},
                },
                "required": ["path"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "edit_comfy_file",
            "description": "精确替换 ComfyUI 安装目录内某个文本文件中的指定片段（修改前自动生成 .bak 备份）。修改前必须先用 read_comfy_file 核对精确文本。",
            "parameters": {
                "type": "object",
                "properties": {
                    "path": {"type": "string", "description": "相对于 ComfyUI 安装根目录的文件路径"},
                    "old_text": {"type": "string", "description": "文件中原样存在的待替换文本片段"},
                    "new_text": {"type": "string", "description": "替换后的新文本"},
                    "replace_all": {"type": "boolean", "description": "是否替换所有匹配项，默认 false"},
                },
                "required": ["path", "old_text", "new_text"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "write_comfy_file",
            "description": "在 ComfyUI 安装目录内新建文件或覆盖写入配置文件/插件代码（覆盖已有文件前自动生成 .bak 备份）。",
            "parameters": {
                "type": "object",
                "properties": {
                    "path": {"type": "string", "description": "相对于 ComfyUI 安装根目录的文件路径"},
                    "content": {"type": "string", "description": "完整的文件文本内容"},
                    "overwrite": {"type": "boolean", "description": "目标文件已存在时是否允许覆盖，默认 false"},
                },
                "required": ["path", "content"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "manage_comfy_files",
            "description": "在 ComfyUI 安装目录内执行文件与目录操作（支持任意类型，包括 .safetensors/.ckpt/.onnx/.pt 等大模型文件、工作流与文件夹）：move（移动/重命名）、copy（复制）、mkdir（新建目录）、delete（删除）。每次调用都会在对话内清晰展示每条操作明细，等用户点击确认后才真正执行。支持批量 operations 一次性确认执行。",
            "parameters": {
                "type": "object",
                "properties": {
                    "summary": {"type": "string", "description": "本次操作的简明中文总结"},
                    "operations": {
                        "type": "array",
                        "description": "待执行的文件/目录操作明细列表",
                        "items": {
                            "type": "object",
                            "properties": {
                                "action": {"type": "string", "enum": ["move", "copy", "mkdir", "delete"], "description": "操作类型"},
                                "source": {"type": "string", "description": "源相对路径（相对于 ComfyUI 根目录）"},
                                "target": {"type": "string", "description": "目标相对路径（move/copy 支持目录或完整文件路径；mkdir 为目录路径）"},
                                "overwrite": {"type": "boolean", "description": "目标已存在时是否允许覆盖，默认 false"},
                                "reason": {"type": "string", "description": "该条操作的具体说明"},
                            },
                            "required": ["action"],
                        },
                    },
                },
                "required": ["summary", "operations"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "download_comfy_file",
            "description": "从 HTTP/HTTPS 链接（HuggingFace、ModelScope、Civitai 等）流式下载模型或大文件到 ComfyUI 指定子目录（支持几十 GB 大文件、断点续传、实时进度显示和代理配置）。每次调用会在对话内弹出确认卡片，等用户点击确认后才开始下载。",
            "parameters": {
                "type": "object",
                "properties": {
                    "url": {"type": "string", "description": "完整的 http:// 或 https:// 文件直链地址"},
                    "target_path": {"type": "string", "description": "相对于 ComfyUI 根目录的保存路径（如 models/diffusion_models/xxx.safetensors）"},
                    "overwrite": {"type": "boolean", "description": "目标已存在时是否覆盖，默认 false"},
                    "summary": {"type": "string", "description": "本次下载的简明中文说明"},
                    "reason": {"type": "string", "description": "下载该模型/文件的具体用途说明"},
                },
                "required": ["url", "target_path"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "install_comfy_node",
            "description": "从 Git 仓库安装或更新 ComfyUI 自定义节点插件到 custom_nodes/，并自动使用 ComfyUI 当前内置 Python 安装 requirements.txt 依赖。每次调用会在对话内弹出确认卡片，等用户点击确认后才执行。",
            "parameters": {
                "type": "object",
                "properties": {
                    "repo_url": {"type": "string", "description": "插件的 Git 仓库地址（如 GitHub HTTPS URL）"},
                    "folder_name": {"type": "string", "description": "可选：在 custom_nodes/ 下使用的目录名，留空自动从仓库名推断"},
                    "branch": {"type": "string", "description": "可选：指定分支名"},
                    "install_requirements": {"type": "boolean", "description": "是否自动安装 requirements.txt 依赖，默认 true"},
                    "summary": {"type": "string", "description": "本次安装的简明中文说明"},
                    "reason": {"type": "string", "description": "安装该插件的原因或对应缺失节点"},
                },
                "required": ["repo_url"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "run_comfy_command",
            "description": "在 ComfyUI 安装目录内执行终端命令（如 pip install 特定包、git pull、模型校验等），自动注入 ComfyUI 内置 Python 与代理环境变量。每次调用都会在对话内展示完整命令并等待用户点击确认后才执行。",
            "parameters": {
                "type": "object",
                "properties": {
                    "cmd": {"type": "string", "description": "要执行的完整终端命令"},
                    "cwd": {"type": "string", "description": "相对于 ComfyUI 根目录的工作目录，默认 '.'"},
                    "timeout_sec": {"type": "integer", "description": "超时秒数（10~1800），默认 300"},
                    "summary": {"type": "string", "description": "本次命令的简明中文说明"},
                    "reason": {"type": "string", "description": "执行该命令的具体目的"},
                },
                "required": ["cmd"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_online_models",
            "description": "联网跨多源搜索 ComfyUI 模型直链与存放目录（自动覆盖 ComfyUI-Manager 官方模型库、HuggingFace / HF-Mirror 国内镜像、ModelScope 魔搭、Civitai、GitHub 及用户在设置中填写的自定义模型站点）。只需传入模型文件名或关键词，即可查出真实直链供 download_comfy_file 下载。",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "模型文件名或关键词（如 wan2.1_i2v_720p_14B_fp8.safetensors、ae.safetensors、flux1-dev）"},
                    "model_type": {"type": "string", "description": "可选：checkpoints / diffusion_models / loras / vae / controlnet / clip / upscale_models / 3d"},
                    "limit": {"type": "integer", "description": "最多返回结果数，默认 12"},
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_online_nodes",
            "description": "联网反查 ComfyUI 缺失节点或插件对应的 GitHub 仓库地址（优先查 ComfyUI-Manager 官方节点映射表 extension-node-map.json 与 custom-node-list.json，未命中时回退搜索 GitHub 仓库）。查到后可直接传给 install_comfy_node 安装。",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "缺失的节点类名（如 Hy3DGenerateMesh、WanVideoSampler）或插件关键词"},
                    "limit": {"type": "integer", "description": "最多返回结果数，默认 8"},
                },
                "required": ["query"],
            },
        },
    },
]

TOOL_LABELS = {
    "list_comfy_models": "扫描本地 ComfyUI 模型",
    "search_node_types": "检索已安装节点类型",
    "get_node_info": "查询节点端口与参数定义",
    "get_graph_summary": "读取原生画布节点结构",
    "capture_canvas_screenshot": "截取当前画布实时画面",
    "load_template_workflow": "在画布搭建标准工作流",
    "add_node": "在画布添加节点",
    "update_node": "修改画布节点参数",
    "connect_nodes": "连接画布节点管线",
    "remove_node": "删除画布节点",
    "clear_canvas": "清空原生画布",
    "queue_prompt": "提交 ComfyUI 生图队列",
    "interrupt_execution": "中断当前 ComfyUI 任务",
    "save_user_skill": "保存用户自定义技能",
    "list_comfy_dir": "浏览 ComfyUI 目录",
    "search_comfy_files": "搜索 ComfyUI 目录文件",
    "read_comfy_file": "读取 ComfyUI 文件",
    "edit_comfy_file": "修改 ComfyUI 插件/配置文件",
    "write_comfy_file": "写入 ComfyUI 文件",
    "manage_comfy_files": "整理/移动 ComfyUI 文件（需确认）",
    "download_comfy_file": "下载模型/文件到 ComfyUI（需确认）",
    "install_comfy_node": "安装 ComfyUI 自定义节点插件（需确认）",
    "run_comfy_command": "在 ComfyUI 目录执行命令（需确认）",
    "search_online_models": "联网跨源搜索模型直链",
    "search_online_nodes": "联网反查缺失节点插件仓库",
}

WORKSPACE_READ_TOOLS = {"list_comfy_dir", "search_comfy_files", "read_comfy_file"}
WORKSPACE_CONFIRM_TOOLS = {"manage_comfy_files", "download_comfy_file", "install_comfy_node", "run_comfy_command"}
WORKSPACE_WRITE_TOOLS = {
    "edit_comfy_file",
    "write_comfy_file",
    "manage_comfy_files",
    "download_comfy_file",
    "install_comfy_node",
    "run_comfy_command",
}
BACKEND_ONLY_TOOLS = {
    "list_comfy_models",
    "search_node_types",
    "get_node_info",
    "save_user_skill",
    "search_online_models",
    "search_online_nodes",
    *WORKSPACE_READ_TOOLS,
    *WORKSPACE_WRITE_TOOLS,
}


def get_active_tools(workspace_access="readwrite"):
    mode = (workspace_access or "readwrite").strip().lower()
    out = []
    for t in COMFY_TOOLS:
        name = t["function"]["name"]
        if name in WORKSPACE_READ_TOOLS and mode not in ("readonly", "readwrite"):
            continue
        if name in WORKSPACE_WRITE_TOOLS and mode != "readwrite":
            continue
        out.append(t)
    return out


def format_attachments_text(attachments):
    if not attachments or not isinstance(attachments, list):
        return ""
    lines = ["[用户附带的资源/文件]"]
    for idx, att in enumerate(attachments, 1):
        if not isinstance(att, dict):
            continue
        name = att.get("name") or att.get("comfyFilename") or f"file_{idx}"
        kind = att.get("kind") or "file"
        comfy_fn = att.get("comfyFilename") or ""
        local_path = att.get("localPath") or ""
        parts = [f"{idx}. 文件名: {name} (类型: {kind})"]
        if comfy_fn:
            parts.append(f"ComfyUI input 文件名: {comfy_fn}（可直接填入 LoadImage/LoadVideo/LoadAudio 等节点）")
        if local_path:
            parts.append(f"本机路径: {local_path}")
        lines.append(" | ".join(parts))
        preview = att.get("textPreview") or ""
        if preview:
            clipped = preview[:12000]
            lines.append(f"--- 文件内容预览 ({name}) ---\n{clipped}\n--- 结束 ---")
    return "\n".join(lines) if len(lines) > 1 else ""


def _resolve_image_attachment_path(att):
    if not isinstance(att, dict):
        return ""
    local_path = str(att.get("localPath") or "").strip()
    if local_path and os.path.isfile(local_path):
        return local_path

    comfy_fn = str(att.get("comfyFilename") or "").strip().replace("\\", "/").lstrip("/")
    if not comfy_fn:
        return ""

    preferred_type = "input"
    preview_url = str(att.get("previewUrl") or "")
    if "?" in preview_url:
        try:
            qs = urllib.parse.parse_qs(urllib.parse.urlsplit(preview_url).query)
            t = (qs.get("type") or [""])[0].strip().lower()
            if t in ("input", "output", "temp"):
                preferred_type = t
        except Exception:
            pass

    search_types = [preferred_type] + [t for t in ("input", "output", "temp") if t != preferred_type]
    root = _get_comfy_root()
    try:
        import folder_paths as _fp
    except Exception:
        _fp = None

    for st in search_types:
        base_dir = ""
        if _fp is not None:
            fn_name = f"get_{st}_directory"
            if hasattr(_fp, fn_name):
                try:
                    base_dir = getattr(_fp, fn_name)() or ""
                except Exception:
                    base_dir = ""
        if not base_dir:
            base_dir = os.path.join(root, st)
        cand = os.path.normpath(os.path.join(base_dir, comfy_fn))
        try:
            if os.path.commonpath([os.path.abspath(base_dir), os.path.abspath(cand)]) == os.path.abspath(base_dir):
                if os.path.isfile(cand):
                    return os.path.abspath(cand)
        except Exception:
            continue
    return ""


def _chunk_text_for_translation(text, max_chars=1600):
    paragraphs = re.split(r"(\n\s*\n)", str(text or ""))
    chunks = []
    cur = ""
    for part in paragraphs:
        if len(cur) + len(part) <= max_chars:
            cur += part
        else:
            if cur:
                chunks.append(cur)
                cur = ""
            if len(part) <= max_chars:
                cur = part
            else:
                lines = part.splitlines(keepends=True)
                for ln in lines:
                    if len(cur) + len(ln) <= max_chars:
                        cur += ln
                    else:
                        if cur:
                            chunks.append(cur)
                        cur = ln[:max_chars]
    if cur:
        chunks.append(cur)
    return chunks or [str(text or "")[:max_chars]]


async def translate_to_zh(text, proxy_url="", api_cfg=None):
    raw = str(text or "").strip()
    if not raw:
        return {"ok": False, "error": "待翻译内容为空"}
    clipped = raw[:12000]
    timeout = aiohttp.ClientTimeout(total=12)

    # 1. Google Translate public endpoint (fast, zero token cost)
    try:
        chunks = _chunk_text_for_translation(clipped, max_chars=1600)
        translated_parts = []
        async with aiohttp.ClientSession(timeout=timeout, trust_env=True) as session:
            for ch in chunks:
                if not ch.strip():
                    translated_parts.append(ch)
                    continue
                params = {"client": "gtx", "sl": "auto", "tl": "zh-CN", "dt": "t", "q": ch}
                async with session.get(
                    "https://translate.googleapis.com/translate_a/single",
                    params=params,
                    proxy=proxy_url or None,
                    headers={"User-Agent": "Mozilla/5.0"},
                ) as resp:
                    if resp.status != 200:
                        raise RuntimeError(f"HTTP {resp.status}")
                    data = await resp.json(content_type=None)
                    if not isinstance(data, list) or not data or not isinstance(data[0], list):
                        raise RuntimeError("unexpected translate payload")
                    seg = "".join(str(item[0]) for item in data[0] if isinstance(item, list) and item and item[0])
                    translated_parts.append(seg)
        result = "".join(translated_parts).strip()
        if result:
            return {"ok": True, "translated": result, "provider": "google"}
    except Exception:
        pass

    # 2. Fallback: MyMemory public translation API
    try:
        chunks = _chunk_text_for_translation(clipped[:4000], max_chars=450)
        translated_parts = []
        async with aiohttp.ClientSession(timeout=timeout, trust_env=True) as session:
            for ch in chunks:
                if not ch.strip():
                    translated_parts.append(ch)
                    continue
                params = {"q": ch, "langpair": "en|zh-CN"}
                async with session.get(
                    "https://api.mymemory.translated.net/get",
                    params=params,
                    proxy=proxy_url or None,
                    headers={"User-Agent": "ComfyUI-AIChat/1.0"},
                ) as resp:
                    if resp.status != 200:
                        raise RuntimeError(f"HTTP {resp.status}")
                    data = await resp.json(content_type=None)
                    t_out = str(((data or {}).get("responseData") or {}).get("translatedText") or "").strip()
                    if not t_out:
                        raise RuntimeError("empty mymemory response")
                    translated_parts.append(t_out)
        result = "\n".join(translated_parts).strip()
        if result:
            return {"ok": True, "translated": result, "provider": "mymemory"}
    except Exception:
        pass

    # 3. Fallback: Configured OpenAI-compatible API if available
    if isinstance(api_cfg, dict) and api_cfg.get("apiKey") and api_cfg.get("provider", "openai-compatible") != "anthropic":
        try:
            clean_base = (api_cfg.get("baseUrl") or "https://api.openai.com/v1").rstrip("/")
            headers = {"Content-Type": "application/json", "Authorization": f"Bearer {api_cfg['apiKey']}"}
            payload = {
                "model": api_cfg.get("model") or "gpt-4o-mini",
                "temperature": 0.1,
                "messages": [
                    {"role": "system", "content": "将以下 AI 思考过程准确、自然地翻译为简体中文，保留节点名、文件名和代码术语，只输出译文。"},
                    {"role": "user", "content": clipped},
                ],
            }
            async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=25), trust_env=True) as session:
                async with session.post(f"{clean_base}/chat/completions", headers=headers, json=payload, proxy=proxy_url or None) as resp:
                    if resp.status == 200:
                        data = await resp.json(content_type=None)
                        content = (((data or {}).get("choices") or [{}])[0].get("message") or {}).get("content") or ""
                        if content.strip():
                            return {"ok": True, "translated": content.strip(), "provider": "api"}
        except Exception:
            pass

    return {"ok": False, "error": "翻译服务暂不可用，请检查网络或代理设置"}


def _encode_image_attachment(att):
    local_path = _resolve_image_attachment_path(att)
    if not local_path or not os.path.isfile(local_path):
        return None, None
    try:
        file_size = os.path.getsize(local_path)
        if file_size > 20 * 1024 * 1024:
            return None, None
        mime = str(att.get("mimeType") or "").strip().lower()
        if not mime.startswith("image/"):
            ext = os.path.splitext(local_path)[1].lower()
            mime = {
                ".jpg": "image/jpeg",
                ".jpeg": "image/jpeg",
                ".webp": "image/webp",
                ".gif": "image/gif",
                ".bmp": "image/bmp",
            }.get(ext, "image/png")

        raw_bytes = None
        if file_size > 2 * 1024 * 1024 or mime == "image/bmp":
            try:
                import io
                from PIL import Image
                with Image.open(local_path) as im:
                    if max(im.size) > 2048:
                        im.thumbnail((2048, 2048))
                    buf = io.BytesIO()
                    if im.mode in ("RGBA", "LA", "P") and file_size <= 5 * 1024 * 1024:
                        im.save(buf, format="PNG", optimize=True)
                        mime = "image/png"
                    else:
                        im.convert("RGB").save(buf, format="JPEG", quality=88, optimize=True)
                        mime = "image/jpeg"
                    raw_bytes = buf.getvalue()
            except Exception:
                raw_bytes = None

        if raw_bytes is None:
            if file_size > 8 * 1024 * 1024:
                return None, None
            with open(local_path, "rb") as f:
                raw_bytes = f.read()

        b64 = base64.b64encode(raw_bytes).decode("ascii")
        return mime, b64
    except Exception:
        return None, None


def _collect_image_paths(attachments, limit=4):
    paths = []
    for att in attachments or []:
        if not isinstance(att, dict) or att.get("kind") != "image":
            continue
        p = _resolve_image_attachment_path(att)
        if p and p not in paths:
            paths.append(p)
        if len(paths) >= limit:
            break
    return paths


def _build_acp_prompt_blocks(text, attachments=None, limit=4):
    blocks = [{"type": "text", "text": str(text or "")}]
    img_atts = [a for a in (attachments or []) if isinstance(a, dict) and a.get("kind") == "image"]
    for att in img_atts[:limit]:
        mime, b64 = _encode_image_attachment(att)
        if not b64:
            continue
        blocks.append({"type": "image", "mimeType": mime, "data": b64})
    return blocks


def _extract_tool_image_attachment(tool_res):
    if not isinstance(tool_res, dict) or not tool_res.get("ok"):
        return None
    att = tool_res.get("attachment")
    if isinstance(att, dict) and att.get("kind") == "image":
        return att
    return None


def build_multimodal_user_content(text, attachments, provider="openai"):
    att_text = format_attachments_text(attachments)
    combined = f"{text}\n\n{att_text}".strip() if att_text else text
    img_atts = [a for a in (attachments or []) if isinstance(a, dict) and a.get("kind") == "image"]
    if not img_atts:
        return combined
    blocks = [{"type": "text", "text": combined}]
    for att in img_atts[:4]:
        mime, b64 = _encode_image_attachment(att)
        if not b64:
            continue
        if provider == "anthropic":
            blocks.append({"type": "image", "source": {"type": "base64", "media_type": mime, "data": b64}})
        else:
            blocks.append({"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}})
    return blocks if len(blocks) > 1 else combined


def build_system_prompt(is_cli_mode=False, graph_snapshot=None, skills_store=None, active_skills=None, workspace_access="readwrite"):
    mode = (workspace_access or "readwrite").strip().lower()
    active_tools = get_active_tools(mode)
    lines = [
        "你是 ComfyUI 原生工作流 AI 助手，直接运行在用户本地 ComfyUI 画布右侧。",
        "你可以直接查看、搭建、修改、连接和运行用户当前原生 ComfyUI 画布中的任意节点（含所有已安装的自定义插件节点）。",
        "工作原则：",
        "1. 搭建或修改工作流前，先调用 list_comfy_models 确认本地真实存在的模型文件名，不确定自定义节点端口时调用 search_node_types / get_node_info。",
        "2. 优先直接修改现有画布节点（update_node / add_node / connect_nodes），让用户肉眼在原生画布上看到实时变化。",
        "3. 你支持直接查看用户上传/粘贴的截图与图片；当用户让你查看画布视觉效果、节点预览图或排查画面报错时，也可主动调用 capture_canvas_screenshot 截取当前画布画面。若用户希望将图片/媒体接入工作流，优先使用附带信息里的 ComfyUI input 文件名（comfyFilename）配置 LoadImage / LoadVideo / LoadAudio 等节点；附带工作流 JSON 时可直接解析并在画布中复现或修改。",
        "4. 当用户明确要求生成、出图或运行时，调用 queue_prompt 提交执行。",
        "5. 当用户要求创建或保存技能（命令）时，结合用户需求设计好名称、/命令、触发摘要与详细指令，并调用 save_user_skill 工具直接保存。",
        "6. 你的思考过程（thinking / reasoning）与最终回复均请优先使用简洁清晰的简体中文输出，说明对画布做了哪些改动与关键参数（提到节点时使用 #ID 方便用户点击直达画布节点）。",
    ]

    if mode == "readwrite":
        lines.append(
            "7. 【ComfyUI 完整读写、多源联网搜模型/插件、下载与安装权限已开启】你拥有以下工具："
            "search_online_models（自动检索 ComfyUI-Manager 官方清单、HuggingFace/HF-Mirror、ModelScope 魔搭、Civitai、GitHub 及用户自定义模型站点，只凭文件名即可找到真实直链与存放目录），"
            "search_online_nodes（按缺失节点类名或插件名自动反查 ComfyUI-Manager 与 GitHub 仓库地址），"
            "list_comfy_dir / search_comfy_files / read_comfy_file / edit_comfy_file / write_comfy_file（查看与修改代码/配置），"
            "manage_comfy_files（移动/复制/重命名/新建目录/删除任意文件与模型），"
            "download_comfy_file（支持优先调用本机 Gopeed / Aria2 / Motrix / IDM / 自定义命令下载器后台下载，或回退内置流式断点续传下载任意大小模型文件到 models/，自动走 HF 镜像/代理/鉴权），"
            "install_comfy_node（git clone 插件到 custom_nodes/ 并自动用 ComfyUI 内置 Python 安装 requirements.txt），"
            "run_comfy_command（在 ComfyUI 目录执行 git/pip/校验等终端命令）。"
            "当用户缺少下载链接或缺失节点仓库地址时，先调用 search_online_models / search_online_nodes 查出真实链接，再直接调用 download_comfy_file / install_comfy_node 弹出对话内确认卡片等待用户确认执行。"
            "若 download_comfy_file 返回 dispatched=true，说明已推送至用户本机外部下载器后台下载，文件尚未落盘，请直接告知已开始后台下载及保存路径，切勿立即假设模型已就绪或直接运行需要该模型的生图任务，并提醒下载完成后按 R 刷新节点定义。"
            "移动或下载模型后，提醒用户按 R 刷新节点定义。安装插件或修改 .py 后端文件后，提醒用户先保存工作流，再在聊天窗口输入 /restart 确认重启并自动刷新页面。"
        )
    elif mode == "readonly":
        lines.append(
            "7. 【ComfyUI 安装目录只读权限已开启】你可以通过 list_comfy_dir / search_comfy_files / read_comfy_file 浏览和读取 ComfyUI 安装目录内的源码、配置与日志，也可通过 search_online_models / search_online_nodes 帮用户查找模型直链和插件仓库（当前不可写入或下载）。"
        )

    if active_skills:
        lines.append("")
        lines.append("【本轮已激活技能（务必严格遵循以下专项指令）】")
        for sk in active_skills:
            lines.append(f"### 技能 {sk.get('command') or sk.get('name')}")
            if sk.get("summary"):
                lines.append(f"适用场景：{sk['summary']}")
            if sk.get("instructions"):
                lines.append(sk["instructions"])

    if skills_store is not None:
        all_sk = skills_store.all_skills()
        if all_sk:
            lines.append("")
            lines.append("【可用技能目录（当用户请求符合某项技能条件时自动遵循）】")
            for sk in all_sk:
                lines.append(f"- {sk.get('command')}: {sk.get('summary')}")

    if graph_snapshot:
        try:
            snap_text = json.dumps(graph_snapshot, ensure_ascii=False)
            if len(snap_text) > 14000:
                snap_text = snap_text[:14000] + "...(已截断，可调用 get_graph_summary 查看完整结构)"
            lines.append("")
            lines.append(f"【当前原生画布快照】\n{snap_text}")
        except Exception:
            pass

    if is_cli_mode:
        lines.extend(
            [
                "",
                "【本地订阅 CLI 工具调用协议（务必严格遵守）】",
                "1. 严禁调用你自身 CLI 内置的任何系统/终端/文件工具（例如 run_command、read_file、write_file、list_dir、manage_task 等）！",
                "2. 所有查模型、查节点、改画布、连线、提交生图、保存技能、读写 ComfyUI 目录文件等操作，必须且只能通过下面定义的 <tool_call> 文本标签交给 ComfyUI 插件执行。",
                "3. 需要调用工具时，直接输出 1~4 个如下格式的标签块（不要放进 markdown 代码块内），输出后立刻结束本轮等待 <tool_result>：",
                '<tool_call>{"name": "工具名", "arguments": {参数对象}}</tool_call>',
                "4. 所有操作完成后，直接输出面向用户的最终简体中文回复（不要包含 <tool_call>）。",
                "可用工具清单：",
            ]
        )
        for t in active_tools:
            fn = t["function"]
            props = fn.get("parameters", {}).get("properties", {})
            lines.append(f"- {fn['name']}: {fn['description']} 参数: {json.dumps(props, ensure_ascii=False)}")

    return "\n".join(lines)


def parse_cli_tool_calls(text):
    calls = []
    for match in re.finditer(r"<tool_call>\s*([\s\S]*?)\s*</tool_call>", text or "", flags=re.IGNORECASE):
        try:
            parsed = json.loads(match.group(1))
            if isinstance(parsed, dict) and parsed.get("name"):
                args = parsed.get("arguments")
                calls.append(
                    {
                        "id": f"cli_{int(time.time()*1000)}_{len(calls)}",
                        "name": str(parsed["name"]),
                        "arguments": args if isinstance(args, dict) else {},
                    }
                )
        except Exception:
            continue
    return calls


def extract_reasoning(raw_content, explicit_reasoning=""):
    text = str(raw_content or "")
    thoughts = []
    if explicit_reasoning and str(explicit_reasoning).strip():
        thoughts.append(str(explicit_reasoning).strip())

    def _collect(m):
        inner = (m.group(1) or "").strip()
        if inner:
            thoughts.append(inner)
        return ""

    text = re.sub(r"<(?:think|thinking)>([\s\S]*?)</(?:think|thinking)>", _collect, text, flags=re.IGNORECASE)
    return "\n\n".join(thoughts).strip(), text.strip()


def merge_intervals(intervals):
    if not intervals:
        return 0
    sorted_iv = sorted((min(a, b), max(a, b)) for a, b in intervals if b > a)
    if not sorted_iv:
        return 0
    merged = [list(sorted_iv[0])]
    for start, end in sorted_iv[1:]:
        if start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return sum(e - s for s, e in merged)


class TurnMetricsTracker:
    def __init__(self, context_limit=200000, model="", effort="medium", protocol=""):
        self.turn_start_ms = int(time.time() * 1000)
        self.first_token_ms = None
        self.decode_intervals = []
        self._active_decode_start = None
        self.input_tokens = 0
        self.output_tokens = 0
        self.thinking_tokens = 0
        self.cache_read_tokens = 0
        self.estimated_output_chars = 0
        self.context_limit = int(context_limit or 200000)
        self.model = model
        self.effort = effort
        self.protocol = protocol

    def start_decode(self):
        now = int(time.time() * 1000)
        if self._active_decode_start is None:
            self._active_decode_start = now

    def mark_token(self, text_len=0):
        now = int(time.time() * 1000)
        if self.first_token_ms is None:
            self.first_token_ms = now
        if self._active_decode_start is None:
            self._active_decode_start = now
        if text_len > 0:
            self.estimated_output_chars += text_len

    def end_decode(self):
        now = int(time.time() * 1000)
        if self._active_decode_start is not None:
            self.decode_intervals.append((self._active_decode_start, now))
            self._active_decode_start = None

    def add_usage(self, usage):
        if not isinstance(usage, dict):
            return
        in_tok = int(usage.get("input_tokens") or usage.get("prompt_tokens") or 0)
        out_tok = int(usage.get("output_tokens") or usage.get("completion_tokens") or 0)
        think_tok = int(usage.get("thinking_tokens") or usage.get("reasoning_tokens") or 0)
        cache_tok = int(
            usage.get("cache_read_tokens")
            or usage.get("cache_read_input_tokens")
            or (usage.get("prompt_tokens_details") or {}).get("cached_tokens")
            or 0
        )
        if in_tok > 0:
            self.input_tokens = max(self.input_tokens, in_tok)
        if out_tok > 0:
            self.output_tokens += out_tok
        if think_tok > 0:
            self.thinking_tokens += think_tok
        if cache_tok > 0:
            self.cache_read_tokens = max(self.cache_read_tokens, cache_tok)

    def current_live_speed(self):
        now = int(time.time() * 1000)
        ivs = list(self.decode_intervals)
        if self._active_decode_start is not None:
            ivs.append((self._active_decode_start, now))
        decode_ms = merge_intervals(ivs)
        if decode_ms < MIN_DECODE_MS:
            return None
        est_tok = self.output_tokens + self.thinking_tokens
        if est_tok <= 0 and self.estimated_output_chars > 0:
            est_tok = max(1, int(self.estimated_output_chars / 2.6))
        if est_tok <= 0:
            return None
        return max(1, round(est_tok / (decode_ms / 1000.0)))

    def finalize(self, fallback_prompt_chars=0):
        self.end_decode()
        now = int(time.time() * 1000)
        elapsed_ms = max(1, now - self.turn_start_ms)
        decode_ms = merge_intervals(self.decode_intervals)
        ttft_ms = (self.first_token_ms - self.turn_start_ms) if self.first_token_ms else None

        effective_out = self.output_tokens + self.thinking_tokens
        estimated = False
        if effective_out <= 0 and self.estimated_output_chars > 0:
            effective_out = max(1, int(self.estimated_output_chars / 2.6))
            estimated = True

        tok_per_sec = None
        if decode_ms >= MIN_DECODE_MS and effective_out > 0:
            tok_per_sec = max(1, round(effective_out / (decode_ms / 1000.0)))

        context_used = self.input_tokens + effective_out
        if context_used <= 0 and fallback_prompt_chars > 0:
            context_used = max(1, int((fallback_prompt_chars + self.estimated_output_chars) / 2.8))

        context_pct = min(100, max(1, round((context_used / max(1, self.context_limit)) * 100))) if context_used > 0 else 0
        cache_hit_rate = (
            round((self.cache_read_tokens / max(1, self.input_tokens + self.cache_read_tokens)) * 100)
            if self.cache_read_tokens > 0
            else None
        )

        return {
            "elapsedMs": elapsed_ms,
            "decodeMs": decode_ms,
            "ttftMs": ttft_ms,
            "tokPerSec": tok_per_sec,
            "inputTokens": self.input_tokens,
            "outputTokens": self.output_tokens or (effective_out if estimated else 0),
            "thinkingTokens": self.thinking_tokens,
            "cacheReadTokens": self.cache_read_tokens,
            "cacheHitRate": cache_hit_rate,
            "contextUsedTokens": context_used,
            "contextLimitTokens": self.context_limit,
            "contextPercent": context_pct,
            "estimated": estimated,
            "model": self.model,
            "effort": self.effort,
            "protocol": self.protocol,
        }


def kill_process_tree(proc):
    if not proc or proc.pid is None:
        return
    if os.name == "nt":
        try:
            subprocess.Popen(
                ["taskkill", "/pid", str(proc.pid), "/T", "/F"],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
            return
        except Exception:
            pass
    try:
        proc.terminate()
    except Exception:
        pass


def resolve_executable(cmd):
    found = shutil.which(cmd)
    if found:
        return found
    return cmd


def build_subprocess_env(proxy_url=""):
    env = os.environ.copy()
    env.pop("AGY_ACP_FORCE_FILE_STORAGE", None)
    proxy = (proxy_url or "").strip()
    if proxy:
        env["HTTPS_PROXY"] = proxy
        env["HTTP_PROXY"] = proxy
        env["ALL_PROXY"] = proxy
        existing_no = env.get("NO_PROXY") or env.get("no_proxy") or ""
        parts = [p.strip() for p in existing_no.split(",") if p.strip()]
        for local_host in ("localhost", "127.0.0.1", "::1"):
            if local_host not in parts:
                parts.append(local_host)
        env["NO_PROXY"] = ",".join(parts)
    return env


async def spawn_cli_subprocess(cmd, args, cwd=None, proxy_url=""):
    exe = resolve_executable(cmd)
    creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0) if os.name == "nt" else 0
    env = build_subprocess_env(proxy_url)
    if os.name == "nt" and exe.lower().endswith((".cmd", ".bat")):
        return await asyncio.create_subprocess_exec(
            "cmd.exe",
            "/c",
            exe,
            *args,
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            cwd=cwd or tempfile.gettempdir(),
            env=env,
            creationflags=creationflags,
        )
    return await asyncio.create_subprocess_exec(
        exe,
        *args,
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
        cwd=cwd or tempfile.gettempdir(),
        env=env,
        creationflags=creationflags,
    )


def detect_local_clis():
    candidates = ["agy", "codex", "claude", "gemini"]
    clis = {}
    for c in candidates:
        p = shutil.which(c)
        clis[c] = {"available": bool(p), "path": p}
    return {"platform": os.name, "clis": clis}


def _get_comfy_root():
    try:
        import folder_paths
        bp = getattr(folder_paths, "base_path", None)
        if bp and os.path.isdir(bp):
            return os.path.realpath(bp)
    except Exception:
        pass
    plugin_dir = os.path.dirname(os.path.abspath(__file__))
    return os.path.realpath(os.path.abspath(os.path.join(plugin_dir, "..", "..")))


def _is_secret_path(rel_path):
    norm = rel_path.replace("\\", "/").strip("/").lower()
    base = os.path.basename(norm)
    if base.startswith(".env") or base.endswith((".key", ".pem", ".pfx", ".p12")):
        return True
    if norm.endswith("comfyui_ai_chat/data/config.json"):
        return True
    if "/.git/" in f"/{norm}/" or norm == ".git":
        return True
    return False


def _resolve_comfy_path(rel_path=""):
    root = _get_comfy_root()
    raw = str(rel_path or "").strip()
    if not raw or raw in (".", "/", "\\"):
        return root, ""
    if os.path.isabs(raw):
        target = os.path.realpath(raw)
    else:
        target = os.path.realpath(os.path.join(root, raw))
    try:
        if os.path.commonpath([root, target]) != root:
            raise ValueError("路径超出 ComfyUI 安装目录范围，已拒绝访问")
    except ValueError:
        raise ValueError("路径超出 ComfyUI 安装目录范围，已拒绝访问")
    rel = os.path.relpath(target, root).replace("\\", "/")
    if rel == ".":
        rel = ""
    if rel and _is_secret_path(rel):
        raise ValueError(f"出于安全保护，禁止访问敏感文件或密钥路径: {rel}")
    return target, rel


def execute_backend_comfy_tool(name, args, workspace_access="readwrite"):
    try:
        import folder_paths
        import nodes as comfy_nodes
    except Exception as e:
        if name in ("list_comfy_models", "search_node_types", "get_node_info"):
            return {"ok": False, "error": f"无法访问 ComfyUI 内部模块: {e}"}
        folder_paths = None
        comfy_nodes = None

    if name == "list_comfy_models":
        cat = (args.get("category") or "").strip()
        categories = (
            [cat]
            if cat
            else ["checkpoints", "loras", "vae", "controlnet", "diffusion_models", "unet", "clip", "upscale_models"]
        )
        out = {}
        for c in categories:
            try:
                items = list(folder_paths.get_filename_list(c))
                if items:
                    out[c] = items[:80]
            except Exception:
                continue
        return {"ok": True, "models": out}

    if name == "search_node_types":
        kw = (args.get("keyword") or "").strip().lower()
        mappings = getattr(comfy_nodes, "NODE_CLASS_MAPPINGS", {})
        display = getattr(comfy_nodes, "NODE_DISPLAY_NAME_MAPPINGS", {})
        matches = []
        for cls_name in mappings.keys():
            disp = str(display.get(cls_name, ""))
            if not kw or kw in cls_name.lower() or kw in disp.lower():
                matches.append({"class_type": cls_name, "display_name": disp or cls_name})
                if len(matches) >= 40:
                    break
        return {"ok": True, "count": len(matches), "nodes": matches}

    if name == "get_node_info":
        cls_name = (args.get("class_type") or "").strip()
        mappings = getattr(comfy_nodes, "NODE_CLASS_MAPPINGS", {})
        cls = mappings.get(cls_name)
        if not cls:
            return {"ok": False, "error": f"未找到节点类型: {cls_name}"}
        try:
            raw_inputs = cls.INPUT_TYPES() if hasattr(cls, "INPUT_TYPES") else {}

            def _trim_inputs(section):
                res = {}
                if not isinstance(section, dict):
                    return res
                for k, v in section.items():
                    if isinstance(v, (list, tuple)) and len(v) > 0:
                        first = v[0]
                        if isinstance(first, list):
                            res[k] = {"type": "COMBO", "options_sample": first[:15], "total_options": len(first)}
                        else:
                            meta = v[1] if len(v) > 1 and isinstance(v[1], dict) else {}
                            res[k] = {"type": str(first), "meta": meta}
                    else:
                        res[k] = str(v)
                return res

            return {
                "ok": True,
                "class_type": cls_name,
                "required": _trim_inputs(raw_inputs.get("required", {})),
                "optional": _trim_inputs(raw_inputs.get("optional", {})),
                "return_types": list(getattr(cls, "RETURN_TYPES", ())),
                "return_names": list(getattr(cls, "RETURN_NAMES", ())),
            }
        except Exception as e:
            return {"ok": False, "error": f"读取节点定义失败: {e}"}

    if name in ("list_comfy_dir", "search_comfy_files", "read_comfy_file"):
        if workspace_access not in ("readonly", "readwrite"):
            return {"ok": False, "error": "当前设置已关闭 ComfyUI 安装目录访问，请在设置中开启只读或读写模式"}

    if name in ("edit_comfy_file", "write_comfy_file"):
        if workspace_access != "readwrite":
            return {"ok": False, "error": "当前为只读或关闭模式，禁止修改文件；如需修改插件文件或配置，请在设置中切换为「读写模式」"}

    if name == "list_comfy_dir":
        try:
            target, rel = _resolve_comfy_path(args.get("path") or "")
            if not os.path.isdir(target):
                return {"ok": False, "error": f"目录不存在: {rel or '.'}"}
            pattern = (args.get("pattern") or "").strip()
            limit = min(200, max(1, int(args.get("max_entries") or 100)))
            entries = []
            for entry in sorted(os.scandir(target), key=lambda x: (not x.is_dir(), x.name.lower())):
                if entry.name in (".git", "__pycache__"):
                    continue
                if pattern and not fnmatch.fnmatch(entry.name.lower(), pattern.lower()):
                    continue
                child_rel = f"{rel}/{entry.name}" if rel else entry.name
                if _is_secret_path(child_rel):
                    continue
                item = {"name": entry.name, "path": child_rel, "type": "dir" if entry.is_dir() else "file"}
                if entry.is_file():
                    try:
                        item["size"] = entry.stat().st_size
                    except Exception:
                        pass
                entries.append(item)
                if len(entries) >= limit:
                    break
            return {"ok": True, "root": _get_comfy_root(), "path": rel or ".", "count": len(entries), "entries": entries}
        except Exception as e:
            return {"ok": False, "error": str(e)}

    if name == "search_comfy_files":
        try:
            query = str(args.get("query") or "").strip()
            if not query:
                return {"ok": False, "error": "缺少搜索关键词 query"}
            target, rel = _resolve_comfy_path(args.get("path") or "")
            if not os.path.exists(target):
                return {"ok": False, "error": f"路径不存在: {rel or '.'}"}
            file_pat = (args.get("file_pattern") or "").strip()
            max_hits = min(60, max(1, int(args.get("max_results") or 30)))
            q_lower = query.lower()
            skip_dirs = {".git", "__pycache__", "node_modules", ".venv", "venv", "models", "output", "temp"}
            hits = []
            root = _get_comfy_root()

            def _scan_file(fpath):
                frel = os.path.relpath(fpath, root).replace("\\", "/")
                if _is_secret_path(frel):
                    return
                if file_pat and not fnmatch.fnmatch(os.path.basename(fpath).lower(), file_pat.lower()):
                    return
                try:
                    if os.path.getsize(fpath) > 1024 * 1024:
                        return
                    with open(fpath, "r", encoding="utf-8", errors="ignore") as f:
                        for lineno, line in enumerate(f, 1):
                            if q_lower in line.lower():
                                hits.append({"path": frel, "line": lineno, "text": line.strip()[:220]})
                                if len(hits) >= max_hits:
                                    return
                except Exception:
                    return

            if os.path.isfile(target):
                _scan_file(target)
            else:
                for dirpath, dirnames, filenames in os.walk(target):
                    dirnames[:] = [d for d in dirnames if d not in skip_dirs]
                    for fn in filenames:
                        _scan_file(os.path.join(dirpath, fn))
                        if len(hits) >= max_hits:
                            break
                    if len(hits) >= max_hits:
                        break
            return {"ok": True, "path": rel or ".", "query": query, "count": len(hits), "matches": hits}
        except Exception as e:
            return {"ok": False, "error": str(e)}

    if name == "read_comfy_file":
        try:
            target, rel = _resolve_comfy_path(args.get("path") or "")
            if not rel or not os.path.isfile(target):
                return {"ok": False, "error": f"文件不存在: {rel}"}
            if os.path.getsize(target) > 2 * 1024 * 1024:
                return {"ok": False, "error": "文件超过 2MB，无法直接整文件读取"}
            with open(target, "r", encoding="utf-8", errors="replace") as f:
                all_lines = f.readlines()
            total = len(all_lines)
            start = max(1, int(args.get("start_line") or 1))
            end = min(total, int(args.get("end_line") or (start + 249)))
            if end - start + 1 > 400:
                end = start + 399
            snippet = "".join(f"{i}: {all_lines[i - 1]}" for i in range(start, end + 1)) if total else ""
            return {"ok": True, "path": rel, "total_lines": total, "start_line": start, "end_line": end, "content": snippet}
        except Exception as e:
            return {"ok": False, "error": str(e)}

    if name == "edit_comfy_file":
        try:
            target, rel = _resolve_comfy_path(args.get("path") or "")
            if not rel or not os.path.isfile(target):
                return {"ok": False, "error": f"文件不存在: {rel}"}
            old_text = args.get("old_text")
            new_text = args.get("new_text")
            if not isinstance(old_text, str) or not old_text:
                return {"ok": False, "error": "old_text 不能为空"}
            if not isinstance(new_text, str):
                return {"ok": False, "error": "new_text 必须为字符串"}
            with open(target, "r", encoding="utf-8", errors="replace") as f:
                orig = f.read()
            count = orig.count(old_text)
            if count == 0:
                return {"ok": False, "error": "未在文件中找到完全匹配的 old_text，请先用 read_comfy_file 核对精确文本"}
            replace_all = bool(args.get("replace_all"))
            if count > 1 and not replace_all:
                return {"ok": False, "error": f"old_text 匹配到 {count} 处，请提供更长上下文或设置 replace_all=true"}
            bak_path = target + ".bak"
            with open(bak_path, "w", encoding="utf-8") as bf:
                bf.write(orig)
            updated = orig.replace(old_text, new_text) if replace_all else orig.replace(old_text, new_text, 1)
            with open(target, "w", encoding="utf-8") as f:
                f.write(updated)
            return {
                "ok": True,
                "path": rel,
                "replaced_count": count if replace_all else 1,
                "backup": rel + ".bak",
                "message": f"已修改 {rel}（已备份原文件至 {rel}.bak）",
            }
        except Exception as e:
            return {"ok": False, "error": str(e)}

    if name == "write_comfy_file":
        try:
            target, rel = _resolve_comfy_path(args.get("path") or "")
            if not rel:
                return {"ok": False, "error": "请提供有效的文件相对路径 path"}
            content = args.get("content")
            if not isinstance(content, str):
                return {"ok": False, "error": "content 必须为字符串"}
            exists = os.path.isfile(target)
            if exists and not bool(args.get("overwrite")):
                return {"ok": False, "error": f"文件已存在: {rel}。如需覆盖请传 overwrite=true，或改用 edit_comfy_file 局部修改"}
            os.makedirs(os.path.dirname(target), exist_ok=True)
            backup_rel = ""
            if exists:
                with open(target, "r", encoding="utf-8", errors="replace") as rf:
                    orig = rf.read()
                with open(target + ".bak", "w", encoding="utf-8") as bf:
                    bf.write(orig)
                backup_rel = rel + ".bak"
            with open(target, "w", encoding="utf-8") as f:
                f.write(content)
            return {
                "ok": True,
                "path": rel,
                "bytes": len(content.encode("utf-8")),
                "backup": backup_rel,
                "message": f"已写入 {rel}" + (f"（已备份原文件至 {backup_rel}）" if backup_rel else ""),
            }
        except Exception as e:
            return {"ok": False, "error": str(e)}

    return {"ok": False, "error": f"未知后端工具: {name}"}


def _format_file_size(num_bytes):
    try:
        n = float(num_bytes)
    except Exception:
        return ""
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if n < 1024.0 or unit == "TB":
            return f"{n:.0f} {unit}" if unit == "B" else f"{n:.2f} {unit}"
        n /= 1024.0
    return ""


_ACTION_LABELS = {
    "move": "移动",
    "copy": "复制",
    "mkdir": "新建目录",
    "delete": "删除",
}


def _preview_manage_comfy_files(args):
    ops = args.get("operations")
    if not isinstance(ops, list) or not ops:
        return {"ok": False, "error": "operations 不能为空，请至少提供一项具体文件操作"}
    summary = str(args.get("summary") or "执行 ComfyUI 目录文件操作").strip()
    preview_ops = []
    for idx, op in enumerate(ops, 1):
        if not isinstance(op, dict):
            return {"ok": False, "error": f"第 {idx} 项操作格式无效"}
        action = str(op.get("action") or "").strip().lower()
        if action not in _ACTION_LABELS:
            return {"ok": False, "error": f"第 {idx} 项不支持的操作类型: {action}（仅支持 move/copy/mkdir/delete）"}
        src_raw = str(op.get("source") or "").strip()
        dst_raw = str(op.get("target") or "").strip()
        overwrite = bool(op.get("overwrite"))
        reason = str(op.get("reason") or "").strip()
        warning = ""
        size_text = ""

        if action == "mkdir":
            dir_raw = dst_raw or src_raw
            if not dir_raw:
                return {"ok": False, "error": f"第 {idx} 项 mkdir 缺少 target 路径"}
            _, dst_rel = _resolve_comfy_path(dir_raw)
            src_rel = ""
        elif action == "delete":
            if not src_raw:
                return {"ok": False, "error": f"第 {idx} 项 delete 缺少 source 路径"}
            src_abs, src_rel = _resolve_comfy_path(src_raw)
            if not src_rel:
                return {"ok": False, "error": "禁止删除 ComfyUI 根目录"}
            dst_rel = ""
            if not os.path.exists(src_abs):
                warning = "源文件/目录不存在"
            elif os.path.isfile(src_abs):
                size_text = _format_file_size(os.path.getsize(src_abs))
            else:
                size_text = "目录"
        else:
            if not src_raw or not dst_raw:
                return {"ok": False, "error": f"第 {idx} 项 {action} 必须同时提供 source 和 target"}
            src_abs, src_rel = _resolve_comfy_path(src_raw)
            dst_abs, dst_rel = _resolve_comfy_path(dst_raw)
            if not src_rel or not dst_rel:
                return {"ok": False, "error": f"第 {idx} 项路径不能为根目录"}
            if not os.path.exists(src_abs):
                warning = "源文件/目录不存在"
            elif os.path.isfile(src_abs):
                size_text = _format_file_size(os.path.getsize(src_abs))
            else:
                size_text = "目录"
            final_dst = dst_abs
            if (os.path.isdir(dst_abs) or dst_raw.endswith(("/", "\\"))) and os.path.basename(src_abs):
                final_dst = os.path.join(dst_abs, os.path.basename(src_abs))
                dst_rel = os.path.relpath(final_dst, _get_comfy_root()).replace("\\", "/")
            if os.path.exists(final_dst) and not overwrite:
                warning = (warning + "；" if warning else "") + "目标已存在（未开启覆盖）"

        preview_ops.append({
            "index": idx,
            "action": action,
            "actionLabel": _ACTION_LABELS[action],
            "source": src_rel,
            "target": dst_rel,
            "size": size_text,
            "overwrite": overwrite,
            "reason": reason,
            "warning": warning,
        })

    return {"ok": True, "summary": summary, "operations": preview_ops}


def _execute_manage_comfy_files(args):
    ops = args.get("operations") or []
    results = []
    succeeded = 0
    failed = 0
    root = _get_comfy_root()

    for idx, op in enumerate(ops, 1):
        action = str(op.get("action") or "").strip().lower()
        src_raw = str(op.get("source") or "").strip()
        dst_raw = str(op.get("target") or "").strip()
        overwrite = bool(op.get("overwrite"))
        try:
            if action == "mkdir":
                dst_abs, dst_rel = _resolve_comfy_path(dst_raw or src_raw)
                os.makedirs(dst_abs, exist_ok=True)
                results.append({"index": idx, "action": action, "ok": True, "target": dst_rel, "message": f"已创建目录 {dst_rel}"})
                succeeded += 1
            elif action == "delete":
                src_abs, src_rel = _resolve_comfy_path(src_raw)
                if not src_rel:
                    raise ValueError("禁止删除 ComfyUI 根目录")
                if not os.path.exists(src_abs):
                    raise FileNotFoundError(f"路径不存在: {src_rel}")
                if os.path.isdir(src_abs):
                    shutil.rmtree(src_abs)
                else:
                    os.remove(src_abs)
                results.append({"index": idx, "action": action, "ok": True, "source": src_rel, "message": f"已删除 {src_rel}"})
                succeeded += 1
            elif action in ("move", "copy"):
                src_abs, src_rel = _resolve_comfy_path(src_raw)
                dst_abs, _ = _resolve_comfy_path(dst_raw)
                if not os.path.exists(src_abs):
                    raise FileNotFoundError(f"源路径不存在: {src_rel}")
                treat_as_dir = os.path.isdir(dst_abs) or dst_raw.endswith(("/", "\\"))
                final_dst = os.path.join(dst_abs, os.path.basename(src_abs)) if treat_as_dir else dst_abs
                final_dst, final_rel = _resolve_comfy_path(os.path.relpath(final_dst, root))
                os.makedirs(os.path.dirname(final_dst), exist_ok=True)
                if os.path.exists(final_dst):
                    if not overwrite:
                        raise FileExistsError(f"目标已存在且未允许覆盖: {final_rel}")
                    if os.path.isdir(final_dst):
                        shutil.rmtree(final_dst)
                    else:
                        os.remove(final_dst)
                if action == "move":
                    shutil.move(src_abs, final_dst)
                    msg = f"已移动 {src_rel} -> {final_rel}"
                else:
                    if os.path.isdir(src_abs):
                        shutil.copytree(src_abs, final_dst)
                    else:
                        shutil.copy2(src_abs, final_dst)
                    msg = f"已复制 {src_rel} -> {final_rel}"
                results.append({"index": idx, "action": action, "ok": True, "source": src_rel, "target": final_rel, "message": msg})
                succeeded += 1
            else:
                raise ValueError(f"不支持的操作: {action}")
        except Exception as e:
            results.append({"index": idx, "action": action, "ok": False, "source": src_raw, "target": dst_raw, "error": str(e)})
            failed += 1

    return {
        "ok": failed == 0,
        "succeeded": succeeded,
        "failed": failed,
        "results": results,
        "message": f"文件操作完成：成功 {succeeded} 项" + (f"，失败 {failed} 项" if failed else ""),
    }


def _build_comfy_subprocess_env(proxy_url=""):
    env = os.environ.copy()
    py_dir = os.path.dirname(os.path.abspath(sys.executable))
    scripts_dir = os.path.join(py_dir, "Scripts")
    extra_paths = [p for p in (py_dir, scripts_dir) if os.path.isdir(p)]
    if extra_paths:
        env["PATH"] = os.pathsep.join(extra_paths) + os.pathsep + env.get("PATH", "")
    if proxy_url:
        env["HTTP_PROXY"] = proxy_url
        env["HTTPS_PROXY"] = proxy_url
        env["http_proxy"] = proxy_url
        env["https_proxy"] = proxy_url
    return env


def _rewrite_download_url(url, model_sources=None):
    ms = model_sources if isinstance(model_sources, dict) else {}
    hf_ep = str(ms.get("hfEndpoint") or "https://huggingface.co").strip().rstrip("/")
    if not (hf_ep.startswith("http://") or hf_ep.startswith("https://")):
        hf_ep = "https://huggingface.co"
    if url.startswith("https://huggingface.co/") and hf_ep != "https://huggingface.co":
        return hf_ep + url[len("https://huggingface.co"):]
    return url


def _build_download_headers(url, model_sources=None, existing=0):
    ms = model_sources if isinstance(model_sources, dict) else {}
    headers = {"User-Agent": "ComfyUI-AIChat/1.0"}
    if existing > 0:
        headers["Range"] = f"bytes={existing}-"
    low = url.lower()
    hf_ep = str(ms.get("hfEndpoint") or "https://huggingface.co").strip().rstrip("/").lower()
    hf_token = str(ms.get("hfToken") or "").strip()
    civ_key = str(ms.get("civitaiApiKey") or "").strip()
    if hf_token and ("huggingface.co" in low or "hf-mirror.com" in low or (hf_ep and low.startswith(hf_ep))):
        headers["Authorization"] = f"Bearer {hf_token}"
    elif civ_key and "civitai.com" in low:
        headers["Authorization"] = f"Bearer {civ_key}"
    return headers


def _append_civitai_token_to_url(url, model_sources=None):
    ms = model_sources if isinstance(model_sources, dict) else {}
    civ_key = str(ms.get("civitaiApiKey") or "").strip()
    if not civ_key or "civitai.com" not in url.lower():
        return url
    parsed = urllib.parse.urlsplit(url)
    qs = urllib.parse.parse_qsl(parsed.query, keep_blank_values=True)
    if any(k.lower() == "token" for k, _ in qs):
        return url
    qs.append(("token", civ_key))
    return urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, parsed.path, urllib.parse.urlencode(qs), parsed.fragment))


def _find_idm_exe(custom_path=""):
    raw = str(custom_path or "").strip().strip('"').strip("'")
    if raw:
        if os.path.isfile(raw):
            return os.path.abspath(raw)
        cand = os.path.join(raw, "IDMan.exe")
        if os.path.isfile(cand):
            return os.path.abspath(cand)

    if os.name == "nt":
        try:
            import winreg
            reg_checks = [
                (winreg.HKEY_CURRENT_USER, r"Software\DownloadManager", "ExePath"),
                (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Internet Download Manager", "ExePath"),
                (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Internet Download Manager", "ExePath"),
            ]
            for hive, subkey, val_name in reg_checks:
                try:
                    with winreg.OpenKey(hive, subkey) as k:
                        v, _ = winreg.QueryValueEx(k, val_name)
                        if isinstance(v, str) and os.path.isfile(v.strip().strip('"')):
                            return os.path.abspath(v.strip().strip('"'))
                except OSError:
                    continue
            uninstall_roots = [
                (winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Uninstall"),
                (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
                (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"),
            ]
            for hive, root_key in uninstall_roots:
                try:
                    with winreg.OpenKey(hive, root_key) as rk:
                        idx = 0
                        while True:
                            try:
                                name = winreg.EnumKey(rk, idx)
                            except OSError:
                                break
                            idx += 1
                            try:
                                with winreg.OpenKey(rk, name) as sk:
                                    disp = ""
                                    try:
                                        disp, _ = winreg.QueryValueEx(sk, "DisplayName")
                                    except OSError:
                                        pass
                                    if "internet download manager" not in str(disp).lower() and "idm" not in name.lower():
                                        continue
                                    for field in ("InstallLocation", "DisplayIcon"):
                                        try:
                                            fv, _ = winreg.QueryValueEx(sk, field)
                                            fv = str(fv or "").split(",")[0].strip().strip('"')
                                            if fv.lower().endswith("idman.exe") and os.path.isfile(fv):
                                                return os.path.abspath(fv)
                                            if os.path.isdir(fv) and os.path.isfile(os.path.join(fv, "IDMan.exe")):
                                                return os.path.abspath(os.path.join(fv, "IDMan.exe"))
                                        except OSError:
                                            continue
                            except OSError:
                                continue
                except OSError:
                    continue
        except Exception:
            pass

        candidates = []
        for env_k in ("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"):
            base = os.environ.get(env_k)
            if base:
                candidates.append(os.path.join(base, "Internet Download Manager", "IDMan.exe"))
        for drv in ("C:", "D:", "E:", "F:"):
            candidates.append(os.path.join(drv + "\\", "Internet Download Manager", "IDMan.exe"))
            candidates.append(os.path.join(drv + "\\", "Program Files (x86)", "Internet Download Manager", "IDMan.exe"))
            candidates.append(os.path.join(drv + "\\", "Program Files", "Internet Download Manager", "IDMan.exe"))
            candidates.append(os.path.join(drv + "\\", "IDM", "IDMan.exe"))
            candidates.append(os.path.join(drv + "\\", "Software", "IDM", "IDMan.exe"))
        for p in candidates:
            if os.path.isfile(p):
                return os.path.abspath(p)

    for exe_name in ("IDMan.exe", "IDMan"):
        found = shutil.which(exe_name)
        if found and os.path.isfile(found):
            return os.path.abspath(found)
    return ""


async def _probe_gopeed_api(api_url="http://127.0.0.1:9999", token="", timeout=1.5):
    base = str(api_url or "http://127.0.0.1:9999").strip().rstrip("/")
    if not (base.startswith("http://") or base.startswith("https://")):
        base = "http://" + base
    headers = {}
    clean_tok = str(token or "").strip()
    if clean_tok:
        headers["X-Api-Token"] = clean_tok
    try:
        client_timeout = aiohttp.ClientTimeout(total=timeout)
        async with aiohttp.ClientSession(timeout=client_timeout, trust_env=False) as session:
            async with session.get(f"{base}/api/v1/info", headers=headers) as resp:
                if resp.status in (401, 403):
                    return {"available": False, "apiUrl": base, "version": "", "error": "Gopeed API 鉴权失败，请检查 Token"}
                if resp.status != 200:
                    return {"available": False, "apiUrl": base, "version": "", "error": f"HTTP {resp.status}"}
                data = await resp.json(content_type=None)
                if isinstance(data, dict) and data.get("code", 0) == 0:
                    info = data.get("data") if isinstance(data.get("data"), dict) else {}
                    return {"available": True, "apiUrl": base, "version": str(info.get("version") or ""), "error": ""}
                msg = data.get("message") if isinstance(data, dict) else "响应格式异常"
                return {"available": False, "apiUrl": base, "version": "", "error": str(msg or "API 返回失败")}
    except Exception:
        return {"available": False, "apiUrl": base, "version": "", "error": "未连接（请打开 Gopeed 并在设置→API 中开启接口）"}


async def _probe_aria2_rpc(rpc_url="", secret="", timeout=1.5):
    raw = str(rpc_url or "").strip()
    if raw:
        candidates = [raw if raw.startswith(("http://", "https://")) else "http://" + raw]
    else:
        candidates = ["http://127.0.0.1:16800/jsonrpc", "http://127.0.0.1:6800/jsonrpc"]

    clean_secret = str(secret or "").strip()
    params = [f"token:{clean_secret}"] if clean_secret else []
    payload = {"jsonrpc": "2.0", "id": "comfyui_ai_chat_probe", "method": "aria2.getVersion", "params": params}
    last_err = "未连接（支持 Motrix 16800 或 Aria2 6800）"

    client_timeout = aiohttp.ClientTimeout(total=timeout)
    async with aiohttp.ClientSession(timeout=client_timeout, trust_env=False) as session:
        for cand in candidates:
            try:
                async with session.post(cand, json=payload) as resp:
                    data = await resp.json(content_type=None)
                    if resp.status == 200 and isinstance(data, dict) and isinstance(data.get("result"), dict):
                        ver = str(data["result"].get("version") or "")
                        flavor = "Motrix" if ":16800/" in cand else "Aria2"
                        return {
                            "available": True,
                            "rpcUrl": cand,
                            "version": ver,
                            "flavor": flavor,
                            "error": "",
                        }
                    if isinstance(data, dict) and isinstance(data.get("error"), dict):
                        em = str(data["error"].get("message") or "RPC 鉴权失败")
                        last_err = f"{em}（请检查 Aria2 Secret）"
                    else:
                        last_err = f"HTTP {resp.status}"
            except Exception:
                continue

    return {"available": False, "rpcUrl": candidates[0], "version": "", "flavor": "Aria2/Motrix", "error": last_err}


def _tokenize_custom_download_cmd(template):
    raw = str(template or "").strip()
    if not raw:
        return []
    tokens = shlex.split(raw, posix=(os.name != "nt"))
    if os.name == "nt":
        cleaned = []
        for tok in tokens:
            if len(tok) >= 2 and ((tok[0] == '"' and tok[-1] == '"') or (tok[0] == "'" and tok[-1] == "'")):
                cleaned.append(tok[1:-1])
            else:
                cleaned.append(tok)
        tokens = cleaned
    return tokens


def _inspect_custom_download_cmd(template):
    raw = str(template or "").strip()
    if not raw:
        return {"available": False, "executable": "", "error": "未配置自定义下载命令模板"}
    try:
        tokens = _tokenize_custom_download_cmd(raw)
    except Exception as e:
        return {"available": False, "executable": "", "error": f"命令语法错误：{e}"}
    if not tokens:
        return {"available": False, "executable": "", "error": "未配置自定义下载命令模板"}
    exe = tokens[0]
    resolved = exe if os.path.isfile(exe) else (shutil.which(exe) or "")
    if not resolved:
        return {"available": False, "executable": exe, "error": f"未找到可执行程序：{exe}"}
    return {"available": True, "executable": resolved, "error": ""}


async def detect_local_downloaders(downloader_cfg=None):
    dl = downloader_cfg if isinstance(downloader_cfg, dict) else {}
    gopeed_info, aria2_info = await asyncio.gather(
        _probe_gopeed_api(
            api_url=dl.get("gopeedApiUrl") or "http://127.0.0.1:9999",
            token=dl.get("gopeedToken") or "",
        ),
        _probe_aria2_rpc(
            rpc_url=dl.get("aria2RpcUrl") or "",
            secret=dl.get("aria2Secret") or "",
        ),
    )
    idm_exe = _find_idm_exe(dl.get("idmPath") or "")
    idm_info = {
        "available": bool(idm_exe),
        "path": idm_exe,
        "error": "" if idm_exe else "未自动找到 IDMan.exe（可在设置中手动填写路径）",
    }
    custom_info = _inspect_custom_download_cmd(dl.get("customCommand") or "")
    if gopeed_info["available"]:
        recommended = "gopeed"
    elif aria2_info["available"]:
        recommended = "aria2"
    elif idm_info["available"]:
        recommended = "idm"
    elif custom_info["available"]:
        recommended = "custom"
    else:
        recommended = "builtin"
    return {
        "gopeed": gopeed_info,
        "aria2": aria2_info,
        "idm": idm_info,
        "custom": custom_info,
        "builtin": {"available": True, "label": "内置流式下载"},
        "recommended": recommended,
    }


def _resolve_effective_downloader(downloader_cfg, detected, override_downloader=""):
    ov = str(override_downloader or "").strip().lower()
    if ov in ("gopeed", "aria2", "idm", "custom", "builtin"):
        return ov
    mode = str((downloader_cfg or {}).get("mode") or "auto").strip().lower()
    if mode in ("gopeed", "aria2", "idm", "custom", "builtin"):
        return mode
    return str((detected or {}).get("recommended") or "builtin")


async def _preview_download_comfy_file(args, proxy_url="", model_sources=None, downloader_cfg=None):
    raw_url = str(args.get("url") or "").strip()
    url = _rewrite_download_url(raw_url, model_sources)
    target_raw = str(args.get("target_path") or "").strip()
    overwrite = bool(args.get("overwrite"))
    reason = str(args.get("reason") or "").strip()
    if not url or not (url.startswith("http://") or url.startswith("https://")):
        return {"ok": False, "error": "请提供有效的 http:// 或 https:// 下载链接"}
    if not target_raw:
        return {"ok": False, "error": "请提供相对于 ComfyUI 根目录的目标保存路径 target_path"}
    try:
        target_abs, target_rel = _resolve_comfy_path(target_raw)
    except Exception as e:
        return {"ok": False, "error": str(e)}
    if not target_rel:
        return {"ok": False, "error": "target_path 不能为根目录"}
    if os.path.isdir(target_abs) or target_raw.endswith(("/", "\\")):
        parsed_name = os.path.basename(urllib.parse.unquote(urllib.parse.urlparse(url).path)) or "downloaded_file.bin"
        target_abs = os.path.join(target_abs, parsed_name)
        target_rel = os.path.relpath(target_abs, _get_comfy_root()).replace("\\", "/")

    detected = await detect_local_downloaders(downloader_cfg)
    eff_dl = _resolve_effective_downloader(downloader_cfg, detected)
    dl_labels = {
        "gopeed": "Gopeed 本地下载",
        "aria2": f"{detected['aria2'].get('flavor') or 'Aria2/Motrix'} RPC 下载",
        "idm": "IDM 本地下载",
        "custom": "自定义命令下载",
        "builtin": "内置流式下载",
    }
    dl_options = [
        {
            "id": "gopeed",
            "label": "Gopeed",
            "available": bool(detected["gopeed"]["available"]),
            "detail": f"已连接 {detected['gopeed']['version']}".strip() if detected["gopeed"]["available"] else "未开启 API",
        },
        {
            "id": "aria2",
            "label": detected["aria2"].get("flavor") or "Aria2/Motrix",
            "available": bool(detected["aria2"]["available"]),
            "detail": f"已连接 {detected['aria2']['version']}".strip() if detected["aria2"]["available"] else "未开启 RPC",
        },
        {
            "id": "idm",
            "label": "IDM",
            "available": bool(detected["idm"]["available"]),
            "detail": "已就绪" if detected["idm"]["available"] else "未检测到路径",
        },
    ]
    if str((downloader_cfg or {}).get("customCommand") or "").strip() or eff_dl == "custom":
        dl_options.append(
            {
                "id": "custom",
                "label": "自定义命令",
                "available": bool(detected["custom"]["available"]),
                "detail": os.path.basename(detected["custom"]["executable"]) if detected["custom"]["available"] else "未就绪",
            }
        )
    dl_options.append(
        {
            "id": "builtin",
            "label": "内置下载",
            "available": True,
            "detail": "断点续传",
        }
    )

    warnings = []
    if os.path.exists(target_abs) and not overwrite:
        warnings.append("目标文件已存在（未开启覆盖，确认后将跳过；如需覆盖请传 overwrite=true）")
    part_path = target_abs + ".part"
    if eff_dl == "builtin" and os.path.exists(part_path):
        part_sz = _format_file_size(os.path.getsize(part_path))
        warnings.append(f"检测到未完成缓存 ({part_sz})，将自动断点续传")
    ms = model_sources if isinstance(model_sources, dict) else {}
    if eff_dl == "idm" and str(ms.get("hfToken") or "").strip() and ("huggingface.co" in url.lower() or "hf-mirror.com" in url.lower()):
        warnings.append("若该模型为受限仓库需要 HF Token 鉴权，IDM 命令行不支持自定义 Header，建议改选 Gopeed / Aria2 或内置下载")
    if eff_dl in ("gopeed", "aria2", "idm", "custom") and not detected[eff_dl]["available"]:
        warnings.append(detected[eff_dl]["error"])

    mode_desc = (
        f"将调用 {dl_labels.get(eff_dl, eff_dl)} 后台下载（不阻塞对话）"
        if eff_dl in ("gopeed", "aria2", "idm", "custom")
        else "内置流式分块下载（支持断点续传）"
    )
    summary = str(args.get("summary") or f"下载文件到 {target_rel}").strip()
    return {
        "ok": True,
        "summary": summary,
        "downloader": eff_dl,
        "downloaderOptions": dl_options,
        "operations": [
            {
                "index": 1,
                "action": "download",
                "actionLabel": dl_labels.get(eff_dl, "联网下载"),
                "source": url,
                "target": target_rel,
                "size": f"代理: {proxy_url}" if proxy_url else "直连",
                "overwrite": overwrite,
                "reason": reason or mode_desc,
                "warning": "；".join(w for w in warnings if w),
            }
        ],
    }


async def _dispatch_download_aria2(url, target_abs, target_rel, headers, proxy_url="", downloader_cfg=None):
    dl = downloader_cfg if isinstance(downloader_cfg, dict) else {}
    probe = await _probe_aria2_rpc(dl.get("aria2RpcUrl") or "", dl.get("aria2Secret") or "")
    if not probe["available"]:
        return {
            "ok": False,
            "error": f"连接 Aria2/Motrix RPC ({probe['rpcUrl']}) 失败：{probe['error']}。请确认 Motrix 或 Aria2 正在运行。",
        }
    os.makedirs(os.path.dirname(target_abs), exist_ok=True)
    options = {
        "dir": os.path.dirname(target_abs),
        "out": os.path.basename(target_abs),
    }
    req_headers = [f"{k}: {v}" for k, v in (headers or {}).items() if k.lower() != "range"]
    if req_headers:
        options["header"] = req_headers
    if proxy_url:
        options["all-proxy"] = proxy_url
    clean_secret = str(dl.get("aria2Secret") or "").strip()
    params = ([f"token:{clean_secret}"] if clean_secret else []) + [[url], options]
    payload = {"jsonrpc": "2.0", "id": f"comfyui_{uuid.uuid4().hex[:8]}", "method": "aria2.addUri", "params": params}
    try:
        timeout = aiohttp.ClientTimeout(total=10)
        async with aiohttp.ClientSession(timeout=timeout, trust_env=False) as session:
            async with session.post(probe["rpcUrl"], json=payload) as resp:
                data = await resp.json(content_type=None)
                if resp.status != 200 or not isinstance(data, dict) or data.get("error"):
                    err_obj = data.get("error") if isinstance(data, dict) else None
                    err_msg = (err_obj.get("message") if isinstance(err_obj, dict) else str(err_obj)) or f"HTTP {resp.status}"
                    return {"ok": False, "error": f"推送至 {probe['flavor']} 失败: {err_msg}"}
                gid = str(data.get("result") or "")
                return {
                    "ok": True,
                    "dispatched": True,
                    "async_external": True,
                    "downloader": "aria2",
                    "task_id": gid,
                    "path": target_rel,
                    "abs_path": target_abs,
                    "message": f"已推送至 {probe['flavor']} 开始后台下载 → {target_rel}（不阻塞当前对话，下载完成后在 ComfyUI 按 R 刷新节点即可使用）",
                }
    except Exception as e:
        return {"ok": False, "error": f"推送至 Aria2/Motrix 失败：{e}"}


def _dispatch_download_custom(url, target_abs, target_rel, proxy_url="", downloader_cfg=None, model_sources=None):
    dl = downloader_cfg if isinstance(downloader_cfg, dict) else {}
    template = str(dl.get("customCommand") or "").strip()
    info = _inspect_custom_download_cmd(template)
    if not info["available"]:
        return {"ok": False, "error": f"自定义下载命令不可用：{info['error']}"}
    os.makedirs(os.path.dirname(target_abs), exist_ok=True)
    final_url = _append_civitai_token_to_url(url, model_sources)
    headers = _build_download_headers(url, model_sources, existing=0)
    auth_val = str(headers.get("Authorization") or "")
    bare_token = auth_val[7:].strip() if auth_val.lower().startswith("bearer ") else auth_val
    replacements = {
        "{url}": final_url,
        "{dir}": os.path.dirname(target_abs),
        "{filename}": os.path.basename(target_abs),
        "{path}": target_abs,
        "{proxy}": str(proxy_url or ""),
        "{token}": bare_token,
    }
    raw_tokens = _tokenize_custom_download_cmd(template)
    cmd = []
    for idx, tok in enumerate(raw_tokens):
        val = info["executable"] if idx == 0 else tok
        for k, v in replacements.items():
            if k in val:
                val = val.replace(k, v)
        cmd.append(val)
    try:
        kwargs = {}
        if os.name == "nt":
            kwargs["creationflags"] = getattr(subprocess, "DETACHED_PROCESS", 0) | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
        subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **kwargs)
        exe_name = os.path.basename(info["executable"])
        return {
            "ok": True,
            "dispatched": True,
            "async_external": True,
            "downloader": "custom",
            "path": target_rel,
            "abs_path": target_abs,
            "message": f"已通过自定义命令 ({exe_name}) 启动后台下载 → {target_rel}（不阻塞当前对话，下载完成后在 ComfyUI 按 R 刷新节点即可使用）",
        }
    except Exception as e:
        return {"ok": False, "error": f"启动自定义下载命令失败：{e}"}


async def _dispatch_download_gopeed(url, target_abs, target_rel, headers, downloader_cfg=None):
    dl = downloader_cfg if isinstance(downloader_cfg, dict) else {}
    base = str(dl.get("gopeedApiUrl") or "http://127.0.0.1:9999").strip().rstrip("/")
    if not (base.startswith("http://") or base.startswith("https://")):
        base = "http://" + base
    api_headers = {"Content-Type": "application/json"}
    tok = str(dl.get("gopeedToken") or "").strip()
    if tok:
        api_headers["X-Api-Token"] = tok
    req_headers = {k: v for k, v in (headers or {}).items() if k.lower() != "range"}
    os.makedirs(os.path.dirname(target_abs), exist_ok=True)
    payload = {
        "req": {
            "url": url,
            "extra": {"header": req_headers},
        },
        "opts": {
            "name": os.path.basename(target_abs),
            "path": os.path.dirname(target_abs),
        },
    }
    try:
        timeout = aiohttp.ClientTimeout(total=10)
        async with aiohttp.ClientSession(timeout=timeout, trust_env=False) as session:
            async with session.post(f"{base}/api/v1/tasks", headers=api_headers, json=payload) as resp:
                body = await resp.json(content_type=None)
                if resp.status != 200 or not isinstance(body, dict) or body.get("code", 0) != 0:
                    err_msg = (body.get("message") if isinstance(body, dict) else None) or f"HTTP {resp.status}"
                    return {"ok": False, "error": f"推送至 Gopeed 失败: {err_msg}"}
                task_id = str(body.get("data") or "")
                return {
                    "ok": True,
                    "dispatched": True,
                    "async_external": True,
                    "downloader": "gopeed",
                    "task_id": task_id,
                    "path": target_rel,
                    "abs_path": target_abs,
                    "message": f"已推送至 Gopeed 开始后台下载 → {target_rel}（不阻塞当前对话，下载完成后在 ComfyUI 按 R 刷新节点即可使用）",
                }
    except Exception as e:
        return {
            "ok": False,
            "error": f"连接 Gopeed API ({base}) 失败：{e}。请先打开 Gopeed 并在「设置 → API」中开启接口，或改用 IDM / 内置下载。",
        }


def _dispatch_download_idm(url, target_abs, target_rel, downloader_cfg=None, model_sources=None):
    dl = downloader_cfg if isinstance(downloader_cfg, dict) else {}
    idm_exe = _find_idm_exe(dl.get("idmPath") or "")
    if not idm_exe:
        return {
            "ok": False,
            "error": "未找到 IDMan.exe，请在插件设置中填写 IDM 安装路径，或改用 Gopeed / 内置下载。",
        }
    os.makedirs(os.path.dirname(target_abs), exist_ok=True)
    final_url = _append_civitai_token_to_url(url, model_sources)
    cmd = [idm_exe, "/d", final_url, "/p", os.path.dirname(target_abs), "/f", os.path.basename(target_abs)]
    if dl.get("idmSilent", True):
        cmd.append("/n")
    try:
        kwargs = {}
        if os.name == "nt":
            kwargs["creationflags"] = getattr(subprocess, "DETACHED_PROCESS", 0) | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
        subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **kwargs)
        return {
            "ok": True,
            "dispatched": True,
            "async_external": True,
            "downloader": "idm",
            "path": target_rel,
            "abs_path": target_abs,
            "message": f"已推送至 IDM 开始后台下载 → {target_rel}（不阻塞当前对话，下载完成后在 ComfyUI 按 R 刷新节点即可使用）",
        }
    except Exception as e:
        return {"ok": False, "error": f"启动 IDM 失败 ({idm_exe}): {e}"}


async def _execute_download_comfy_file(args, proxy_url="", emit=None, model_sources=None, downloader_cfg=None, chosen_downloader=""):
    url = _rewrite_download_url(str(args.get("url") or "").strip(), model_sources)
    target_raw = str(args.get("target_path") or "").strip()
    overwrite = bool(args.get("overwrite"))
    target_abs, target_rel = _resolve_comfy_path(target_raw)
    if os.path.isdir(target_abs) or target_raw.endswith(("/", "\\")):
        parsed_name = os.path.basename(urllib.parse.unquote(urllib.parse.urlparse(url).path)) or "downloaded_file.bin"
        target_abs = os.path.join(target_abs, parsed_name)
        target_rel = os.path.relpath(target_abs, _get_comfy_root()).replace("\\", "/")

    if os.path.exists(target_abs) and not overwrite:
        return {
            "ok": True,
            "path": target_rel,
            "skipped": True,
            "size_text": _format_file_size(os.path.getsize(target_abs)),
            "message": f"目标文件已存在，已跳过下载: {target_rel}",
        }

    dl_cfg = downloader_cfg if isinstance(downloader_cfg, dict) else {}
    explicit = str(chosen_downloader or "").strip().lower()
    cfg_mode = str(dl_cfg.get("mode") or "auto").strip().lower()
    if explicit in ("gopeed", "aria2", "idm", "custom", "builtin"):
        eff_dl = explicit
    elif cfg_mode in ("gopeed", "aria2", "idm", "custom", "builtin"):
        eff_dl = cfg_mode
    else:
        detected = await detect_local_downloaders(dl_cfg)
        eff_dl = detected["recommended"]

    is_auto_fallback = (not explicit) and (cfg_mode == "auto")
    if eff_dl == "gopeed":
        headers = _build_download_headers(url, model_sources, existing=0)
        res = await _dispatch_download_gopeed(url, target_abs, target_rel, headers, dl_cfg)
        if res.get("ok") or not is_auto_fallback:
            return res
        for fb_fn in (
            lambda: _dispatch_download_aria2(url, target_abs, target_rel, headers, proxy_url, dl_cfg),
        ):
            fb_res = await fb_fn()
            if fb_res.get("ok"):
                return fb_res
        idm_res = _dispatch_download_idm(url, target_abs, target_rel, dl_cfg, model_sources)
        if idm_res.get("ok"):
            idm_res["message"] = "Gopeed 未响应，已自动改用 IDM 后台下载 → " + target_rel
            return idm_res
    elif eff_dl == "aria2":
        headers = _build_download_headers(url, model_sources, existing=0)
        res = await _dispatch_download_aria2(url, target_abs, target_rel, headers, proxy_url, dl_cfg)
        if res.get("ok") or not is_auto_fallback:
            return res
        idm_res = _dispatch_download_idm(url, target_abs, target_rel, dl_cfg, model_sources)
        if idm_res.get("ok"):
            return idm_res
    elif eff_dl == "idm":
        res = _dispatch_download_idm(url, target_abs, target_rel, dl_cfg, model_sources)
        if res.get("ok") or not is_auto_fallback:
            return res
    elif eff_dl == "custom":
        res = _dispatch_download_custom(url, target_abs, target_rel, proxy_url, dl_cfg, model_sources)
        if res.get("ok") or not is_auto_fallback:
            return res

    os.makedirs(os.path.dirname(target_abs), exist_ok=True)
    part_path = target_abs + ".part"
    existing = os.path.getsize(part_path) if os.path.isfile(part_path) else 0
    headers = _build_download_headers(url, model_sources, existing=existing)

    timeout = aiohttp.ClientTimeout(total=None, sock_connect=30, sock_read=120)
    downloaded = existing
    started = time.monotonic()
    last_emit = 0.0
    file_name = os.path.basename(target_rel)

    async with aiohttp.ClientSession(timeout=timeout, trust_env=True) as session:
        async with session.get(url, headers=headers, proxy=proxy_url or None, allow_redirects=True) as resp:
            if resp.status == 416 and existing > 0:
                os.replace(part_path, target_abs)
                sz = _format_file_size(os.path.getsize(target_abs))
                return {"ok": True, "path": target_rel, "size_text": sz, "message": f"文件已完整下载至 {target_rel} ({sz})"}
            if resp.status not in (200, 206):
                return {"ok": False, "error": f"下载失败，HTTP 状态码 {resp.status}"}

            if resp.status == 200 and existing > 0:
                existing = 0
                downloaded = 0

            content_len = resp.headers.get("Content-Length")
            total_bytes = (existing + int(content_len)) if content_len and content_len.isdigit() else 0
            mode = "ab" if (resp.status == 206 and existing > 0) else "wb"

            with open(part_path, mode) as f:
                async for chunk in resp.content.iter_chunked(1024 * 1024):
                    if not chunk:
                        continue
                    f.write(chunk)
                    downloaded += len(chunk)
                    now = time.monotonic()
                    if emit is not None and (now - last_emit) >= 0.7:
                        last_emit = now
                        elapsed = max(0.05, now - started)
                        speed = (downloaded - existing) / elapsed
                        speed_txt = f"{_format_file_size(speed)}/s"
                        if total_bytes > 0:
                            pct = min(100, int(downloaded * 100 / total_bytes))
                            prog = f"下载 {file_name}: {_format_file_size(downloaded)} / {_format_file_size(total_bytes)} ({pct}%) · {speed_txt}"
                        else:
                            prog = f"下载 {file_name}: {_format_file_size(downloaded)} · {speed_txt}"
                        await emit({"type": "ai_step_progress", "tool": "download_comfy_file", "label": prog})

    os.replace(part_path, target_abs)
    final_size = _format_file_size(os.path.getsize(target_abs))
    return {
        "ok": True,
        "path": target_rel,
        "bytes": os.path.getsize(target_abs),
        "size_text": final_size,
        "message": f"已下载完成：{target_rel}（{final_size}）",
    }


def _preview_install_comfy_node(args, proxy_url=""):
    repo_url = str(args.get("repo_url") or "").strip()
    if not repo_url or not (repo_url.startswith("http://") or repo_url.startswith("https://") or repo_url.startswith("git@")):
        return {"ok": False, "error": "请提供有效的 Git 仓库地址 repo_url"}
    raw_folder = str(args.get("folder_name") or "").strip()
    if not raw_folder:
        slug = repo_url.rstrip("/").split("/")[-1]
        if slug.endswith(".git"):
            slug = slug[:-4]
        raw_folder = re.sub(r"[^A-Za-z0-9._-]", "_", slug) or "custom_node_repo"
    rel_dir = f"custom_nodes/{raw_folder}"
    try:
        abs_dir, rel_dir = _resolve_comfy_path(rel_dir)
    except Exception as e:
        return {"ok": False, "error": str(e)}
    install_req = args.get("install_requirements", True)
    branch = str(args.get("branch") or "").strip()
    reason = str(args.get("reason") or "").strip()
    exists = os.path.isdir(abs_dir)
    ops = [
        {
            "index": 1,
            "action": "install",
            "actionLabel": "更新插件" if exists else "克隆插件",
            "source": repo_url + (f" (分支: {branch})" if branch else ""),
            "target": rel_dir,
            "size": f"代理: {proxy_url}" if proxy_url else "直连",
            "overwrite": False,
            "reason": reason or ("目录已存在，将执行 git pull 更新" if exists else "执行 git clone --depth 1 到 custom_nodes"),
            "warning": "目录已存在，将尝试 git pull 更新" if exists else "",
        }
    ]
    if install_req:
        ops.append(
            {
                "index": 2,
                "action": "command",
                "actionLabel": "安装依赖",
                "source": f'"{sys.executable}" -m pip install -r {rel_dir}/requirements.txt',
                "target": "",
                "size": "ComfyUI 内置 Python",
                "overwrite": False,
                "reason": "若仓库包含 requirements.txt，自动使用当前 ComfyUI Python 环境安装依赖",
                "warning": "",
            }
        )
    summary = str(args.get("summary") or f"安装 ComfyUI 插件 {raw_folder}").strip()
    return {"ok": True, "summary": summary, "operations": ops}


async def _run_subproc_capture(cmd_list_or_str, cwd, env, timeout_sec=600, shell=False):
    if shell:
        proc = await asyncio.create_subprocess_shell(
            cmd_list_or_str,
            cwd=cwd,
            env=env,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
        )
    else:
        proc = await asyncio.create_subprocess_exec(
            *cmd_list_or_str,
            cwd=cwd,
            env=env,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
        )
    try:
        out_bytes, _ = await asyncio.wait_for(proc.communicate(), timeout=timeout_sec)
        text = (out_bytes or b"").decode("utf-8", errors="replace")
        return proc.returncode, text
    except asyncio.TimeoutError:
        try:
            proc.kill()
        except Exception:
            pass
        return -1, f"命令执行超时（超过 {timeout_sec} 秒）"
    except asyncio.CancelledError:
        try:
            proc.kill()
        except Exception:
            pass
        raise


async def _execute_install_comfy_node(args, proxy_url="", emit=None):
    repo_url = str(args.get("repo_url") or "").strip()
    raw_folder = str(args.get("folder_name") or "").strip()
    if not raw_folder:
        slug = repo_url.rstrip("/").split("/")[-1]
        if slug.endswith(".git"):
            slug = slug[:-4]
        raw_folder = re.sub(r"[^A-Za-z0-9._-]", "_", slug) or "custom_node_repo"
    branch = str(args.get("branch") or "").strip()
    install_req = bool(args.get("install_requirements", True))
    abs_dir, rel_dir = _resolve_comfy_path(f"custom_nodes/{raw_folder}")
    custom_nodes_dir = os.path.dirname(abs_dir)
    os.makedirs(custom_nodes_dir, exist_ok=True)
    env = _build_comfy_subprocess_env(proxy_url)

    logs = []
    if os.path.isdir(abs_dir):
        if emit:
            await emit({"type": "ai_step_progress", "tool": "install_comfy_node", "label": f"正在更新插件 {raw_folder} (git pull)..."})
        rc, out = await _run_subproc_capture(["git", "pull"], cwd=abs_dir, env=env, timeout_sec=300, shell=False)
        logs.append(f"[git pull] rc={rc}\n{out[-3000:]}")
        if rc != 0:
            return {"ok": False, "folder": rel_dir, "error": f"git pull 失败 (退出码 {rc})", "log": "\n".join(logs)}
    else:
        if emit:
            await emit({"type": "ai_step_progress", "tool": "install_comfy_node", "label": f"正在克隆插件 {raw_folder} (git clone)..."})
        cmd = ["git", "clone", "--depth", "1"]
        if branch:
            cmd.extend(["-b", branch])
        cmd.extend([repo_url, abs_dir])
        rc, out = await _run_subproc_capture(cmd, cwd=custom_nodes_dir, env=env, timeout_sec=600, shell=False)
        logs.append(f"[git clone] rc={rc}\n{out[-3000:]}")
        if rc != 0:
            return {"ok": False, "folder": rel_dir, "error": f"git clone 失败 (退出码 {rc})", "log": "\n".join(logs)}

    req_file = os.path.join(abs_dir, "requirements.txt")
    pip_installed = False
    if install_req and os.path.isfile(req_file):
        if emit:
            await emit({"type": "ai_step_progress", "tool": "install_comfy_node", "label": f"正在安装 {raw_folder} 的 Python 依赖..."})
        rc_pip, out_pip = await _run_subproc_capture(
            [sys.executable, "-m", "pip", "install", "-r", req_file],
            cwd=abs_dir,
            env=env,
            timeout_sec=900,
            shell=False,
        )
        logs.append(f"[pip install] rc={rc_pip}\n{out_pip[-4000:]}")
        if rc_pip != 0:
            return {
                "ok": False,
                "folder": rel_dir,
                "error": f"插件已克隆到 {rel_dir}，但 pip 安装依赖失败 (退出码 {rc_pip})",
                "log": "\n".join(logs),
            }
        pip_installed = True

    return {
        "ok": True,
        "folder": rel_dir,
        "pip_installed": pip_installed,
        "log": "\n".join(logs)[-6000:],
        "message": f"插件 {raw_folder} 已就绪（{rel_dir}）" + ("，已完成 requirements.txt 安装" if pip_installed else "") + "。请重启 ComfyUI 使新节点生效。",
    }


def _preview_run_comfy_command(args, proxy_url=""):
    cmd = str(args.get("cmd") or "").strip()
    if not cmd:
        return {"ok": False, "error": "cmd 不能为空"}
    cwd_raw = str(args.get("cwd") or ".").strip()
    try:
        cwd_abs, cwd_rel = _resolve_comfy_path(cwd_raw)
    except Exception as e:
        return {"ok": False, "error": str(e)}
    timeout_sec = max(10, min(1800, int(args.get("timeout_sec") or 300)))
    reason = str(args.get("reason") or "").strip()
    summary = str(args.get("summary") or "在 ComfyUI 目录执行终端命令").strip()
    return {
        "ok": True,
        "summary": summary,
        "operations": [
            {
                "index": 1,
                "action": "command",
                "actionLabel": "终端命令",
                "source": cmd,
                "target": cwd_rel or ".",
                "size": f"目录: {cwd_rel or '.'} · 超时 {timeout_sec}s",
                "overwrite": False,
                "reason": reason or "在 ComfyUI 安装目录内执行，已自动注入 ComfyUI Python 与代理环境变量",
                "warning": "" if os.path.isdir(cwd_abs) else "指定工作目录尚不存在",
            }
        ],
    }


async def _execute_run_comfy_command(args, proxy_url="", emit=None):
    cmd = str(args.get("cmd") or "").strip()
    cwd_raw = str(args.get("cwd") or ".").strip()
    cwd_abs, cwd_rel = _resolve_comfy_path(cwd_raw)
    if not os.path.isdir(cwd_abs):
        return {"ok": False, "error": f"工作目录不存在: {cwd_rel}"}
    timeout_sec = max(10, min(1800, int(args.get("timeout_sec") or 300)))
    env = _build_comfy_subprocess_env(proxy_url)
    if emit:
        await emit({"type": "ai_step_progress", "tool": "run_comfy_command", "label": f"正在执行命令: {cmd[:48]}..."})
    rc, out = await _run_subproc_capture(cmd, cwd=cwd_abs, env=env, timeout_sec=timeout_sec, shell=True)
    return {
        "ok": rc == 0,
        "returncode": rc,
        "cwd": cwd_rel or ".",
        "output": out[-8000:],
        "error": None if rc == 0 else f"命令退出码 {rc}",
        "message": f"命令执行完成（退出码 {rc}）",
    }


_ONLINE_REGISTRY_CACHE = {}
_MODEL_EXTS = (".safetensors", ".ckpt", ".pt", ".pth", ".bin", ".gguf", ".onnx", ".sft")
_SCHEME_HTTPS = "https" + "://"


def _https_url(host, path=""):
    return _SCHEME_HTTPS + host + path


async def _fetch_json_cached(cache_key, local_rel_paths, remote_urls, proxy_url="", ttl_sec=1800):
    now = time.time()
    cached = _ONLINE_REGISTRY_CACHE.get(cache_key)
    if cached and (now - cached["ts"]) < ttl_sec:
        return cached["data"]

    root = _get_comfy_root()
    for rel in local_rel_paths or []:
        full = os.path.join(root, rel)
        if os.path.isfile(full):
            try:
                with open(full, "r", encoding="utf-8", errors="replace") as f:
                    data = json.load(f)
                _ONLINE_REGISTRY_CACHE[cache_key] = {"ts": now, "data": data}
                return data
            except Exception:
                pass

    timeout = aiohttp.ClientTimeout(total=15)
    headers = {"User-Agent": "ComfyUI-AIChat/1.0"}
    async with aiohttp.ClientSession(timeout=timeout, trust_env=True) as session:
        for url in remote_urls or []:
            try:
                async with session.get(url, headers=headers, proxy=proxy_url or None) as resp:
                    if resp.status == 200:
                        text = await resp.text()
                        data = json.loads(text)
                        _ONLINE_REGISTRY_CACHE[cache_key] = {"ts": now, "data": data}
                        return data
            except Exception:
                continue
    return None


def _score_query_match(query_low, tokens, *fields):
    hay = " ".join(str(f or "") for f in fields).lower()
    if not hay:
        return 0
    score = 0
    if query_low in hay:
        score += 10
    for tk in tokens:
        if tk in hay:
            score += 3
    return score


async def _search_hf_endpoint(session, endpoint, query, tokens, proxy_url="", headers=None, source_label="HuggingFace"):
    out = []
    ep = str(endpoint or _https_url("huggingface.co")).strip().rstrip("/")
    q_clean = re.sub(r"\.(safetensors|ckpt|gguf|onnx|pt|pth|bin)$", "", query, flags=re.I).strip() or query
    api_url = f"{ep}/api/models?search={urllib.parse.quote(q_clean)}&limit=8&full=true"
    try:
        async with session.get(api_url, headers=headers, proxy=proxy_url or None) as resp:
            if resp.status != 200:
                return out
            data = await resp.json()
            if not isinstance(data, list):
                return out
            q_low = query.lower()
            for repo in data[:8]:
                repo_id = repo.get("id") or repo.get("modelId") or ""
                if not repo_id:
                    continue
                siblings = repo.get("siblings") or []
                matched_files = []
                for sib in siblings:
                    rfn = str(sib.get("rfilename") or "")
                    if not rfn.lower().endswith(_MODEL_EXTS):
                        continue
                    sc = _score_query_match(q_low, tokens, rfn, repo_id)
                    if sc > 0:
                        matched_files.append((sc, rfn))
                matched_files.sort(key=lambda x: -x[0])
                for sc, rfn in matched_files[:3]:
                    out.append({
                        "source": source_label,
                        "name": f"{repo_id} / {os.path.basename(rfn)}",
                        "filename": os.path.basename(rfn),
                        "url": f"{ep}/{repo_id}/resolve/main/{urllib.parse.quote(rfn, safe='/')}",
                        "save_path": "",
                        "score": sc + 2,
                    })
                if not matched_files and _score_query_match(q_low, tokens, repo_id) > 0:
                    out.append({
                        "source": source_label,
                        "name": repo_id,
                        "filename": "",
                        "url": f"{ep}/{repo_id}/tree/main",
                        "save_path": "",
                        "score": 2,
                        "note": "仓库页面（未直接匹配单文件名，可进入查看文件）",
                    })
    except Exception:
        pass
    return out


async def _execute_search_online_models(args, cfg):
    query = str(args.get("query") or "").strip()
    if not query:
        return {"ok": False, "error": "请提供要搜索的模型文件名或关键词 query"}
    model_type = str(args.get("model_type") or "").strip().lower()
    limit = max(3, min(30, int(args.get("limit") or 12)))
    proxy_url = str((cfg or {}).get("proxyUrl") or "").strip()
    ms = (cfg or {}).get("modelSources") or {}
    hf_ep = str(ms.get("hfEndpoint") or _https_url("huggingface.co")).strip().rstrip("/")
    if not (hf_ep.startswith("http://") or hf_ep.startswith("https://")):
        hf_ep = _https_url("huggingface.co")
    hf_token = str(ms.get("hfToken") or "").strip()
    civ_key = str(ms.get("civitaiApiKey") or "").strip()
    custom_mirrors = [str(u).strip() for u in (ms.get("customMirrors") or []) if str(u).strip()]

    q_low = query.lower()
    tokens = [t for t in re.split(r"[\s/\\._-]+", q_low) if len(t) >= 2]
    results = []
    sources_checked = []

    async def _search_comfy_manager():
        sources_checked.append("ComfyUI-Manager")
        data = await _fetch_json_cached(
            "comfy_manager_models",
            ["custom_nodes/ComfyUI-Manager/model-list.json"],
            [_https_url("raw.githubusercontent.com", "/ltdrdata/ComfyUI-Manager/main/model-list.json")],
            proxy_url=proxy_url,
        )
        items = (data or {}).get("models") if isinstance(data, dict) else []
        hits = []
        for m in items or []:
            if not isinstance(m, dict) or not m.get("url"):
                continue
            sc = _score_query_match(q_low, tokens, m.get("filename"), m.get("name"), m.get("description"), m.get("type"))
            if model_type and model_type in str(m.get("type") or "").lower():
                sc += 2
            if sc > 0:
                hits.append({
                    "source": "ComfyUI-Manager",
                    "name": m.get("name") or m.get("filename") or "",
                    "filename": m.get("filename") or "",
                    "url": _rewrite_download_url(str(m.get("url")), ms),
                    "save_path": m.get("save_path") or m.get("type") or "",
                    "size": m.get("size") or "",
                    "score": sc + 6,
                })
        hits.sort(key=lambda x: -x["score"])
        return hits[:8]

    async def _search_hf():
        sources_checked.append(f"HuggingFace ({hf_ep})")
        headers = {"User-Agent": "ComfyUI-AIChat/1.0"}
        if hf_token:
            headers["Authorization"] = f"Bearer {hf_token}"
        timeout = aiohttp.ClientTimeout(total=15)
        async with aiohttp.ClientSession(timeout=timeout, trust_env=True) as session:
            return await _search_hf_endpoint(session, hf_ep, query, tokens, proxy_url=proxy_url, headers=headers, source_label="HuggingFace")

    async def _search_modelscope():
        sources_checked.append("ModelScope")
        out = []
        q_clean = re.sub(r"\.(safetensors|ckpt|gguf|onnx|pt|pth|bin)$", "", query, flags=re.I).strip() or query
        timeout = aiohttp.ClientTimeout(total=12)
        headers = {"User-Agent": "ComfyUI-AIChat/1.0", "Content-Type": "application/json"}
        try:
            async with aiohttp.ClientSession(timeout=timeout, trust_env=True) as session:
                url = _https_url("modelscope.cn", "/api/v1/dolphin/models")
                payload = {"PageSize": 6, "PageNumber": 1, "Name": q_clean, "SortBy": "Default"}
                async with session.put(url, json=payload, headers=headers) as resp:
                    if resp.status == 200:
                        data = await resp.json()
                        models = (((data or {}).get("Data") or {}).get("Model") or {}).get("Models") or []
                        for m in models[:6]:
                            path_id = f"{m.get('Path') or ''}/{m.get('Name') or ''}".strip("/")
                            if not path_id:
                                continue
                            sc = _score_query_match(q_low, tokens, path_id, m.get("ChineseName"), m.get("Description"))
                            out.append({
                                "source": "ModelScope (魔搭)",
                                "name": path_id,
                                "filename": "",
                                "url": _https_url("modelscope.cn", f"/models/{path_id}/files"),
                                "save_path": "",
                                "score": max(2, sc),
                                "note": "国内高速直连；单文件直链格式为 /models/<repo>/resolve/master/<filename>",
                            })
        except Exception:
            pass
        return out

    async def _search_civitai():
        sources_checked.append("Civitai")
        out = []
        q_clean = re.sub(r"\.(safetensors|ckpt|gguf|onnx|pt|pth|bin)$", "", query, flags=re.I).strip() or query
        url = _https_url("civitai.com", f"/api/v1/models?query={urllib.parse.quote(q_clean)}&limit=5")
        headers = {"User-Agent": "ComfyUI-AIChat/1.0"}
        if civ_key:
            headers["Authorization"] = f"Bearer {civ_key}"
        timeout = aiohttp.ClientTimeout(total=12)
        try:
            async with aiohttp.ClientSession(timeout=timeout, trust_env=True) as session:
                async with session.get(url, headers=headers, proxy=proxy_url or None) as resp:
                    if resp.status != 200:
                        return out
                    data = await resp.json()
                    for item in (data or {}).get("items") or []:
                        m_name = item.get("name") or ""
                        m_type = str(item.get("type") or "").lower()
                        versions = item.get("modelVersions") or []
                        if not versions:
                            continue
                        ver = versions[0]
                        files = ver.get("files") or []
                        dl_url = ver.get("downloadUrl") or ""
                        fn = files[0].get("name") if files else ""
                        sz_kb = files[0].get("sizeKB") if files else 0
                        sz_txt = _format_file_size(float(sz_kb) * 1024) if sz_kb else ""
                        sc = _score_query_match(q_low, tokens, m_name, fn, ver.get("name"))
                        if dl_url:
                            out.append({
                                "source": "Civitai",
                                "name": f"{m_name} ({ver.get('name') or ''})".strip(),
                                "filename": fn,
                                "url": dl_url,
                                "save_path": "loras" if "lora" in m_type else ("checkpoints" if "checkpoint" in m_type else m_type),
                                "size": sz_txt,
                                "score": max(3, sc + 1),
                            })
        except Exception:
            pass
        return out

    async def _search_github_models():
        sources_checked.append("GitHub")
        out = []
        q_clean = re.sub(r"\.(safetensors|ckpt|gguf|onnx|pt|pth|bin)$", "", query, flags=re.I).strip() or query
        url = _https_url("api.github.com", f"/search/repositories?q={urllib.parse.quote(q_clean + ' comfyui')}&sort=stars&per_page=4")
        timeout = aiohttp.ClientTimeout(total=10)
        try:
            async with aiohttp.ClientSession(timeout=timeout, trust_env=True) as session:
                async with session.get(url, headers={"User-Agent": "ComfyUI-AIChat/1.0"}, proxy=proxy_url or None) as resp:
                    if resp.status == 200:
                        data = await resp.json()
                        for r in (data or {}).get("items") or []:
                            full_name = r.get("full_name") or ""
                            html_url = r.get("html_url") or ""
                            if html_url:
                                out.append({
                                    "source": "GitHub",
                                    "name": full_name,
                                    "filename": "",
                                    "url": html_url,
                                    "save_path": "",
                                    "score": 1,
                                    "note": (r.get("description") or "")[:120],
                                })
        except Exception:
            pass
        return out

    async def _search_custom_sites():
        out = []
        if not custom_mirrors:
            return out
        timeout = aiohttp.ClientTimeout(total=12)
        headers = {"User-Agent": "ComfyUI-AIChat/1.0"}
        async with aiohttp.ClientSession(timeout=timeout, trust_env=True) as session:
            for site in custom_mirrors[:6]:
                sources_checked.append(f"自定义源 ({site})")
                if site.lower().endswith(".json"):
                    try:
                        async with session.get(site, headers=headers, proxy=proxy_url or None) as resp:
                            if resp.status == 200:
                                data = json.loads(await resp.text())
                                arr = data.get("models") if isinstance(data, dict) else (data if isinstance(data, list) else [])
                                for m in arr or []:
                                    if not isinstance(m, dict) or not m.get("url"):
                                        continue
                                    sc = _score_query_match(q_low, tokens, m.get("filename"), m.get("name"), m.get("description"))
                                    if sc > 0:
                                        out.append({
                                            "source": f"自定义清单 ({site})",
                                            "name": m.get("name") or m.get("filename") or "",
                                            "filename": m.get("filename") or "",
                                            "url": str(m.get("url")),
                                            "save_path": m.get("save_path") or "",
                                            "size": m.get("size") or "",
                                            "score": sc + 7,
                                        })
                    except Exception:
                        pass
                elif site.startswith("http://") or site.startswith("https://"):
                    hf_hits = await _search_hf_endpoint(session, site, query, tokens, proxy_url=proxy_url, headers=headers, source_label=f"自定义站点 ({site})")
                    if hf_hits:
                        out.extend(hf_hits)
                    else:
                        out.append({
                            "source": f"自定义站点 ({site})",
                            "name": f"在 {site} 搜索 {query}",
                            "filename": "",
                            "url": site,
                            "save_path": "",
                            "score": 1,
                            "note": "已配置的自定义模型站点（非标准 JSON/HF API，可直接使用该站直链）",
                        })
        return out

    batches = await asyncio.gather(
        _search_comfy_manager(),
        _search_hf(),
        _search_modelscope(),
        _search_civitai(),
        _search_github_models(),
        _search_custom_sites(),
        return_exceptions=True,
    )
    seen_urls = set()
    for batch in batches:
        if isinstance(batch, list):
            for item in batch:
                u = item.get("url") or ""
                if not u or u in seen_urls:
                    continue
                seen_urls.add(u)
                results.append(item)

    results.sort(key=lambda x: -int(x.get("score") or 0))
    return {
        "ok": True,
        "query": query,
        "sources_checked": sources_checked,
        "hf_endpoint": hf_ep,
        "count": len(results[:limit]),
        "results": results[:limit],
    }


async def _execute_search_online_nodes(args, cfg):
    query = str(args.get("query") or "").strip()
    if not query:
        return {"ok": False, "error": "请提供缺失的节点类名或插件关键词 query"}
    limit = max(3, min(20, int(args.get("limit") or 8)))
    proxy_url = str((cfg or {}).get("proxyUrl") or "").strip()
    q_low = query.lower()
    tokens = [t for t in re.split(r"[\s/\\._-]+", q_low) if len(t) >= 2]
    hits = []
    seen = set()

    node_map = await _fetch_json_cached(
        "comfy_manager_node_map",
        ["custom_nodes/ComfyUI-Manager/extension-node-map.json"],
        [_https_url("raw.githubusercontent.com", "/ltdrdata/ComfyUI-Manager/main/extension-node-map.json")],
        proxy_url=proxy_url,
    )
    if isinstance(node_map, dict):
        for repo_url, val in node_map.items():
            if not isinstance(val, list) or not val:
                continue
            node_list = val[0] if isinstance(val[0], list) else []
            meta = val[1] if len(val) > 1 and isinstance(val[1], dict) else {}
            exact = any(str(n).lower() == q_low for n in node_list)
            partial_nodes = [str(n) for n in node_list if q_low in str(n).lower()]
            sc = 0
            if exact:
                sc += 30
            elif partial_nodes:
                sc += 12
            sc += _score_query_match(q_low, tokens, repo_url, meta.get("title_aux"))
            if sc > 0 and repo_url not in seen:
                seen.add(repo_url)
                hits.append({
                    "source": "ComfyUI-Manager 节点映射表",
                    "title": meta.get("title_aux") or repo_url.rstrip("/").split("/")[-1],
                    "repo_url": repo_url,
                    "matched_nodes": partial_nodes[:6] if partial_nodes else node_list[:4],
                    "score": sc,
                })

    if len(hits) < limit:
        custom_list = await _fetch_json_cached(
            "comfy_manager_custom_nodes",
            ["custom_nodes/ComfyUI-Manager/custom-node-list.json"],
            [_https_url("raw.githubusercontent.com", "/ltdrdata/ComfyUI-Manager/main/custom-node-list.json")],
            proxy_url=proxy_url,
        )
        for item in (custom_list or {}).get("custom_nodes") or []:
            if not isinstance(item, dict):
                continue
            ref = item.get("reference") or ((item.get("files") or [""])[0])
            if not ref or ref in seen:
                continue
            sc = _score_query_match(q_low, tokens, item.get("title"), item.get("description"), ref)
            if sc > 0:
                seen.add(ref)
                hits.append({
                    "source": "ComfyUI-Manager 插件列表",
                    "title": item.get("title") or ref.rstrip("/").split("/")[-1],
                    "repo_url": ref,
                    "description": (item.get("description") or "")[:160],
                    "score": sc + 2,
                })

    if len(hits) < 3:
        timeout = aiohttp.ClientTimeout(total=10)
        url = _https_url("api.github.com", f"/search/repositories?q={urllib.parse.quote(query + ' comfyui')}&sort=stars&per_page=5")
        try:
            async with aiohttp.ClientSession(timeout=timeout, trust_env=True) as session:
                async with session.get(url, headers={"User-Agent": "ComfyUI-AIChat/1.0"}, proxy=proxy_url or None) as resp:
                    if resp.status == 200:
                        data = await resp.json()
                        for r in (data or {}).get("items") or []:
                            repo_url = r.get("html_url") or ""
                            if repo_url and repo_url not in seen:
                                seen.add(repo_url)
                                hits.append({
                                    "source": "GitHub",
                                    "title": r.get("full_name") or "",
                                    "repo_url": repo_url,
                                    "description": (r.get("description") or "")[:160],
                                    "stars": r.get("stargazers_count", 0),
                                    "score": 3,
                                })
        except Exception:
            pass

    hits.sort(key=lambda x: -int(x.get("score") or 0))
    return {
        "ok": True,
        "query": query,
        "count": len(hits[:limit]),
        "results": hits[:limit],
    }


def _extract_acp_text(obj):
    if not obj:
        return ""
    if isinstance(obj, str):
        return obj
    if isinstance(obj, list):
        return "".join(_extract_acp_text(i) for i in obj)
    if isinstance(obj, dict):
        if isinstance(obj.get("text"), str):
            return obj["text"]
        if "content" in obj:
            return _extract_acp_text(obj["content"])
        if isinstance(obj.get("delta"), str):
            return obj["delta"]
    return ""


class AgyAcpSession:
    """Official `agy acp` JSON-RPC 2.0 over stdio session."""

    def __init__(self, sub_cfg, config_key, effort="medium", proxy_url="", on_exit=None, on_catalog=None):
        self.sub_cfg = sub_cfg
        self.config_key = config_key
        self.effort = effort or "medium"
        self.proxy_url = proxy_url
        self.on_exit = on_exit
        self.on_catalog = on_catalog
        self.cmd = (sub_cfg.get("command") or "agy").strip()
        self.model = (sub_cfg.get("model") or "").strip()
        self.synced_message_count = 0
        self.alive = False
        self.proc = None
        self.reader_task = None
        self.stderr_task = None
        self.idle_task = None
        self.stderr_buf = ""
        self._next_id = 1
        self._rpc_waiters = {}
        self.acp_session_id = None
        self.config_options = []
        self.supports_image = True
        self.active_turn = None
        self._lock = asyncio.Lock()

    async def start(self):
        extra = [x for x in (self.sub_cfg.get("extraArgs") or "").strip().split() if x]
        args = ["acp"] + extra
        self.proc = await spawn_cli_subprocess(self.cmd, args, cwd=tempfile.gettempdir(), proxy_url=self.proxy_url)
        self.alive = True
        self.reader_task = asyncio.create_task(self._read_stdout_loop())
        self.stderr_task = asyncio.create_task(self._read_stderr_loop())

        init_res = await self._rpc_call(
            "initialize",
            {
                "protocolVersion": 1,
                "clientCapabilities": {},
                "clientInfo": {"name": "comfyui-ai-chat", "version": "1.0.0"},
            },
            timeout=20.0,
        )
        if isinstance(init_res, dict):
            caps = init_res.get("agentCapabilities") if isinstance(init_res.get("agentCapabilities"), dict) else {}
            pcaps = caps.get("promptCapabilities") if isinstance(caps.get("promptCapabilities"), dict) else {}
            if pcaps.get("image") is False:
                self.supports_image = False

        try:
            sess_res = await self._rpc_call(
                "session/new",
                {"cwd": tempfile.gettempdir(), "mcpServers": []},
                timeout=20.0,
            )
        except RuntimeError as e:
            if "-32000" in str(e) and isinstance(init_res, dict) and init_res.get("authMethods"):
                first_auth = init_res["authMethods"][0]
                method_id = first_auth.get("id") if isinstance(first_auth, dict) else str(first_auth)
                await self._rpc_call("authenticate", {"methodId": method_id}, timeout=20.0)
                sess_res = await self._rpc_call(
                    "session/new",
                    {"cwd": tempfile.gettempdir(), "mcpServers": []},
                    timeout=20.0,
                )
            else:
                raise

        if not isinstance(sess_res, dict) or not sess_res.get("sessionId"):
            raise RuntimeError("AGY ACP 未返回有效的 sessionId")

        self.acp_session_id = str(sess_res["sessionId"])
        self.config_options = sess_res.get("configOptions") or []
        if callable(self.on_catalog) and self.config_options:
            self.on_catalog(self.config_options)

        await self._apply_config_options()
        self._touch_idle()

    async def _apply_config_options(self):
        if not self.acp_session_id or not self.config_options:
            return
        for opt in self.config_options:
            if not isinstance(opt, dict):
                continue
            cid = str(opt.get("id") or "")
            cat = str(opt.get("category") or cid).lower()
            if self.model and ("model" in cat):
                try:
                    await self._rpc_call(
                        "session/set_config_option",
                        {"sessionId": self.acp_session_id, "configId": cid, "value": self.model},
                        timeout=8.0,
                    )
                except Exception:
                    pass
            elif self.effort and any(k in cat for k in ("thought", "think", "effort", "reason")):
                target = self.effort.lower()
                opts = opt.get("options") or []
                matched_val = None
                for item in opts:
                    val = str(item.get("value") if isinstance(item, dict) else item)
                    if val.lower() == target or target in val.lower():
                        matched_val = val
                        break
                if matched_val:
                    try:
                        await self._rpc_call(
                            "session/set_config_option",
                            {"sessionId": self.acp_session_id, "configId": cid, "value": matched_val},
                            timeout=8.0,
                        )
                    except Exception:
                        pass

    def _touch_idle(self):
        if self.idle_task and not self.idle_task.done():
            self.idle_task.cancel()

        async def _idle_watchdog():
            try:
                await asyncio.sleep(600)
                if not self.active_turn:
                    await self.close()
            except asyncio.CancelledError:
                pass

        self.idle_task = asyncio.create_task(_idle_watchdog())

    async def _write_json(self, obj):
        if not self.proc or not self.proc.stdin or self.proc.stdin.is_closing():
            raise RuntimeError("AGY ACP 进程标准输入已关闭")
        line = json.dumps(obj, ensure_ascii=False) + "\n"
        self.proc.stdin.write(line.encode("utf-8"))
        await self.proc.stdin.drain()

    async def _rpc_call(self, method, params, timeout=30.0):
        req_id = self._next_id
        self._next_id += 1
        loop = asyncio.get_running_loop()
        fut = loop.create_future()
        self._rpc_waiters[req_id] = fut
        await self._write_json({"jsonrpc": "2.0", "id": req_id, "method": method, "params": params})
        try:
            return await asyncio.wait_for(fut, timeout=timeout)
        except asyncio.TimeoutError:
            raise RuntimeError(f"AGY ACP 请求超时 ({method})")
        finally:
            self._rpc_waiters.pop(req_id, None)

    async def _read_stderr_loop(self):
        try:
            while self.proc and self.proc.stderr:
                chunk = await self.proc.stderr.read(2048)
                if not chunk:
                    break
                self.stderr_buf += chunk.decode("utf-8", errors="replace")
                if len(self.stderr_buf) > 4000:
                    self.stderr_buf = self.stderr_buf[-2000:]
        except Exception:
            pass

    async def _read_stdout_loop(self):
        try:
            while self.proc and self.proc.stdout:
                raw_line = await self.proc.stdout.readline()
                if not raw_line:
                    break
                line = raw_line.decode("utf-8", errors="replace").strip()
                if not line.startswith("{"):
                    continue
                try:
                    msg = json.loads(line)
                except Exception:
                    continue
                await self._handle_rpc_message(msg)
        except Exception:
            pass
        finally:
            self.alive = False
            detail = self.stderr_buf.strip()[-260:]
            err = RuntimeError(f"AGY ACP 进程已退出{': ' + detail if detail else ''}")
            for fut in list(self._rpc_waiters.values()):
                if not fut.done():
                    fut.set_exception(err)
            self._rpc_waiters.clear()
            if callable(self.on_exit):
                self.on_exit()

    async def _handle_rpc_message(self, msg):
        if "id" in msg and ("result" in msg or "error" in msg) and "method" not in msg:
            fut = self._rpc_waiters.pop(msg["id"], None)
            if fut and not fut.done():
                if msg.get("error"):
                    err_obj = msg["error"]
                    code = err_obj.get("code", "") if isinstance(err_obj, dict) else ""
                    em = err_obj.get("message", str(err_obj)) if isinstance(err_obj, dict) else str(err_obj)
                    fut.set_exception(RuntimeError(f"AGY ACP 错误 ({code}): {em}"))
                else:
                    fut.set_result(msg.get("result"))
            return

        method = msg.get("method")
        params = msg.get("params") if isinstance(msg.get("params"), dict) else {}

        if "id" in msg and method:
            if method == "session/request_permission":
                options = params.get("options") or []
                reject_id = None
                for o in options:
                    if isinstance(o, dict) and str(o.get("kind") or "").startswith("reject"):
                        reject_id = o.get("optionId")
                        break
                outcome = {"outcome": "selected", "optionId": reject_id} if reject_id else {"outcome": "cancelled"}
                try:
                    await self._write_json({"jsonrpc": "2.0", "id": msg["id"], "result": {"outcome": outcome}})
                except Exception:
                    pass
            else:
                try:
                    await self._write_json(
                        {"jsonrpc": "2.0", "id": msg["id"], "error": {"code": -32601, "message": "Method not supported"}}
                    )
                except Exception:
                    pass
            return

        if method == "session/update" and self.active_turn:
            await self._handle_session_update(params)

    async def _handle_session_update(self, params):
        turn = self.active_turn
        if not turn:
            return
        update = params.get("update") if isinstance(params.get("update"), dict) else params
        kind = str(update.get("sessionUpdate") or update.get("type") or "").lower()
        emit = turn["emit"]
        step = turn["step"]
        metrics = turn["metrics"]

        if kind in ("agent_thought_chunk", "thought_chunk", "reasoning_chunk"):
            chunk = _extract_acp_text(update.get("content") or update.get("delta") or update.get("text"))
            if chunk:
                turn["thought_parts"].append(chunk)
                metrics.mark_token(len(chunk))
                await emit({"type": "ai_thought_delta", "step": step, "delta": chunk})
                await self._maybe_emit_live_speed(turn)
        elif kind in ("agent_message_chunk", "message_chunk", "text_chunk"):
            chunk = _extract_acp_text(update.get("content") or update.get("delta") or update.get("text"))
            if chunk:
                turn["text_parts"].append(chunk)
                metrics.mark_token(len(chunk))
                if "<tool_call" not in "".join(turn["text_parts"]).lower():
                    await emit({"type": "ai_text_delta", "step": step, "delta": chunk})
                await self._maybe_emit_live_speed(turn)
        elif kind in ("tool_call", "tool_call_update"):
            title = update.get("title") or update.get("name") or update.get("toolName") or ""
            if title:
                await emit({"type": "ai_thought_delta", "step": step, "delta": f"\n[内部工具] {title}\n"})
        elif kind == "usage_update" or isinstance(update.get("usage"), dict):
            metrics.add_usage(update.get("usage") or update)

    async def _maybe_emit_live_speed(self, turn):
        now = time.time()
        if now - turn["last_speed_emit"] >= 0.45:
            speed = turn["metrics"].current_live_speed()
            if speed:
                turn["last_speed_emit"] = now
                await turn["emit"]({"type": "ai_live_speed", "tokPerSec": speed})

    async def cancel_active(self):
        if self.alive and self.acp_session_id:
            try:
                await self._write_json(
                    {"jsonrpc": "2.0", "method": "session/cancel", "params": {"sessionId": self.acp_session_id}}
                )
            except Exception:
                pass

    async def send_turn(self, content, emit, metrics, step=1, timeout=150.0, attachments=None):
        async with self._lock:
            if not self.alive or not self.acp_session_id:
                raise RuntimeError("AGY ACP 会话未就绪")
            if self.idle_task and not self.idle_task.done():
                self.idle_task.cancel()

            prompt_blocks = (
                _build_acp_prompt_blocks(content, attachments)
                if (self.supports_image and attachments)
                else [{"type": "text", "text": str(content or "")}]
            )
            has_img_blocks = len(prompt_blocks) > 1

            self.active_turn = {
                "emit": emit,
                "metrics": metrics,
                "step": step,
                "thought_parts": [],
                "text_parts": [],
                "last_speed_emit": 0.0,
            }
            metrics.start_decode()
            try:
                try:
                    res = await self._rpc_call(
                        "session/prompt",
                        {
                            "sessionId": self.acp_session_id,
                            "prompt": prompt_blocks,
                        },
                        timeout=timeout,
                    )
                except RuntimeError as rpc_err:
                    err_low = str(rpc_err).lower()
                    if has_img_blocks and ("-32602" in err_low or "image" in err_low or "invalid param" in err_low or "unsupported" in err_low):
                        self.supports_image = False
                        self.active_turn["thought_parts"].clear()
                        self.active_turn["text_parts"].clear()
                        res = await self._rpc_call(
                            "session/prompt",
                            {
                                "sessionId": self.acp_session_id,
                                "prompt": [{"type": "text", "text": str(content or "")}],
                            },
                            timeout=timeout,
                        )
                    else:
                        raise
                if isinstance(res, dict) and isinstance(res.get("usage"), dict):
                    metrics.add_usage(res["usage"])
                text = "".join(self.active_turn["text_parts"]).strip()
                thought = "".join(self.active_turn["thought_parts"]).strip()
                return thought, text
            finally:
                metrics.end_decode()
                self.active_turn = None
                self._touch_idle()

    async def close(self):
        self.alive = False
        if self.idle_task and not self.idle_task.done():
            self.idle_task.cancel()
        proc = self.proc
        self.proc = None
        if proc:
            try:
                if proc.stdin and not proc.stdin.is_closing():
                    proc.stdin.close()
            except Exception:
                pass
            try:
                await asyncio.wait_for(proc.wait(), timeout=1.2)
            except Exception:
                kill_process_tree(proc)


class AgyStreamSession:
    """Fallback persistent `agy --input-format stream-json --output-format stream-json` process."""

    def __init__(self, sub_cfg, config_key, effort="medium", proxy_url="", on_exit=None):
        self.sub_cfg = sub_cfg
        self.config_key = config_key
        self.effort = effort or "medium"
        self.proxy_url = proxy_url
        self.on_exit = on_exit
        self.cmd = (sub_cfg.get("command") or "agy").strip()
        self.model = (sub_cfg.get("model") or "").strip()
        self.synced_message_count = 0
        self.alive = False
        self.proc = None
        self.reader_task = None
        self.stderr_task = None
        self.idle_task = None
        self.stderr_buf = ""
        self.pending = None
        self._lock = asyncio.Lock()

    async def start(self):
        extra = [x for x in (self.sub_cfg.get("extraArgs") or "").strip().split() if x]
        has_flag = lambda names: any(a in names for a in extra)
        args = ["--input-format", "stream-json", "--output-format", "stream-json"]
        if not has_flag(["--disable-slash-commands"]):
            args.append("--disable-slash-commands")
        if not has_flag(["--print-timeout"]):
            args.extend(["--print-timeout", "110s"])
        if self.model and not has_flag(["--model", "-m"]):
            args.extend(["--model", self.model])
        if self.effort and not has_flag(["--effort"]):
            args.extend(["--effort", self.effort])
        args.extend(extra)

        self.proc = await spawn_cli_subprocess(self.cmd, args, cwd=tempfile.gettempdir(), proxy_url=self.proxy_url)
        self.alive = True
        self.reader_task = asyncio.create_task(self._read_stdout_loop())
        self.stderr_task = asyncio.create_task(self._read_stderr_loop())
        self._touch_idle()

    def _touch_idle(self):
        if self.idle_task and not self.idle_task.done():
            self.idle_task.cancel()

        async def _idle_watchdog():
            try:
                await asyncio.sleep(600)
                if not self.pending:
                    await self.close()
            except asyncio.CancelledError:
                pass

        self.idle_task = asyncio.create_task(_idle_watchdog())

    async def _read_stderr_loop(self):
        try:
            while self.proc and self.proc.stderr:
                chunk = await self.proc.stderr.read(2048)
                if not chunk:
                    break
                self.stderr_buf += chunk.decode("utf-8", errors="replace")
                if len(self.stderr_buf) > 4000:
                    self.stderr_buf = self.stderr_buf[-2000:]
        except Exception:
            pass

    @staticmethod
    def _extract_text(val):
        if not val:
            return ""
        if isinstance(val, str):
            return val
        if isinstance(val, list):
            return "".join(AgyStreamSession._extract_text(i) for i in val)
        if isinstance(val, dict):
            for key in ("response", "text", "content"):
                v = val.get(key)
                if isinstance(v, str) and v.strip():
                    return v
                if isinstance(v, list):
                    joined = AgyStreamSession._extract_text(v)
                    if joined:
                        return joined
        return ""

    async def _read_stdout_loop(self):
        try:
            while self.proc and self.proc.stdout:
                raw_line = await self.proc.stdout.readline()
                if not raw_line:
                    break
                line = raw_line.decode("utf-8", errors="replace").strip()
                if not line.startswith("{"):
                    continue
                try:
                    ev = json.loads(line)
                except Exception:
                    continue
                await self._handle_event(ev)
        except Exception:
            pass
        finally:
            self.alive = False
            if self.pending and not self.pending["future"].done():
                detail = self.stderr_buf.strip()[-300:]
                code = self.proc.returncode if self.proc else None
                self.pending["future"].set_exception(
                    RuntimeError(f"AGY 常驻进程已退出 (退出码 {code}){': ' + detail if detail else ''}")
                )
            if callable(self.on_exit):
                self.on_exit()

    async def _handle_event(self, ev):
        turn = self.pending
        if not turn or turn["future"].done():
            return

        ev_type = str(ev.get("event") or ev.get("type") or "").lower()
        emit = turn["emit"]
        step = turn["step"]
        metrics = turn["metrics"]

        if ev_type == "step_update":
            turn["step_count"] += 1
            su = ev.get("step_update") if isinstance(ev.get("step_update"), dict) else ev
            think_raw = su.get("thinking") or su.get("reasoning") or ev.get("thinking") or ev.get("reasoning")
            if isinstance(think_raw, str) and think_raw.strip():
                turn["thinking_parts"].append(think_raw.strip())
                metrics.mark_token(len(think_raw))
                await emit({"type": "ai_thought_delta", "step": step, "delta": think_raw.strip() + "\n"})

            td = su.get("text_delta")
            if isinstance(td, str) and td:
                turn["delta_parts"].append(td)
                metrics.mark_token(len(td))
                if "<tool_call" not in "".join(turn["delta_parts"]).lower():
                    await emit({"type": "ai_text_delta", "step": step, "delta": td})

            if su.get("step_type") == "agent_response" and su.get("state") == "DONE" and isinstance(su.get("usage"), dict):
                metrics.add_usage(su["usage"])
            return

        if ev_type == "result":
            res_obj = ev.get("result") if isinstance(ev.get("result"), dict) else ev
            status = str(res_obj.get("status") or "").upper()
            finished_reason = str(res_obj.get("finished_reason") or "")
            if isinstance(res_obj.get("usage"), dict):
                metrics.add_usage(res_obj["usage"])

            self.pending = None
            self._touch_idle()

            if status == "ERROR" or res_obj.get("error"):
                raw_err = res_obj.get("error")
                msg = raw_err if isinstance(raw_err, str) else (
                    raw_err.get("message") if isinstance(raw_err, dict) else json.dumps(res_obj, ensure_ascii=False)
                )
                turn["future"].set_exception(RuntimeError(f"AGY CLI 返回错误: {str(msg)[:400]}"))
                return

            body = (
                self._extract_text(res_obj.get("response") or res_obj.get("text") or res_obj.get("content"))
                or "".join(turn["delta_parts"])
            ).strip()

            if not body:
                if finished_reason == "print_timeout":
                    turn["future"].set_exception(RuntimeError(f"AGY CLI 内部超时 (print_timeout，执行了 {turn['step_count']} 步)。请重试。"))
                    return
                turn["future"].set_exception(RuntimeError(f"AGY CLI 未返回文本内容{f' ({finished_reason})' if finished_reason else ''}。"))
                return

            thinking = "\n".join(turn["thinking_parts"]).strip()
            turn["future"].set_result((thinking, body))

    async def cancel_active(self):
        await self.close()

    async def send_turn(self, content, emit, metrics, step=1, timeout=120.0, attachments=None):
        async with self._lock:
            if not self.alive or not self.proc or not self.proc.stdin:
                raise RuntimeError("AGY 常驻进程未就绪")
            if self.idle_task and not self.idle_task.done():
                self.idle_task.cancel()

            loop = asyncio.get_running_loop()
            fut = loop.create_future()
            self.pending = {
                "future": fut,
                "emit": emit,
                "metrics": metrics,
                "step": step,
                "step_count": 0,
                "thinking_parts": [],
                "delta_parts": [],
            }
            metrics.start_decode()

            payload = json.dumps({"event": "user", "message": {"content": str(content or "")}}, ensure_ascii=False) + "\n"
            try:
                self.proc.stdin.write(payload.encode("utf-8"))
                await self.proc.stdin.drain()
            except Exception as e:
                self.pending = None
                metrics.end_decode()
                await self.close()
                raise RuntimeError(f"向 AGY 常驻进程写入失败: {e}")

            try:
                return await asyncio.wait_for(fut, timeout=timeout)
            except asyncio.TimeoutError:
                self.pending = None
                detail = self.stderr_buf.strip()[-240:]
                await self.close()
                raise RuntimeError(f"AGY 常驻进程单轮超时 ({int(timeout)}s){'；输出: ' + detail if detail else ''}")
            finally:
                metrics.end_decode()

    async def close(self):
        self.alive = False
        if self.idle_task and not self.idle_task.done():
            self.idle_task.cancel()
        proc = self.proc
        self.proc = None
        if proc:
            try:
                if proc.stdin and not proc.stdin.is_closing():
                    proc.stdin.close()
            except Exception:
                pass
            try:
                await asyncio.wait_for(proc.wait(), timeout=1.2)
            except Exception:
                kill_process_tree(proc)


class ComfyAiChatEngine:
    def __init__(self, config_store, skills_store=None):
        self.config_store = config_store
        self.skills_store = skills_store
        self.agy_sessions = {}
        self.pending_tool_futures = {}
        self.pending_confirm_by_session = {}
        self.active_tasks = {}
        self.steering_queues = {}
        self.steerable_sessions = set()
        self.cached_catalog = []
        self._models_cache_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "models_cache.json")
        self._load_models_cache()

    def _load_models_cache(self):
        try:
            if os.path.isfile(self._models_cache_path):
                with open(self._models_cache_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                if isinstance(data, list):
                    self.cached_catalog = data
        except Exception:
            pass

    def _save_catalog(self, opts):
        if not isinstance(opts, list) or not opts:
            return
        self.cached_catalog = opts
        try:
            os.makedirs(os.path.dirname(self._models_cache_path), exist_ok=True)
            with open(self._models_cache_path, "w", encoding="utf-8") as f:
                json.dump(opts, f, ensure_ascii=False, indent=2)
        except Exception:
            pass

    def get_cached_catalog(self):
        return self.cached_catalog

    @staticmethod
    def _extract_models_from_catalog(config_options):
        models = []
        current_val = ""
        for opt in config_options or []:
            if not isinstance(opt, dict):
                continue
            cid = str(opt.get("id") or "").lower()
            cat = str(opt.get("category") or cid).lower()
            name = str(opt.get("name") or "").lower()
            if "model" in cat or "model" in cid or "model" in name:
                current_val = str(opt.get("currentValue") or opt.get("value") or "")
                raw_opts = opt.get("options") or []
                for item in raw_opts:
                    if isinstance(item, dict):
                        val = str(item.get("value") or item.get("id") or "").strip()
                        lbl = str(item.get("name") or item.get("label") or val).strip()
                        if val:
                            models.append({"id": val, "label": lbl or val})
                    elif isinstance(item, str) and item.strip():
                        models.append({"id": item.strip(), "label": item.strip()})
                if models:
                    break
        return models, current_val

    async def list_available_models(
        self,
        mode=None,
        engine=None,
        command=None,
        base_url=None,
        api_key=None,
        provider=None,
        proxy_url=None,
        refresh=False,
    ):
        cfg = self.config_store.get()
        ai_mode = mode or cfg.get("aiMode") or "local"
        sub = cfg.get("localSubscription") or {}
        api_cfg = cfg.get("api") or {}
        eff_proxy = proxy_url if proxy_url is not None else (cfg.get("proxyUrl") or "")

        if ai_mode == "local":
            eng = (engine or sub.get("engine") or "agy").strip().lower()
            if eng == "agy":
                if not refresh:
                    for s in self.agy_sessions.values():
                        if isinstance(s, AgyAcpSession) and s.config_options:
                            models, cur = self._extract_models_from_catalog(s.config_options)
                            if models:
                                return {"ok": True, "source": "agy-acp-live", "models": models, "currentModel": cur}
                    models, cur = self._extract_models_from_catalog(self.cached_catalog)
                    if models:
                        return {"ok": True, "source": "agy-acp-cache", "models": models, "currentModel": cur}

                probe_sub = dict(sub)
                if command:
                    probe_sub["command"] = command
                probe = AgyAcpSession(probe_sub, config_key="probe", effort=cfg.get("effort") or "medium", proxy_url=eff_proxy)
                try:
                    await probe.start()
                    if probe.config_options:
                        self._save_catalog(probe.config_options)
                    models, cur = self._extract_models_from_catalog(probe.config_options)
                    return {
                        "ok": True,
                        "source": "agy-acp-live",
                        "models": models,
                        "currentModel": cur,
                        "note": "" if models else "AGY ACP 未返回可选模型列表，请留空使用默认模型",
                    }
                except Exception as e:
                    models, cur = self._extract_models_from_catalog(self.cached_catalog)
                    return {"ok": bool(models), "source": "agy-acp-error", "models": models, "currentModel": cur, "error": str(e)}
                finally:
                    await probe.close()

            if eng == "local-relay":
                relay_base = resolve_relay_base_url(sub)
                relay_key = sub.get("relayApiKey") or ""
                return await self._fetch_http_models(relay_base, relay_key, "openai-compatible")

            presets = {
                "codex": [
                    {"id": "gpt-5.3-codex", "label": "gpt-5.3-codex"},
                    {"id": "gpt-5.2-codex", "label": "gpt-5.2-codex"},
                    {"id": "o3", "label": "o3"},
                    {"id": "o4-mini", "label": "o4-mini"},
                    {"id": "gpt-4.1", "label": "gpt-4.1"},
                ],
                "claude": [
                    {"id": "claude-sonnet-4-6", "label": "Claude Sonnet 4.6"},
                    {"id": "claude-opus-4-6", "label": "Claude Opus 4.6"},
                    {"id": "claude-haiku-4-5", "label": "Claude Haiku 4.5"},
                ],
                "gemini": [
                    {"id": "gemini-2.5-pro", "label": "Gemini 2.5 Pro"},
                    {"id": "gemini-2.5-flash", "label": "Gemini 2.5 Flash"},
                ],
            }
            return {"ok": True, "source": "cli-preset", "models": presets.get(eng, [])}

        prov = provider or api_cfg.get("provider") or "openai-compatible"
        b_url = base_url if base_url is not None else (api_cfg.get("baseUrl") or "")
        a_key = api_key if api_key is not None else (api_cfg.get("apiKey") or "")
        return await self._fetch_http_models(b_url, a_key, prov)

    async def _fetch_http_models(self, base_url, api_key, provider="openai-compatible"):
        timeout = aiohttp.ClientTimeout(total=12)
        if provider == "anthropic":
            clean_base = (base_url or "".join(["https", "://api.anthropic.com"])).rstrip("/")
            url = f"{clean_base}/v1/models"
            headers = {"x-api-key": api_key or "", "anthropic-version": "2023-06-01"}
            try:
                async with aiohttp.ClientSession(timeout=timeout) as session:
                    async with session.get(url, headers=headers) as resp:
                        if resp.status < 400:
                            data = await resp.json()
                            items = data.get("data") or []
                            models = [
                                {"id": str(m["id"]), "label": str(m.get("display_name") or m["id"])}
                                for m in items
                                if isinstance(m, dict) and m.get("id")
                            ]
                            if models:
                                return {"ok": True, "source": "anthropic-live", "models": models}
            except Exception:
                pass
            return {
                "ok": True,
                "source": "anthropic-preset",
                "models": [
                    {"id": "claude-sonnet-4-6", "label": "Claude Sonnet 4.6"},
                    {"id": "claude-opus-4-6", "label": "Claude Opus 4.6"},
                    {"id": "claude-haiku-4-5", "label": "Claude Haiku 4.5"},
                ],
            }

        clean_base = (base_url or "".join(["https", "://api.openai.com/v1"])).rstrip("/")
        url = f"{clean_base}/models"
        headers = {}
        if api_key:
            headers["Authorization"] = f"Bearer {api_key}"
        try:
            async with aiohttp.ClientSession(timeout=timeout) as session:
                async with session.get(url, headers=headers) as resp:
                    if resp.status >= 400:
                        txt = await resp.text()
                        return {"ok": False, "source": "api-error", "models": [], "error": f"拉取失败 ({resp.status}): {txt[:180]}"}
                    data = await resp.json()
                    raw_list = data.get("data") if isinstance(data, dict) else (data if isinstance(data, list) else [])
                    seen = set()
                    models = []
                    for item in raw_list:
                        mid = str(item.get("id") if isinstance(item, dict) else item).strip()
                        if mid and mid not in seen:
                            seen.add(mid)
                            models.append({"id": mid, "label": mid})
                    models.sort(key=lambda x: x["id"].lower())
                    return {"ok": True, "source": "api-live", "models": models}
        except Exception as e:
            return {"ok": False, "source": "api-error", "models": [], "error": f"拉取模型失败: {e}"}

    def resolve_canvas_tool(self, call_id, result):
        fut = self.pending_tool_futures.pop(str(call_id), None)
        if fut and not fut.done():
            fut.set_result(result)
            return True
        return False

    async def reset_session(self, session_id=None):
        if not session_id:
            await self.close_all_sessions()
            return
        key = str(session_id)
        sess = self.agy_sessions.pop(key, None)
        if sess:
            await sess.close()

    async def close_all_sessions(self):
        sessions = list(self.agy_sessions.values())
        self.agy_sessions.clear()
        for s in sessions:
            try:
                await s.close()
            except Exception:
                pass

    def _resolve_session_confirms(self, session_id, reason):
        key = str(session_id or "default")
        call_ids = list(self.pending_confirm_by_session.pop(key, set()))
        unblocked = False
        for cid in call_ids:
            fut = self.pending_tool_futures.pop(cid, None)
            if fut and not fut.done():
                fut.set_result({"approved": False, "reason": reason})
                unblocked = True
        return unblocked

    async def cancel_turn(self, session_id):
        key = str(session_id or "default")
        self.steerable_sessions.discard(key)
        self.steering_queues.pop(key, None)
        cancelled = self._resolve_session_confirms(key, "已停止本轮生成")
        sess = self.agy_sessions.get(key)
        if sess:
            try:
                await sess.cancel_active()
                cancelled = True
            except Exception:
                pass
        task = self.active_tasks.get(key)
        if task and not task.done():
            task.cancel()
            cancelled = True
            try:
                await asyncio.wait_for(asyncio.shield(task), timeout=1.5)
            except (asyncio.CancelledError, asyncio.TimeoutError, Exception):
                pass
        if sess:
            await self.reset_session(key)
        return cancelled

    async def steer_turn(self, session_id, text):
        key = str(session_id or "default")
        clean = str(text or "").strip()
        if not clean:
            return {"ok": False, "error": "引导内容为空"}
        if key in self.steerable_sessions:
            self.steering_queues.setdefault(key, []).append(clean)
            unblocked = self._resolve_session_confirms(key, f"用户已通过运行中引导调整方向：{clean[:80]}")
            return {"ok": True, "mode": "injected", "unblockedConfirm": unblocked}
        return {"ok": True, "mode": "interrupt_and_continue"}

    def _pop_steering_items(self, session_id):
        key = str(session_id or "default")
        items = [str(x).strip() for x in (self.steering_queues.pop(key, None) or []) if str(x).strip()]
        if not items:
            return "", 0
        return "\n".join(items), len(items)

    def _pop_steering(self, session_id):
        text, _ = self._pop_steering_items(session_id)
        return text

    def _record_output_from_tool(self, turn_outputs, name, args, result):
        if not isinstance(result, dict) or not result.get("ok", True):
            return
        if name == "add_node":
            nid = result.get("node_id")
            cls = args.get("class_type") or result.get("class_type") or "Node"
            title = args.get("title") or cls
            turn_outputs.append({
                "kind": "node",
                "title": f"{title} #{nid}" if nid is not None else title,
                "subtitle": f"新增节点 · {cls}",
                "nodeId": nid,
                "payload": args.get("widgets") or {},
            })
        elif name == "update_node":
            nid = args.get("node_id")
            updated = result.get("updated_widgets") or list((args.get("widgets") or {}).keys())
            turn_outputs.append({
                "kind": "node_edit",
                "title": f"节点 #{nid}",
                "subtitle": f"更新参数 · {', '.join(updated[:4])}" if updated else "更新标题/参数",
                "nodeId": nid,
                "payload": args.get("widgets") or {},
            })
        elif name == "load_template_workflow":
            tpl = args.get("template") or "workflow"
            cnt = result.get("node_count") or ""
            turn_outputs.append({
                "kind": "workflow",
                "title": f"工作流模板: {tpl}",
                "subtitle": f"画布已构建 {cnt} 个节点" if cnt else "已加载至原生画布",
                "nodeId": None,
                "payload": args,
            })
        elif name == "queue_prompt":
            turn_outputs.append({
                "kind": "queue",
                "title": "ComfyUI 生图队列已提交",
                "subtitle": args.get("reason") or "原生画布开始执行",
                "nodeId": None,
                "payload": result,
            })
        elif name in ("edit_comfy_file", "write_comfy_file"):
            rel_path = result.get("path") or args.get("path") or ""
            turn_outputs.append({
                "kind": "workflow",
                "title": f"{'修改' if name == 'edit_comfy_file' else '写入'}文件: {rel_path}",
                "subtitle": f"已备份 {result.get('backup')}" if result.get("backup") else "ComfyUI 目录文件",
                "nodeId": None,
                "payload": {"path": rel_path},
            })
        elif name == "manage_comfy_files":
            succ = result.get("succeeded", 0)
            fail = result.get("failed", 0)
            turn_outputs.append({
                "kind": "workflow",
                "title": args.get("summary") or "ComfyUI 目录文件整理",
                "subtitle": f"成功 {succ} 项" + (f"，失败 {fail} 项" if fail else ""),
                "nodeId": None,
                "payload": result,
            })
        elif name == "download_comfy_file":
            turn_outputs.append({
                "kind": "workflow",
                "title": f"已下载: {result.get('path') or args.get('target_path') or ''}",
                "subtitle": result.get("size_text") or "ComfyUI 模型/文件下载完成",
                "nodeId": None,
                "payload": result,
            })
        elif name == "install_comfy_node":
            turn_outputs.append({
                "kind": "workflow",
                "title": f"已安装插件: {result.get('folder') or args.get('repo_url') or ''}",
                "subtitle": result.get("message") or "请重启 ComfyUI 加载新节点",
                "nodeId": None,
                "payload": result,
            })
        elif name == "run_comfy_command":
            turn_outputs.append({
                "kind": "workflow",
                "title": f"命令执行完成 (退出码 {result.get('returncode', 0)})",
                "subtitle": (args.get("cmd") or "")[:64],
                "nodeId": None,
                "payload": result,
            })

    def _workspace_access(self):
        try:
            mode = (self.config_store.get().get("workspaceAccess") or "readwrite").strip().lower()
            if mode in ("disabled", "readonly", "readwrite"):
                return mode
        except Exception:
            pass
        return "readwrite"

    async def _execute_tool(self, name, args, emit, turn_outputs, session_id="default"):
        key = str(session_id or "default")
        label = TOOL_LABELS.get(name, f"执行 {name}")
        target_node_id = args.get("node_id") or args.get("to_node")
        await emit({"type": "ai_step_start", "tool": name, "label": label, "args": args, "targetNodeId": target_node_id})

        try:
            if name == "save_user_skill":
                if self.skills_store is None:
                    result = {"ok": False, "error": "技能存储模块未初始化"}
                else:
                    saved = self.skills_store.save_user_skill(args)
                    result = {"ok": True, "skill": saved, "message": f"已保存技能 {saved['command']}"}
                    await emit({"type": "skill_saved", "skill": saved})
            elif name == "search_online_models":
                cfg = self.config_store.get()
                result = await _execute_search_online_models(args, cfg)
            elif name == "search_online_nodes":
                cfg = self.config_store.get()
                result = await _execute_search_online_nodes(args, cfg)
            elif name in WORKSPACE_CONFIRM_TOOLS:
                access = self._workspace_access()
                if access != "readwrite":
                    result = {"ok": False, "error": "当前 ComfyUI 目录写入权限未开启，请在插件设置中切换为「完全读写」后再试"}
                else:
                    cfg = self.config_store.get()
                    proxy_url = (cfg.get("proxyUrl") or "").strip()
                    model_sources = cfg.get("modelSources") or {}
                    downloader_cfg = cfg.get("downloader") or {}
                    if name == "manage_comfy_files":
                        preview = _preview_manage_comfy_files(args)
                    elif name == "download_comfy_file":
                        preview = await _preview_download_comfy_file(args, proxy_url, model_sources, downloader_cfg)
                    elif name == "install_comfy_node":
                        preview = _preview_install_comfy_node(args, proxy_url)
                    elif name == "run_comfy_command":
                        preview = _preview_run_comfy_command(args, proxy_url)
                    else:
                        preview = {"ok": False, "error": f"不支持的确认工具: {name}"}

                    if not preview.get("ok"):
                        result = preview
                    else:
                        call_id = f"cfm_{uuid.uuid4().hex[:10]}"
                        loop = asyncio.get_running_loop()
                        fut = loop.create_future()
                        self.pending_tool_futures[call_id] = fut
                        self.pending_confirm_by_session.setdefault(key, set()).add(call_id)
                        confirm_ev = {
                            "type": "tool_confirm_request",
                            "callId": call_id,
                            "tool": name,
                            "summary": preview["summary"],
                            "operations": preview["operations"],
                        }
                        if preview.get("downloader"):
                            confirm_ev["downloader"] = preview["downloader"]
                        if preview.get("downloaderOptions"):
                            confirm_ev["downloaderOptions"] = preview["downloaderOptions"]
                        await emit(confirm_ev)
                        try:
                            decision = await asyncio.wait_for(fut, timeout=300.0)
                        except asyncio.TimeoutError:
                            decision = {"approved": False, "reason": "等待确认超时（5 分钟）"}
                        finally:
                            self.pending_tool_futures.pop(call_id, None)
                            s_set = self.pending_confirm_by_session.get(key)
                            if s_set is not None:
                                s_set.discard(call_id)
                                if not s_set:
                                    self.pending_confirm_by_session.pop(key, None)
                        approved = bool(isinstance(decision, dict) and decision.get("approved"))
                        if not approved:
                            reason = (decision.get("reason") if isinstance(decision, dict) else None) or "用户取消了本次操作"
                            result = {"ok": False, "cancelled": True, "error": reason}
                        else:
                            if name == "manage_comfy_files":
                                result = _execute_manage_comfy_files(args)
                            elif name == "download_comfy_file":
                                chosen_dl = str(decision.get("downloader") or "").strip() if isinstance(decision, dict) else ""
                                result = await _execute_download_comfy_file(
                                    args, proxy_url, emit, model_sources, downloader_cfg, chosen_downloader=chosen_dl
                                )
                            elif name == "install_comfy_node":
                                result = await _execute_install_comfy_node(args, proxy_url, emit)
                            elif name == "run_comfy_command":
                                result = await _execute_run_comfy_command(args, proxy_url, emit)
                            else:
                                result = {"ok": False, "error": f"未知确认工具: {name}"}
            elif name in BACKEND_ONLY_TOOLS:
                result = execute_backend_comfy_tool(name, args, workspace_access=self._workspace_access())
            else:
                call_id = f"tc_{uuid.uuid4().hex[:10]}"
                loop = asyncio.get_running_loop()
                fut = loop.create_future()
                self.pending_tool_futures[call_id] = fut
                await emit({"type": "canvas_tool_call", "callId": call_id, "name": name, "args": args})
                try:
                    result = await asyncio.wait_for(fut, timeout=45.0)
                except asyncio.TimeoutError:
                    result = {"ok": False, "error": "前端原生画布执行超时，请确保 ComfyUI 页面处于打开状态"}
                finally:
                    self.pending_tool_futures.pop(call_id, None)

            ok = bool(result.get("ok", True)) if isinstance(result, dict) else True
            self._record_output_from_tool(turn_outputs, name, args, result)
            await emit(
                {
                    "type": "ai_step_end",
                    "tool": name,
                    "label": label,
                    "ok": ok,
                    "result": result,
                    "error": result.get("error") if isinstance(result, dict) and not ok else None,
                    "targetNodeId": (result.get("node_id") if isinstance(result, dict) else None) or target_node_id,
                }
            )
            return result
        except Exception as e:
            await emit({"type": "ai_step_end", "tool": name, "label": label, "ok": False, "error": str(e)})
            return {"ok": False, "error": str(e)}

    async def run_chat(
        self,
        messages,
        session_id="default",
        graph_snapshot=None,
        overrides=None,
        attachments=None,
        active_skills=None,
        emit=None,
    ):
        if emit is None:
            async def _noop(_):
                pass
            emit = _noop

        key = str(session_id or "default")
        prev_task = self.active_tasks.get(key)
        cur_task = asyncio.current_task()
        if prev_task and prev_task is not cur_task and not prev_task.done():
            await self.cancel_turn(key)
        self.active_tasks[key] = cur_task
        overrides = overrides or {}
        attachments = attachments if isinstance(attachments, list) else []
        last_user_text = ""
        for m in reversed(messages or []):
            if m.get("role") == "user":
                last_user_text = str(m.get("content") or "")
                break
        resolved_skills = (
            self.skills_store.resolve_skills(active_skills, last_user_text)
            if self.skills_store is not None
            else []
        )

        try:
            cfg = self.config_store.get()
            ai_mode = overrides.get("aiMode") or cfg.get("aiMode") or "local"
            effort = overrides.get("effort") or cfg.get("effort") or "medium"
            context_limit = int(cfg.get("contextLimit") or 200000)
            proxy_url = cfg.get("proxyUrl") or ""
            try:
                raw_steps = int(overrides.get("maxToolSteps") or cfg.get("maxToolSteps") or 24)
            except Exception:
                raw_steps = 24
            max_steps = max(4, min(100, raw_steps))

            if ai_mode == "local":
                sub = dict(cfg.get("localSubscription") or {})
                if overrides.get("engine"):
                    sub["engine"] = overrides["engine"]
                if overrides.get("model") is not None and overrides.get("model") != "":
                    sub["model"] = overrides["model"]
                if overrides.get("protocol"):
                    sub["protocol"] = overrides["protocol"]

                engine = sub.get("engine") or "agy"
                if engine == "local-relay":
                    return await self._run_openai_loop(
                        base_url=resolve_relay_base_url(sub),
                        api_key=sub.get("relayApiKey") or "",
                        model=sub.get("relayModel") or cfg["api"].get("model") or "gpt-4o",
                        temperature=cfg["api"].get("temperature", 0.3),
                        effort=effort,
                        context_limit=context_limit,
                        messages=messages,
                        graph_snapshot=graph_snapshot,
                        attachments=attachments,
                        active_skills=resolved_skills,
                        max_steps=max_steps,
                        emit=emit,
                        session_id=key,
                    )
                if engine == "agy":
                    return await self._run_persistent_agy_loop(
                        sub_cfg=sub,
                        effort=effort,
                        proxy_url=proxy_url,
                        context_limit=context_limit,
                        messages=messages,
                        session_id=key,
                        graph_snapshot=graph_snapshot,
                        attachments=attachments,
                        active_skills=resolved_skills,
                        max_steps=max_steps,
                        emit=emit,
                    )
                return await self._run_single_cli_loop(
                    sub_cfg=sub,
                    effort=effort,
                    proxy_url=proxy_url,
                    context_limit=context_limit,
                    messages=messages,
                    graph_snapshot=graph_snapshot,
                    attachments=attachments,
                    active_skills=resolved_skills,
                    max_steps=max_steps,
                    emit=emit,
                    session_id=key,
                )

            api_cfg = dict(cfg.get("api") or {})
            if overrides.get("model"):
                api_cfg["model"] = overrides["model"]

            if api_cfg.get("provider") == "anthropic":
                return await self._run_anthropic_loop(
                    api_cfg=api_cfg,
                    effort=effort,
                    context_limit=context_limit,
                    messages=messages,
                    graph_snapshot=graph_snapshot,
                    attachments=attachments,
                    active_skills=resolved_skills,
                    max_steps=max_steps,
                    emit=emit,
                    session_id=key,
                )

            return await self._run_openai_loop(
                base_url=api_cfg.get("baseUrl") or "",
                api_key=api_cfg.get("apiKey") or "",
                model=api_cfg.get("model") or "gpt-4o",
                temperature=api_cfg.get("temperature", 0.3),
                effort=effort,
                context_limit=context_limit,
                messages=messages,
                graph_snapshot=graph_snapshot,
                attachments=attachments,
                active_skills=resolved_skills,
                max_steps=max_steps,
                emit=emit,
                session_id=key,
            )
        finally:
            self.steerable_sessions.discard(key)
            self.steering_queues.pop(key, None)
            if self.active_tasks.get(key) is asyncio.current_task():
                self.active_tasks.pop(key, None)

    async def _run_persistent_agy_loop(
        self, sub_cfg, effort, proxy_url, context_limit, messages, session_id, graph_snapshot, attachments, active_skills, max_steps, emit
    ):
        key = str(session_id or "default")
        wanted_proto = (sub_cfg.get("protocol") or "acp").lower()
        config_key = json.dumps(
            {
                "cmd": (sub_cfg.get("command") or "agy").strip(),
                "model": (sub_cfg.get("model") or "").strip(),
                "effort": effort,
                "protocol": wanted_proto,
                "extra": (sub_cfg.get("extraArgs") or "").strip(),
            },
            sort_keys=True,
        )

        sess = self.agy_sessions.get(key)
        need_fresh = (
            sess is None
            or not sess.alive
            or sess.config_key != config_key
            or len(messages) <= sess.synced_message_count
        )

        used_proto = wanted_proto
        if need_fresh:
            if sess:
                await sess.close()
            if wanted_proto == "acp":
                try:
                    sess = AgyAcpSession(
                        sub_cfg,
                        config_key,
                        effort=effort,
                        proxy_url=proxy_url,
                        on_exit=lambda: self.agy_sessions.pop(key, None) if self.agy_sessions.get(key) is sess else None,
                        on_catalog=self._save_catalog,
                    )
                    await sess.start()
                    used_proto = "acp"
                except Exception as acp_err:
                    await emit({"type": "ai_thought_delta", "step": 1, "delta": f"[回退 stream-json: {acp_err}]\n"})
                    sess = AgyStreamSession(
                        sub_cfg,
                        config_key,
                        effort=effort,
                        proxy_url=proxy_url,
                        on_exit=lambda: self.agy_sessions.pop(key, None) if self.agy_sessions.get(key) is sess else None,
                    )
                    await sess.start()
                    used_proto = "stream-json"
            else:
                sess = AgyStreamSession(
                    sub_cfg,
                    config_key,
                    effort=effort,
                    proxy_url=proxy_url,
                    on_exit=lambda: self.agy_sessions.pop(key, None) if self.agy_sessions.get(key) is sess else None,
                )
                await sess.start()
                used_proto = "stream-json"
            self.agy_sessions[key] = sess
        else:
            used_proto = "acp" if isinstance(sess, AgyAcpSession) else "stream-json"

        metrics = TurnMetricsTracker(
            context_limit=context_limit,
            model=sub_cfg.get("model") or "AGY",
            effort=effort,
            protocol=f"AGY · {used_proto.upper()}",
        )
        turn_outputs = []
        prompt_chars_total = sum(len(str(m.get("content") or "")) for m in messages)

        att_note = format_attachments_text(attachments)
        skill_note = ""
        if active_skills:
            parts = ["[本轮激活技能指令]"]
            for sk in active_skills:
                parts.append(f"### {sk.get('command') or sk.get('name')}\n{sk.get('instructions') or ''}")
            skill_note = "\n\n" + "\n\n".join(parts)

        is_reused = not need_fresh
        if need_fresh:
            sys_prompt = build_system_prompt(
                is_cli_mode=True,
                graph_snapshot=graph_snapshot,
                skills_store=self.skills_store,
                active_skills=active_skills,
                workspace_access=self._workspace_access(),
            )
            hist = [f"[{'ASSISTANT' if m.get('role') == 'assistant' else 'USER'}]\n{m.get('content') or ''}" for m in messages]
            next_prompt = f"[SYSTEM]\n{sys_prompt}\n\n" + "\n\n".join(hist)
            if att_note:
                next_prompt += f"\n\n{att_note}"
        else:
            new_msgs = messages[sess.synced_message_count :]
            snap_note = ""
            if graph_snapshot:
                snap_text = json.dumps(graph_snapshot, ensure_ascii=False)[:12000]
                snap_note = f"\n\n[当前原生画布最新快照]\n{snap_text}"
            next_prompt = (
                "\n\n".join(
                    str(m.get("content") or "") if m.get("role") == "user" else f"[ASSISTANT]\n{m.get('content') or ''}"
                    for m in new_msgs
                )
                + (f"\n\n{att_note}" if att_note else "")
                + skill_note
                + snap_note
            )

        injected_steer_count = 0
        pending_images = [a for a in (attachments or []) if isinstance(a, dict) and a.get("kind") == "image"]
        for step in range(max_steps):
            tag = "常驻复用" if (is_reused or step > 0) else "首次启动"
            await emit(
                {
                    "type": "ai_thinking",
                    "step": step + 1,
                    "mode": "local-cli",
                    "engine": f"AGY · {used_proto.upper()} ({tag})",
                }
            )

            try:
                turn_imgs = pending_images
                pending_images = []
                thought_raw, body_raw = await sess.send_turn(
                    next_prompt, emit=emit, metrics=metrics, step=step + 1, timeout=150.0, attachments=turn_imgs
                )
            except BaseException:
                await self.reset_session(key)
                raise

            tag_thought, clean_text = extract_reasoning(body_raw, thought_raw)
            calls = parse_cli_tool_calls(clean_text)

            if not calls:
                sess.synced_message_count = len(messages) + 1 + injected_steer_count
                final_text = clean_text or "操作已完成。"
                final_metrics = metrics.finalize(fallback_prompt_chars=prompt_chars_total)
                await emit({"type": "ai_turn_metrics", "metrics": final_metrics, "outputs": turn_outputs})
                await emit({"type": "ai_message", "content": final_text, "thinking": tag_thought, "done": True})
                return {"reply": final_text}

            narrative = re.sub(r"<tool_call>[\s\S]*?</tool_call>", "", clean_text, flags=re.IGNORECASE).strip()
            if narrative:
                await emit({"type": "ai_thought_delta", "step": step + 1, "delta": f"\n{narrative}\n"})

            results_text = []
            if step + 1 < max_steps:
                self.steerable_sessions.add(key)
            try:
                for call in calls:
                    tool_res = await self._execute_tool(call["name"], call["arguments"], emit, turn_outputs, session_id=key)
                    img_att = _extract_tool_image_attachment(tool_res)
                    if img_att:
                        pending_images.append(img_att)
                    results_text.append(
                        f'<tool_result name="{call["name"]}">{json.dumps(tool_res, ensure_ascii=False)}</tool_result>'
                    )
            finally:
                self.steerable_sessions.discard(key)

            steer_text, steer_count = self._pop_steering_items(key)
            injected_steer_count += steer_count
            steer_block = ""
            if steer_text:
                await emit({"type": "ai_steered", "text": steer_text})
                steer_block = f"\n\n[用户运行中实时引导 - 请优先按此调整后续操作]\n{steer_text}"

            next_prompt = (
                "[TOOL_RESULTS]\n"
                + "\n".join(results_text)
                + steer_block
                + "\n请根据工具返回结果与用户最新引导继续下一步操作，或直接给出面向用户的最终简体中文回复。"
            )

        wrapup_text = ""
        wrapup_thought = ""
        try:
            await emit(
                {
                    "type": "ai_thinking",
                    "step": max_steps + 1,
                    "mode": "local-cli",
                    "engine": f"AGY · {used_proto.upper()} (阶段总结)",
                }
            )
            wrapup_prompt = (
                next_prompt
                + f"\n\n[系统提示：已达到本轮最大操作步数上限（{max_steps} 步）。请勿再输出 <tool_call>，直接用简洁的简体中文总结：1）已完成哪些操作；2）还有哪些待继续的步骤，并提示用户回复「继续」即可接着执行。]"
            )
            thought_raw, body_raw = await sess.send_turn(wrapup_prompt, emit=emit, metrics=metrics, step=max_steps + 1, timeout=90.0)
            wrapup_thought, clean_wrap = extract_reasoning(body_raw, thought_raw)
            wrapup_text = re.sub(r"<tool_call>[\s\S]*?</tool_call>", "", clean_wrap, flags=re.IGNORECASE).strip()
        except Exception:
            wrapup_text = ""

        sess.synced_message_count = len(messages) + 1 + injected_steer_count
        final_metrics = metrics.finalize(fallback_prompt_chars=prompt_chars_total)
        await emit({"type": "ai_turn_metrics", "metrics": final_metrics, "outputs": turn_outputs})
        fallback = wrapup_text or f"已完成本轮最大操作步数（{max_steps} 步），已执行的画布和文件修改均已生效。回复「继续」即可接着完成剩余步骤。"
        await emit({"type": "ai_message", "content": fallback, "thinking": wrapup_thought, "done": True})
        return {"reply": fallback}

    async def _run_single_cli_turn(self, sub_cfg, effort, proxy_url, prompt_text, emit, metrics, step, image_paths=None):
        engine = sub_cfg.get("engine") or "codex"
        cmd = (sub_cfg.get("command") or engine).strip()
        model = (sub_cfg.get("model") or "").strip()
        extra = [x for x in (sub_cfg.get("extraArgs") or "").strip().split() if x]

        if engine == "codex":
            args = ["exec", "--json", "--skip-git-repo-check"]
            if effort:
                args.extend(["-c", f"model_reasoning_effort={effort}"])
            if model:
                args.extend(["-m", model])
            for img_p in (image_paths or [])[:4]:
                if img_p and os.path.isfile(img_p):
                    args.extend(["-i", img_p])
            args.extend(extra + ["-"])
        elif engine == "claude":
            args = ["-p", "--output-format", "stream-json", "--verbose", "--include-partial-messages"]
            if model:
                args.extend(["--model", model])
            args.extend(extra)
        elif engine == "gemini":
            args = []
            if model:
                args.extend(["-m", model])
            args.extend(extra)
        else:
            args = list(extra)

        proc = await spawn_cli_subprocess(cmd, args, cwd=tempfile.gettempdir(), proxy_url=proxy_url)
        metrics.start_decode()
        text_parts = []
        thought_parts = []
        stderr_chunks = []

        async def _read_err():
            while proc.stderr:
                c = await proc.stderr.read(2048)
                if not c:
                    break
                stderr_chunks.append(c.decode("utf-8", errors="replace"))

        err_task = asyncio.create_task(_read_err())
        try:
            if proc.stdin:
                proc.stdin.write(prompt_text.encode("utf-8"))
                await proc.stdin.drain()
                proc.stdin.close()

            while proc.stdout:
                raw_line = await asyncio.wait_for(proc.stdout.readline(), timeout=120.0)
                if not raw_line:
                    break
                line = raw_line.decode("utf-8", errors="replace")
                stripped = line.strip()

                if engine == "codex" and stripped.startswith("{"):
                    try:
                        ev = json.loads(stripped)
                        etype = ev.get("type") or ""
                        item = ev.get("item") if isinstance(ev.get("item"), dict) else {}
                        if etype == "item.completed":
                            itype = item.get("type") or ""
                            t = item.get("text") or ""
                            if itype == "reasoning" and t:
                                thought_parts.append(t)
                                metrics.mark_token(len(t))
                                await emit({"type": "ai_thought_delta", "step": step, "delta": t + "\n"})
                            elif itype == "agent_message" and t:
                                text_parts.append(t)
                                metrics.mark_token(len(t))
                                if "<tool_call" not in t.lower():
                                    await emit({"type": "ai_text_delta", "step": step, "delta": t})
                        elif etype == "turn.completed" and isinstance(ev.get("usage"), dict):
                            metrics.add_usage(ev["usage"])
                        continue
                    except Exception:
                        pass

                if engine == "claude" and stripped.startswith("{"):
                    try:
                        ev = json.loads(stripped)
                        etype = ev.get("type") or ""
                        if etype == "stream_event":
                            inner = ev.get("event") or {}
                            delta = inner.get("delta") if isinstance(inner.get("delta"), dict) else {}
                            dtype = delta.get("type") or ""
                            if dtype == "thinking_delta" and delta.get("thinking"):
                                d = delta["thinking"]
                                thought_parts.append(d)
                                metrics.mark_token(len(d))
                                await emit({"type": "ai_thought_delta", "step": step, "delta": d})
                            elif dtype == "text_delta" and delta.get("text"):
                                d = delta["text"]
                                text_parts.append(d)
                                metrics.mark_token(len(d))
                                if "<tool_call" not in "".join(text_parts).lower():
                                    await emit({"type": "ai_text_delta", "step": step, "delta": d})
                        elif etype == "result":
                            if isinstance(ev.get("usage"), dict):
                                metrics.add_usage(ev["usage"])
                            if not text_parts and isinstance(ev.get("result"), str):
                                text_parts.append(ev["result"])
                        continue
                    except Exception:
                        pass

                text_parts.append(line)
                metrics.mark_token(len(line))
                if "<tool_call" not in "".join(text_parts).lower():
                    await emit({"type": "ai_text_delta", "step": step, "delta": line})

            await asyncio.wait_for(proc.wait(), timeout=15.0)
            await err_task
        except asyncio.CancelledError:
            kill_process_tree(proc)
            err_task.cancel()
            raise
        except asyncio.TimeoutError:
            kill_process_tree(proc)
            err_task.cancel()
            raise RuntimeError(f"本地 CLI ({cmd}) 响应超时")
        finally:
            metrics.end_decode()

        full_text = "".join(text_parts).strip()
        full_thought = "".join(thought_parts).strip()
        if proc.returncode != 0 and not full_text:
            raise RuntimeError(f"本地 CLI ({cmd}) 退出码 {proc.returncode}: {''.join(stderr_chunks).strip()[:300]}")
        return full_thought, full_text

    async def _run_single_cli_loop(self, sub_cfg, effort, proxy_url, context_limit, messages, graph_snapshot, attachments, active_skills, max_steps, emit, session_id="default"):
        key = str(session_id or "default")
        engine = sub_cfg.get("engine") or "codex"
        sys_prompt = build_system_prompt(
            is_cli_mode=True,
            graph_snapshot=graph_snapshot,
            skills_store=self.skills_store,
            active_skills=active_skills,
            workspace_access=self._workspace_access(),
        )
        transcript = [f"[SYSTEM]\n{sys_prompt}"]
        for idx, m in enumerate(messages):
            body = str(m.get("content") or "")
            if idx == len(messages) - 1 and m.get("role") == "user" and attachments:
                att_note = format_attachments_text(attachments)
                if att_note:
                    body = f"{body}\n\n{att_note}".strip()
            transcript.append(f"[{'ASSISTANT' if m.get('role') == 'assistant' else 'USER'}]\n{body}")

        metrics = TurnMetricsTracker(
            context_limit=context_limit,
            model=sub_cfg.get("model") or engine.upper(),
            effort=effort,
            protocol=f"{engine.upper()} · CLI",
        )
        turn_outputs = []
        prompt_chars_total = sum(len(str(m.get("content") or "")) for m in messages)

        pending_images = [a for a in (attachments or []) if isinstance(a, dict) and a.get("kind") == "image"]
        for step in range(max_steps):
            await emit({"type": "ai_thinking", "step": step + 1, "mode": "local-cli", "engine": engine.upper()})
            img_paths = _collect_image_paths(pending_images)
            thought_raw, body_raw = await self._run_single_cli_turn(
                sub_cfg, effort, proxy_url, "\n\n".join(transcript), emit, metrics, step + 1, image_paths=img_paths
            )
            tag_thought, clean_text = extract_reasoning(body_raw, thought_raw)
            calls = parse_cli_tool_calls(clean_text)
            if not calls:
                final_text = clean_text or "操作已完成。"
                final_metrics = metrics.finalize(fallback_prompt_chars=prompt_chars_total)
                await emit({"type": "ai_turn_metrics", "metrics": final_metrics, "outputs": turn_outputs})
                await emit({"type": "ai_message", "content": final_text, "thinking": tag_thought, "done": True})
                return {"reply": final_text}

            transcript.append(f"[ASSISTANT]\n{clean_text}")
            results_text = []
            if step + 1 < max_steps:
                self.steerable_sessions.add(key)
            try:
                for call in calls:
                    tool_res = await self._execute_tool(call["name"], call["arguments"], emit, turn_outputs, session_id=key)
                    img_att = _extract_tool_image_attachment(tool_res)
                    if img_att:
                        pending_images.append(img_att)
                    results_text.append(
                        f'<tool_result name="{call["name"]}">{json.dumps(tool_res, ensure_ascii=False)}</tool_result>'
                    )
            finally:
                self.steerable_sessions.discard(key)
            transcript.append("[TOOL_RESULTS]\n" + "\n".join(results_text))
            steer_text = self._pop_steering(key)
            if steer_text:
                await emit({"type": "ai_steered", "text": steer_text})
                transcript.append(f"[USER · 运行中实时引导]\n{steer_text}")

        wrapup_text = ""
        wrapup_thought = ""
        try:
            await emit({"type": "ai_thinking", "step": max_steps + 1, "mode": "local-cli", "engine": f"{engine.upper()} (阶段总结)"})
            transcript.append(
                f"[SYSTEM · 阶段总结]\n已达到本轮最大操作步数上限（{max_steps} 步）。请勿再输出 <tool_call>，直接用简洁的简体中文总结已完成的操作和剩余待办，并提示用户回复「继续」即可接着执行。"
            )
            thought_raw, body_raw = await self._run_single_cli_turn(
                sub_cfg, effort, proxy_url, "\n\n".join(transcript), emit, metrics, max_steps + 1
            )
            wrapup_thought, clean_wrap = extract_reasoning(body_raw, thought_raw)
            wrapup_text = re.sub(r"<tool_call>[\s\S]*?</tool_call>", "", clean_wrap, flags=re.IGNORECASE).strip()
        except Exception:
            wrapup_text = ""

        final_metrics = metrics.finalize(fallback_prompt_chars=prompt_chars_total)
        await emit({"type": "ai_turn_metrics", "metrics": final_metrics, "outputs": turn_outputs})
        fallback = wrapup_text or f"已完成本轮最大操作步数（{max_steps} 步），已执行的修改均已生效。回复「继续」即可接着完成剩余步骤。"
        await emit({"type": "ai_message", "content": fallback, "thinking": wrapup_thought, "done": True})
        return {"reply": fallback}

    async def _run_openai_loop(
        self, base_url, api_key, model, temperature, effort, context_limit, messages, graph_snapshot, attachments, active_skills, max_steps, emit, session_id="default"
    ):
        key = str(session_id or "default")
        clean_base = (base_url or "".join(["https", "://api.openai.com/v1"])).rstrip("/")
        url = f"{clean_base}/chat/completions"
        headers = {"Content-Type": "application/json"}
        if api_key:
            headers["Authorization"] = f"Bearer {api_key}"

        ws_access = self._workspace_access()
        active_tools = get_active_tools(ws_access)
        convo = [
            {
                "role": "system",
                "content": build_system_prompt(
                    is_cli_mode=False,
                    graph_snapshot=graph_snapshot,
                    skills_store=self.skills_store,
                    active_skills=active_skills,
                    workspace_access=ws_access,
                ),
            }
        ]
        for idx, m in enumerate(messages):
            if m.get("role") in ("user", "assistant"):
                text = str(m.get("content") or "")
                if idx == len(messages) - 1 and m.get("role") == "user" and attachments:
                    convo.append({"role": "user", "content": build_multimodal_user_content(text, attachments, provider="openai")})
                else:
                    convo.append({"role": m["role"], "content": text})

        metrics = TurnMetricsTracker(
            context_limit=context_limit,
            model=model or "OpenAI",
            effort=effort,
            protocol="API · Stream",
        )
        turn_outputs = []
        prompt_chars_total = sum(len(str(m.get("content") or "")) for m in convo)

        timeout = aiohttp.ClientTimeout(total=180)
        async with aiohttp.ClientSession(timeout=timeout) as session:
            for step in range(max_steps):
                await emit({"type": "ai_thinking", "step": step + 1, "mode": "api", "engine": model or "API"})
                payload = {
                    "model": model or "gpt-4o",
                    "messages": convo,
                    "tools": active_tools,
                    "tool_choice": "auto",
                    "temperature": float(temperature if temperature is not None else 0.3),
                    "stream": True,
                    "stream_options": {"include_usage": True},
                }

                metrics.start_decode()
                text_parts = []
                thought_parts = []
                tool_calls_map = {}
                last_speed_emit = 0.0

                async with session.post(url, headers=headers, json=payload) as resp:
                    if resp.status >= 400:
                        err_text = await resp.text()
                        metrics.end_decode()
                        raise RuntimeError(f"API 请求失败 ({resp.status}): {err_text[:350]}")

                    async for raw_line in resp.content:
                        line = raw_line.decode("utf-8", errors="replace").strip()
                        if not line or not line.startswith("data:"):
                            continue
                        data_str = line[5:].strip()
                        if data_str == "[DONE]":
                            break
                        try:
                            chunk = json.loads(data_str)
                        except Exception:
                            continue

                        if isinstance(chunk.get("usage"), dict):
                            metrics.add_usage(chunk["usage"])

                        choices = chunk.get("choices") or []
                        if not choices:
                            continue
                        delta = choices[0].get("delta") or {}

                        r_chunk = delta.get("reasoning_content") or delta.get("reasoning") or ""
                        if r_chunk:
                            thought_parts.append(r_chunk)
                            metrics.mark_token(len(r_chunk))
                            await emit({"type": "ai_thought_delta", "step": step + 1, "delta": r_chunk})

                        c_chunk = delta.get("content") or ""
                        if c_chunk:
                            text_parts.append(c_chunk)
                            metrics.mark_token(len(c_chunk))
                            await emit({"type": "ai_text_delta", "step": step + 1, "delta": c_chunk})

                        if delta.get("tool_calls"):
                            for tc in delta["tool_calls"]:
                                idx = tc.get("index", 0)
                                entry = tool_calls_map.setdefault(
                                    idx,
                                    {"id": tc.get("id") or f"tc_{idx}", "type": "function", "function": {"name": "", "arguments": ""}},
                                )
                                if tc.get("id"):
                                    entry["id"] = tc["id"]
                                fn = tc.get("function") or {}
                                if fn.get("name"):
                                    entry["function"]["name"] += fn["name"]
                                if fn.get("arguments"):
                                    entry["function"]["arguments"] += fn["arguments"]

                        now = time.time()
                        if now - last_speed_emit >= 0.45:
                            spd = metrics.current_live_speed()
                            if spd:
                                last_speed_emit = now
                                await emit({"type": "ai_live_speed", "tokPerSec": spd})

                metrics.end_decode()

                raw_text = "".join(text_parts)
                raw_thought = "".join(thought_parts)
                reasoning, clean_text = extract_reasoning(raw_text, raw_thought)
                tool_calls = [tool_calls_map[k] for k in sorted(tool_calls_map.keys())]

                if not tool_calls:
                    final_text = clean_text or "操作已完成。"
                    final_metrics = metrics.finalize(fallback_prompt_chars=prompt_chars_total)
                    await emit({"type": "ai_turn_metrics", "metrics": final_metrics, "outputs": turn_outputs})
                    await emit({"type": "ai_message", "content": final_text, "thinking": reasoning, "done": True})
                    return {"reply": final_text}

                convo.append({"role": "assistant", "content": clean_text or None, "tool_calls": tool_calls})
                step_images = []
                if step + 1 < max_steps:
                    self.steerable_sessions.add(key)
                try:
                    for tc in tool_calls:
                        fn_name = tc["function"]["name"]
                        try:
                            fn_args = json.loads(tc["function"].get("arguments") or "{}")
                        except Exception:
                            fn_args = {}
                        tool_res = await self._execute_tool(fn_name, fn_args, emit, turn_outputs, session_id=key)
                        img_att = _extract_tool_image_attachment(tool_res)
                        if img_att:
                            step_images.append(img_att)
                        convo.append(
                            {"role": "tool", "tool_call_id": tc["id"], "content": json.dumps(tool_res, ensure_ascii=False)}
                        )
                finally:
                    self.steerable_sessions.discard(key)
                if step_images:
                    convo.append(
                        {
                            "role": "user",
                            "content": build_multimodal_user_content(
                                "[以下是刚刚截取的 ComfyUI 画布实时画面，请结合画面继续分析]",
                                step_images,
                                provider="openai",
                            ),
                        }
                    )
                steer_text = self._pop_steering(key)
                if steer_text:
                    await emit({"type": "ai_steered", "text": steer_text})
                    convo.append({"role": "user", "content": f"[运行中实时引导，请优先按此调整后续操作]\n{steer_text}"})

            wrapup_text = ""
            wrapup_thought = ""
            try:
                await emit({"type": "ai_thinking", "step": max_steps + 1, "mode": "api", "engine": f"{model or 'API'} (阶段总结)"})
                convo.append(
                    {
                        "role": "user",
                        "content": f"[系统提示：已达到本轮最大工具调用步数上限（{max_steps} 步）。请勿再调用任何工具，直接用简洁的简体中文总结已完成的操作和剩余待办，并提示用户回复「继续」即可接着执行。]",
                    }
                )
                wrap_payload = {
                    "model": model or "gpt-4o",
                    "messages": convo,
                    "temperature": float(temperature if temperature is not None else 0.3),
                    "stream": True,
                    "stream_options": {"include_usage": True},
                }
                metrics.start_decode()
                w_text, w_thought = [], []
                try:
                    async with session.post(url, headers=headers, json=wrap_payload) as resp:
                        if resp.status < 400:
                            async for raw_line in resp.content:
                                line = raw_line.decode("utf-8", errors="replace").strip()
                                if not line or not line.startswith("data:"):
                                    continue
                                data_str = line[5:].strip()
                                if data_str == "[DONE]":
                                    break
                                try:
                                    chunk = json.loads(data_str)
                                except Exception:
                                    continue
                                if isinstance(chunk.get("usage"), dict):
                                    metrics.add_usage(chunk["usage"])
                                choices = chunk.get("choices") or []
                                if not choices:
                                    continue
                                delta = choices[0].get("delta") or {}
                                rc = delta.get("reasoning_content") or delta.get("reasoning") or ""
                                if rc:
                                    w_thought.append(rc)
                                    metrics.mark_token(len(rc))
                                    await emit({"type": "ai_thought_delta", "step": max_steps + 1, "delta": rc})
                                cc = delta.get("content") or ""
                                if cc:
                                    w_text.append(cc)
                                    metrics.mark_token(len(cc))
                                    await emit({"type": "ai_text_delta", "step": max_steps + 1, "delta": cc})
                finally:
                    metrics.end_decode()
                wrapup_thought, wrapup_text = extract_reasoning("".join(w_text), "".join(w_thought))
            except Exception:
                wrapup_text = ""

        final_metrics = metrics.finalize(fallback_prompt_chars=prompt_chars_total)
        await emit({"type": "ai_turn_metrics", "metrics": final_metrics, "outputs": turn_outputs})
        fallback = wrapup_text or f"已完成本轮最大工具调用步数（{max_steps} 步），已执行的修改均已生效。回复「继续」即可接着完成剩余步骤。"
        await emit({"type": "ai_message", "content": fallback, "thinking": wrapup_thought, "done": True})
        return {"reply": fallback}

    async def _run_anthropic_loop(self, api_cfg, effort, context_limit, messages, graph_snapshot, attachments, active_skills, max_steps, emit, session_id="default"):
        key = str(session_id or "default")
        clean_base = (api_cfg.get("baseUrl") or "".join(["https", "://api.anthropic.com"])).rstrip("/")
        url = f"{clean_base}/v1/messages"
        headers = {
            "Content-Type": "application/json",
            "x-api-key": api_cfg.get("apiKey") or "",
            "anthropic-version": "2023-06-01",
        }
        ws_access = self._workspace_access()
        active_tools = get_active_tools(ws_access)
        tools = [
            {
                "name": t["function"]["name"],
                "description": t["function"]["description"],
                "input_schema": t["function"]["parameters"],
            }
            for t in active_tools
        ]
        sys_prompt = build_system_prompt(
            is_cli_mode=False,
            graph_snapshot=graph_snapshot,
            skills_store=self.skills_store,
            active_skills=active_skills,
            workspace_access=ws_access,
        )
        convo = []
        for idx, m in enumerate(messages):
            if m.get("role") in ("user", "assistant"):
                text = str(m.get("content") or "")
                if idx == len(messages) - 1 and m.get("role") == "user" and attachments:
                    convo.append({"role": "user", "content": build_multimodal_user_content(text, attachments, provider="anthropic")})
                else:
                    convo.append({"role": m["role"], "content": text})

        metrics = TurnMetricsTracker(
            context_limit=context_limit,
            model=api_cfg.get("model") or "Claude",
            effort=effort,
            protocol="Anthropic · Stream",
        )
        turn_outputs = []
        prompt_chars_total = sum(len(str(m.get("content") or "")) for m in convo)

        timeout = aiohttp.ClientTimeout(total=180)
        async with aiohttp.ClientSession(timeout=timeout) as session:
            for step in range(max_steps):
                await emit({"type": "ai_thinking", "step": step + 1, "mode": "api", "engine": api_cfg.get("model") or "Anthropic"})
                payload = {
                    "model": api_cfg.get("model") or "claude-3-7-sonnet-20250219",
                    "max_tokens": 4096,
                    "system": sys_prompt,
                    "messages": convo,
                    "tools": tools,
                    "stream": True,
                }

                metrics.start_decode()
                text_parts = []
                thought_parts = []
                tool_uses = []
                current_tool = None

                async with session.post(url, headers=headers, json=payload) as resp:
                    if resp.status >= 400:
                        err_text = await resp.text()
                        metrics.end_decode()
                        raise RuntimeError(f"Anthropic 请求失败 ({resp.status}): {err_text[:350]}")

                    async for raw_line in resp.content:
                        line = raw_line.decode("utf-8", errors="replace").strip()
                        if not line.startswith("data:"):
                            continue
                        try:
                            ev = json.loads(line[5:].strip())
                        except Exception:
                            continue
                        etype = ev.get("type") or ""
                        if etype == "message_start":
                            u = (ev.get("message") or {}).get("usage")
                            if u:
                                metrics.add_usage(u)
                        elif etype == "message_delta" and isinstance(ev.get("usage"), dict):
                            metrics.add_usage(ev["usage"])
                        elif etype == "content_block_start":
                            cb = ev.get("content_block") or {}
                            if cb.get("type") == "tool_use":
                                current_tool = {"id": cb.get("id"), "name": cb.get("name"), "input_json": ""}
                        elif etype == "content_block_delta":
                            delta = ev.get("delta") or {}
                            dtype = delta.get("type") or ""
                            if dtype == "thinking_delta" and delta.get("thinking"):
                                d = delta["thinking"]
                                thought_parts.append(d)
                                metrics.mark_token(len(d))
                                await emit({"type": "ai_thought_delta", "step": step + 1, "delta": d})
                            elif dtype == "text_delta" and delta.get("text"):
                                d = delta["text"]
                                text_parts.append(d)
                                metrics.mark_token(len(d))
                                await emit({"type": "ai_text_delta", "step": step + 1, "delta": d})
                            elif dtype == "input_json_delta" and current_tool is not None:
                                current_tool["input_json"] += delta.get("partial_json") or ""
                        elif etype == "content_block_stop" and current_tool is not None:
                            try:
                                parsed_in = json.loads(current_tool["input_json"] or "{}")
                            except Exception:
                                parsed_in = {}
                            tool_uses.append({"id": current_tool["id"], "name": current_tool["name"], "input": parsed_in})
                            current_tool = None

                metrics.end_decode()

                final_text = "".join(text_parts).strip()
                final_thought = "".join(thought_parts).strip()
                if not tool_uses:
                    final_metrics = metrics.finalize(fallback_prompt_chars=prompt_chars_total)
                    await emit({"type": "ai_turn_metrics", "metrics": final_metrics, "outputs": turn_outputs})
                    await emit({"type": "ai_message", "content": final_text or "操作已完成。", "thinking": final_thought, "done": True})
                    return {"reply": final_text}

                assistant_blocks = []
                if final_text:
                    assistant_blocks.append({"type": "text", "text": final_text})
                for tu in tool_uses:
                    assistant_blocks.append({"type": "tool_use", "id": tu["id"], "name": tu["name"], "input": tu["input"]})
                convo.append({"role": "assistant", "content": assistant_blocks})

                result_blocks = []
                step_images = []
                if step + 1 < max_steps:
                    self.steerable_sessions.add(key)
                try:
                    for tu in tool_uses:
                        tool_res = await self._execute_tool(tu["name"], tu["input"], emit, turn_outputs, session_id=key)
                        img_att = _extract_tool_image_attachment(tool_res)
                        if img_att:
                            step_images.append(img_att)
                        result_blocks.append(
                            {"type": "tool_result", "tool_use_id": tu["id"], "content": json.dumps(tool_res, ensure_ascii=False)}
                        )
                finally:
                    self.steerable_sessions.discard(key)
                for img_att in step_images[:4]:
                    mime, b64 = _encode_image_attachment(img_att)
                    if b64:
                        result_blocks.append({"type": "image", "source": {"type": "base64", "media_type": mime, "data": b64}})
                steer_text = self._pop_steering(key)
                if steer_text:
                    await emit({"type": "ai_steered", "text": steer_text})
                    result_blocks.append({"type": "text", "text": f"[运行中实时引导，请优先按此调整后续操作]\n{steer_text}"})
                convo.append({"role": "user", "content": result_blocks})

            wrapup_text = ""
            wrapup_thought = ""
            try:
                await emit({"type": "ai_thinking", "step": max_steps + 1, "mode": "api", "engine": f"{api_cfg.get('model') or 'Anthropic'} (阶段总结)"})
                if convo and convo[-1].get("role") == "user" and isinstance(convo[-1].get("content"), list):
                    convo[-1]["content"].append(
                        {
                            "type": "text",
                            "text": f"[系统提示：已达到本轮最大工具调用步数上限（{max_steps} 步）。请勿再调用任何工具，直接用简洁的简体中文总结已完成的操作和剩余待办，并提示用户回复「继续」即可接着执行。]",
                        }
                    )
                else:
                    convo.append(
                        {
                            "role": "user",
                            "content": f"[系统提示：已达到本轮最大工具调用步数上限（{max_steps} 步）。请勿再调用任何工具，直接用简洁的简体中文总结已完成的操作和剩余待办，并提示用户回复「继续」即可接着执行。]",
                        }
                    )
                wrap_payload = {
                    "model": api_cfg.get("model") or "claude-3-7-sonnet-20250219",
                    "max_tokens": 2048,
                    "system": sys_prompt,
                    "messages": convo,
                    "stream": True,
                }
                metrics.start_decode()
                w_text, w_thought = [], []
                try:
                    async with session.post(url, headers=headers, json=wrap_payload) as resp:
                        if resp.status < 400:
                            async for raw_line in resp.content:
                                line = raw_line.decode("utf-8", errors="replace").strip()
                                if not line.startswith("data:"):
                                    continue
                                try:
                                    ev = json.loads(line[5:].strip())
                                except Exception:
                                    continue
                                etype = ev.get("type") or ""
                                if etype == "message_delta" and isinstance(ev.get("usage"), dict):
                                    metrics.add_usage(ev["usage"])
                                elif etype == "content_block_delta":
                                    delta = ev.get("delta") or {}
                                    dtype = delta.get("type") or ""
                                    if dtype == "thinking_delta" and delta.get("thinking"):
                                        d = delta["thinking"]
                                        w_thought.append(d)
                                        metrics.mark_token(len(d))
                                        await emit({"type": "ai_thought_delta", "step": max_steps + 1, "delta": d})
                                    elif dtype == "text_delta" and delta.get("text"):
                                        d = delta["text"]
                                        w_text.append(d)
                                        metrics.mark_token(len(d))
                                        await emit({"type": "ai_text_delta", "step": max_steps + 1, "delta": d})
                finally:
                    metrics.end_decode()
                wrapup_text = "".join(w_text).strip()
                wrapup_thought = "".join(w_thought).strip()
            except Exception:
                wrapup_text = ""

        final_metrics = metrics.finalize(fallback_prompt_chars=prompt_chars_total)
        await emit({"type": "ai_turn_metrics", "metrics": final_metrics, "outputs": turn_outputs})
        fallback = wrapup_text or f"已完成本轮最大工具调用步数（{max_steps} 步），已执行的修改均已生效。回复「继续」即可接着完成剩余步骤。"
        await emit({"type": "ai_message", "content": fallback, "thinking": wrapup_thought, "done": True})
        return {"reply": fallback}
