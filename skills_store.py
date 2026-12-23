import copy
import json
import os
import re
import time

PLUGIN_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(PLUGIN_DIR, "data")
SKILLS_PATH = os.path.join(DATA_DIR, "skills.json")

BUILTIN_SKILLS = [
    {
        "id": "builtin_batch_generation",
        "name": "batch-generation",
        "command": "/batch-generation",
        "aliases": ["/批量生成", "/batch"],
        "summary": "当需要一次性生成多张变体、多组提示词、不同随机种子或网格对比图时启用。自动为你选择最合适的批量出图与多结果工作流方案。",
        "instructions": (
            "你正在执行【/batch-generation 批量生成】技能：\n"
            "1. 先确认用户的批量维度（不同随机种子、多条提示词、不同权重/CFG、还是多张参考图）。\n"
            "2. 根据显存与任务类型选择合适方案：同提示词多图优先调整 EmptyLatentImage 的 batch_size 或多次提交随机 seed；多提示词或参数对比优先在画布搭建清晰的批量分支或提示词列表节点，并用 SaveImage 设置易区分的 filename_prefix。\n"
            "3. 回复中列出具体批量数量、命名规则与相关节点 #ID。"
        ),
        "builtin": True,
    },
    {
        "id": "builtin_character_design",
        "name": "character-design",
        "command": "/character-design",
        "aliases": ["/角色设计", "/char"],
        "summary": "当需要设计原创角色、生成角色三视图（正/侧/背）、表情表、服装设定或保持多图角色一致时启用。",
        "instructions": (
            "你正在执行【/character-design 角色设计】技能：\n"
            "1. 先明确角色的核心视觉锚点（发型发色、瞳色、脸型气质、标志性服装配饰、画风与比例），确保提示词结构化且可复用。\n"
            "2. 若用户需要三视图/设定集，优先构建纯色干净背景、全身正面/侧面/背面构图提示词，并结合本地已有的 ControlNet / IP-Adapter / Flux Kontext / LoRA 节点维持一致性。\n"
            "3. 搭建或修改画布前先调用 list_comfy_models 检查本地可用模型，回复中用 #ID 标出提示词、参考图与采样节点。"
        ),
        "builtin": True,
    },
    {
        "id": "builtin_comfy_director",
        "name": "comfy-director",
        "command": "/comfy-director",
        "aliases": ["/director", "/导演"],
        "summary": "当需要制作叙事类多镜头视频（广告、品牌片、短片、预告片、MV 等）或修复视频“没故事感、镜头不连贯、角色跨镜变样”时启用。",
        "instructions": (
            "你正在执行【/comfy-director 叙事视频导演】技能：\n"
            "1. 先建立完整的叙事弧线（开场钩子 → 推进/冲突 → 高潮 → 收尾定格），明确每个镜头的景别、运镜、时长与前后因果衔接，避免变成毫无关联的碎片混剪。\n"
            "2. 锁定跨镜头一致要素：主角外貌与服装、核心道具、时间/光影色温与场景空间关系；优先采用首尾帧衔接或统一参考图（LoadImage + I2V / 首尾帧视频模型）来保证过渡自然。\n"
            "3. 结合本地已安装的视频节点（先用 list_comfy_models / search_node_types 检查）落地到画布，分镜说明清晰并标注关键节点 #ID。"
        ),
        "builtin": True,
    },
    {
        "id": "builtin_people",
        "name": "people",
        "command": "/people",
        "aliases": ["/人物", "/portrait"],
        "summary": "当需要生成写实或风格化人像摄影、棚拍布光、皮肤细节优化、面部修复（FaceDetailer）或手部/姿态控制时启用。",
        "instructions": (
            "你正在执行【/people 人物】技能：\n"
            "1. 重点把控镜头焦段（如 50mm / 85mm）、景深、布光方式（伦勃朗光、柔光箱、自然窗光）、肤质纹理与自然神态，避免过度塑料感。\n"
            "2. 若本地安装了 FaceDetailer / ADetailer / ControlNet OpenPose / Depth 等节点，主动建议或在画布中接入以提升面部与手部质量。\n"
            "3. 保持负面提示词克制有效，修改画布后说明关键采样器与节点 #ID。"
        ),
        "builtin": True,
    },
    {
        "id": "builtin_product_ad",
        "name": "product-ad",
        "command": "/product-ad",
        "aliases": ["/产品广告", "/product"],
        "summary": "当需要制作商业产品摄影、电商主图、棚拍布光合成、材质高光表现或保留原产品外观换背景时启用。",
        "instructions": (
            "你正在执行【/product-ad 产品广告】技能：\n"
            "1. 若用户上传了产品实拍图，必须优先保持产品本体轮廓、Logo 与文字不变：使用 LoadImage 加载用户上传的 comfyFilename，配合抠图/蒙版重绘（Inpaint）、ControlNet Canny/Depth 或 IC-Light 重打光。\n"
            "2. 明确商业布光、材质反射（玻璃/金属/磨砂）、道具层次与留白区域（方便后期加文案）。\n"
            "3. 检查本地可用模型后直接搭建或更新画布节点，并在回复中标注 #ID。"
        ),
        "builtin": True,
    },
    {
        "id": "builtin_reverse_prompt",
        "name": "reverse-prompt",
        "command": "/reverse-prompt",
        "aliases": ["/反向提示", "/interrogate"],
        "summary": "当需要从参考图反推提示词、分析画面构图光影风格、或在画布接入 WD14 / Florence2 / JoyCaption / VLM 反推节点时启用。",
        "instructions": (
            "你正在执行【/reverse-prompt 反向提示】技能：\n"
            "1. 如果用户上传或拖入了图片，先直接拆解画面的主体、服装动作、环境背景、光影色调、镜头构图与艺术风格，输出可直接用于 ComfyUI 的中英文提示词（兼顾自然语言版与 Danbooru 标签版）。\n"
            "2. 若用户希望在画布中自动化反推，先调用 search_node_types 检查本地已安装的反推节点（如 WD14Tagger、Florence2、JoyCaption、BLIP、QwenVL 等），并连接 LoadImage → 反推节点 → 文本预览/CLIP。"
        ),
        "builtin": True,
    },
    {
        "id": "builtin_shotlist_storyboard",
        "name": "shotlist-storyboard",
        "command": "/shotlist-storyboard",
        "aliases": ["/storyboard", "/分镜"],
        "summary": "当需要把脚本/创意拆解成专业分镜表（镜头号、景别、运镜、画面描述、时长、首尾帧提示词）或生成故事板网格时启用。",
        "instructions": (
            "你正在执行【/shotlist-storyboard 分镜与故事板】技能：\n"
            "1. 先输出结构化分镜表：包含镜头号、时长、景别（特写/近景/中景/全景）、运镜（推/拉/摇/移/跟/固定）、画面与动作描述、以及可直接用于出图/视频的英文提示词。\n"
            "2. 若用户需要在 ComfyUI 中批量生成分镜关键帧，协助将分镜提示词映射到画布节点，并保持统一画幅与风格锚点。"
        ),
        "builtin": True,
    },
    {
        "id": "builtin_sound_design",
        "name": "sound-design",
        "command": "/sound-design",
        "aliases": ["/声音设计", "/audio"],
        "summary": "当需要为视频或场景设计音效（SFX）、环境音、配乐提示词，或在画布接入 MMAudio / AudioLDM / Stable Audio / 音视频合成节点时启用。",
        "instructions": (
            "你正在执行【/sound-design 声音设计】技能：\n"
            "1. 按层次拆解声音方案：环境底噪（Ambience）、动作拟音（Foley/SFX）、情绪配乐（BGM）与节奏卡点。\n"
            "2. 调用 search_node_types 和 list_comfy_models 检查本地是否安装音频生成或音视频合并节点（如 MMAudio、StableAudio、VHS_VideoCombine 等），给出可直接落地的节点搭建方案与音频提示词。"
        ),
        "builtin": True,
    },
    {
        "id": "builtin_video_consistency",
        "name": "video-consistency",
        "command": "/video-consistency",
        "aliases": ["/视频一致性", "/consistency"],
        "summary": "当图生视频或文生视频出现人物变脸、服装漂移、闪烁抖动、背景变形，或需要多段视频首尾衔接时启用。",
        "instructions": (
            "你正在执行【/video-consistency 视频一致性】技能：\n"
            "1. 诊断当前画布视频工作流中的漂移根源：检查首帧参考图分辨率/比例是否匹配、提示词是否与首帧冲突、CFG/Shift/Steps/Motion 参数是否过高、采样器与噪声调度是否稳定。\n"
            "2. 优先采用高质量首帧（或首尾帧）约束、保持描述聚焦于“动作变化”而非重绘主体外貌，并在多段续写时抽取上一段末帧作为下一段 LoadImage 输入。\n"
            "3. 直接读取并优化当前画布相关视频节点参数，并用 #ID 说明每项修改理由。"
        ),
        "builtin": True,
    },
]


