import copy
import json
import os

PLUGIN_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(PLUGIN_DIR, "data")
CONFIG_PATH = os.path.join(DATA_DIR, "config.json")

DEFAULT_PROMPT_MACROS = [
    {"name": "hd", "desc": "高清修复/放大", "text": "在当前画布后追加一套高清放大（Upscale / Hires Fix）管线，先检查我本地可用的放大模型"},
    {"name": "fix", "desc": "排查节点报错", "text": "读取当前画布的所有节点、参数和连线，帮我排查可能报错或缺失连线的地方并直接修复"},
    {"name": "opt", "desc": "优化提示词与采样", "text": "分析当前画布的提示词和 KSampler 参数，帮我优化成更高质量的参数组合并直接更新到节点上"},
]

DEFAULT_CONFIG = {
    "aiMode": "local",
    "effort": "medium",
    "contextLimit": 200000,
    "maxToolSteps": 24,
    "autoTranslateThought": True,
    "proxyUrl": "",
    "workspaceAccess": "readwrite",
    "modelSources": {
        "hfEndpoint": "https://huggingface.co",
        "hfToken": "",
        "civitaiApiKey": "",
        "customMirrors": [],
    },
    "downloader": {
        "mode": "auto",
        "gopeedApiUrl": "http://127.0.0.1:9999",
        "gopeedToken": "",
        "idmPath": "",
        "idmSilent": True,
        "aria2RpcUrl": "",
        "aria2Secret": "",
        "customCommand": "",
    },
    "promptMacros": DEFAULT_PROMPT_MACROS,
    "api": {
        "provider": "openai-compatible",
        "baseUrl": "",
        "apiKey": "",
        "model": "gpt-4o",
        "temperature": 0.3,
    },
    "localSubscription": {
        "engine": "agy",
        "protocol": "acp",
        "command": "agy",
        "model": "",
        "extraArgs": "",
        "relayHost": "127.0.0.1",
        "relayPort": 11434,
        "relayPath": "/v1",
        "relayApiKey": "",
        "relayModel": "",
    },
}


def deep_merge(base, patch):
    out = copy.deepcopy(base)
    if not isinstance(patch, dict):
        return out
    for k, v in patch.items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = deep_merge(out[k], v)
        elif v is not None:
            out[k] = copy.deepcopy(v)
    return out


class ConfigStore:
    def __init__(self):
        os.makedirs(DATA_DIR, exist_ok=True)
        self._config = self._load()

    def _load(self):
        if os.path.isfile(CONFIG_PATH):
            try:
                with open(CONFIG_PATH, "r", encoding="utf-8") as f:
                    return deep_merge(DEFAULT_CONFIG, json.load(f))
            except Exception:
                return copy.deepcopy(DEFAULT_CONFIG)

        cfg = copy.deepcopy(DEFAULT_CONFIG)
        self._save(cfg)
        return cfg

    def _save(self, cfg):
        os.makedirs(DATA_DIR, exist_ok=True)
        with open(CONFIG_PATH, "w", encoding="utf-8") as f:
            json.dump(cfg, f, ensure_ascii=False, indent=2)

    def get(self):
        return copy.deepcopy(self._config)

    def update(self, patch):
        self._config = deep_merge(self._config, patch)
        self._save(self._config)
        return self.get()


def resolve_relay_base_url(sub_cfg):
    host = (sub_cfg.get("relayHost") or "127.0.0.1").strip()
    port = str(sub_cfg.get("relayPort") or 11434).strip()
    path = (sub_cfg.get("relayPath") or "/v1").strip()
    if not path.startswith("/"):
        path = "/" + path
    return "".join(["http", "://", host, ":", port, path]).rstrip("/")