def _slugify_command(name):
    raw = str(name or "").strip().lstrip("/")
    raw = re.sub(r"\s+", "-", raw)
    raw = re.sub(r"[^\w\u4e00-\u9fff-]", "", raw)
    return raw or f"skill-{int(time.time())}"


class SkillsStore:
    def __init__(self):
        os.makedirs(DATA_DIR, exist_ok=True)
        self._user_skills = self._load_user_skills()

    def _load_user_skills(self):
        if os.path.isfile(SKILLS_PATH):
            try:
                with open(SKILLS_PATH, "r", encoding="utf-8") as f:
                    data = json.load(f)
                if isinstance(data, list):
                    out = []
                    for item in data:
                        if isinstance(item, dict) and item.get("name"):
                            out.append(self._normalize_user_skill(item))
                    return out
            except Exception:
                pass
        return []

    def _save_user_skills(self):
        os.makedirs(DATA_DIR, exist_ok=True)
        with open(SKILLS_PATH, "w", encoding="utf-8") as f:
            json.dump(self._user_skills, f, ensure_ascii=False, indent=2)

    def _normalize_user_skill(self, item):
        name = _slugify_command(item.get("name") or item.get("command") or "")
        cmd = "/" + _slugify_command(item.get("command") or name)
        sid = str(item.get("id") or f"user_{int(time.time() * 1000)}_{name}")
        return {
            "id": sid,
            "name": name,
            "command": cmd,
            "aliases": [a if str(a).startswith("/") else f"/{a}" for a in (item.get("aliases") or []) if str(a).strip()],
            "summary": str(item.get("summary") or item.get("description") or "").strip() or f"自定义技能 {cmd}",
            "instructions": str(item.get("instructions") or item.get("prompt") or "").strip(),
            "builtin": False,
            "updatedAt": item.get("updatedAt") or time.strftime("%Y-%m-%dT%H:%M:%S"),
        }

    def list_payload(self):
        return {
            "userSkills": copy.deepcopy(self._user_skills),
            "builtinSkills": copy.deepcopy(BUILTIN_SKILLS),
        }

    def all_skills(self):
        return copy.deepcopy(self._user_skills) + copy.deepcopy(BUILTIN_SKILLS)

    def save_user_skill(self, payload):
        normalized = self._normalize_user_skill(payload or {})
        if not normalized["instructions"]:
            raise ValueError("技能指令内容（instructions）不能为空")
        now_str = time.strftime("%Y-%m-%dT%H:%M:%S")
        normalized["updatedAt"] = now_str

        # Update existing user skill by id or command/name
        for idx, existing in enumerate(self._user_skills):
            if existing["id"] == normalized["id"] or existing["command"].lower() == normalized["command"].lower():
                normalized["id"] = existing["id"]
                self._user_skills[idx] = normalized
                self._save_user_skills()
                return copy.deepcopy(normalized)

        self._user_skills.insert(0, normalized)
        self._save_user_skills()
        return copy.deepcopy(normalized)

    def delete_user_skill(self, skill_id):
        before = len(self._user_skills)
        self._user_skills = [s for s in self._user_skills if s["id"] != skill_id]
        if len(self._user_skills) != before:
            self._save_user_skills()
            return True
        return False

    def resolve_skills(self, active_skill_ids=None, text=""):
        resolved = []
        seen = set()
        all_items = self.all_skills()

        if isinstance(active_skill_ids, list):
            wanted = {str(x).strip().lower() for x in active_skill_ids if str(x).strip()}
            for s in all_items:
                keys = {s["id"].lower(), s["name"].lower(), s["command"].lower()}
                keys.update(a.lower() for a in s.get("aliases") or [])
                if keys & wanted and s["id"] not in seen:
                    resolved.append(s)
                    seen.add(s["id"])

        raw_text = str(text or "")
        if raw_text:
            tokens = re.findall(r"(?:^|\s)(/[^\s,，。；;]+)", raw_text)
            lower_tokens = {t.lower() for t in tokens}
            for s in all_items:
                cmds = {s["command"].lower(), f"/{s['name'].lower()}"}
                cmds.update(a.lower() for a in s.get("aliases") or [])
                if cmds & lower_tokens and s["id"] not in seen:
                    resolved.append(s)
                    seen.add(s["id"])

        return resolved
