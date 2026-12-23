import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

const API_PREFIX = "/comfyui_ai_chat";
const STORAGE_KEY = "comfyui_ai_chat_sessions_v1";

const ICONS = {
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  check: '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>',
  quote: '<svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
  bookmark: '<svg viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
  rerun: '<svg viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  fork: '<svg viewBox="0 0 24 24"><circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><path d="M6 9v6a3 3 0 0 0 3 3h6"/><path d="M18 9v6"/></svg>',
  retry: '<svg viewBox="0 0 24 24"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>',
  stats: '<svg viewBox="0 0 24 24"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  close: '<svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>',
  send: '<svg viewBox="0 0 24 24"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/></svg>'
};

const SLASH_COMMANDS = [
  { cmd: "/models", desc: "扫描本地可用 Checkpoint / LoRA / ControlNet", prompt: "帮我扫描当前 ComfyUI 本地安装的 Checkpoint、LoRA 和 ControlNet 模型" },
  { cmd: "/txt2img", desc: "在原生画布搭建标准文生图工作流", prompt: "先检查我本地真实存在的 Checkpoint 模型，然后在当前画布搭建一套标准文生图工作流" },
  { cmd: "/explain", desc: "分析当前画布工作流与可优化点", prompt: "读取并分析当前 ComfyUI 画布上的工作流结构和关键参数，告诉我有没有可以优化的地方" },
  { cmd: "/run", desc: "直接提交当前画布工作流开始生图", prompt: "帮我直接提交当前画布工作流到 ComfyUI 队列开始出图" },
  { cmd: "/compact", desc: "压缩当前会话上下文，释放窗口占用", action: "compact" }
];

const state = {
  open: false,
  config: null,
  localClis: {},
  sessions: [],
  activeSessionId: null,
  isSending: false,
  abortController: null,
  liveSpeed: null,
  bookmarksOnly: false,
  findOpen: false,
  findQuery: "",
  activePopover: null,
  suggestItems: [],
  suggestIndex: 0,
  modelsByKey: {},
  modelsLoading: false,
  modelsNote: ""
};

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatTime(iso) {
  const d = iso ? new Date(iso) : new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${mm}/${dd} ${hh}:${mi}`;
}

function formatDurationSec(ms) {
  const sec = Math.max(1, Math.round((ms || 0) / 1000));
  if (sec < 60) return `${sec} 秒`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m} 分 ${s} 秒`;
}

function formatTokens(n) {
  const v = Number(n || 0);
  if (v >= 1000000) return `${(v / 1000000).toFixed(1)}M`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
  return String(v);
}

function renderMarkdown(raw, highlightQuery = "") {
  const escaped = escapeHtml(raw || "");
  const blocks = [];
  const withBlocks = escaped.replace(/```([\w-]*)[\r\n]([\s\S]*?)```/g, (_, _lang, code) => {
    const idx = blocks.length;
    blocks.push(`<pre><code>${code.trim()}</code></pre>`);
    return `@@CB_${idx}@@`;
  });

  const linkifyNodeIds = (html) => {
    const withCodeChips = html.replace(
      /<code>#(\d{1,5})<\/code>/g,
      '<button class="af-node-link" data-focus-node="$1">#$1</button>'
    );
    return withCodeChips
      .split(/(<[^>]+>)/g)
      .map((part) => {
        if (!part || part.startsWith("<")) return part;
        return part.replace(
          /(^|[^&\w])#(\d{1,5})(?![0-9a-fA-F])/g,
          '$1<button class="af-node-link" data-focus-node="$2">#$2</button>'
        );
      })
      .join("");
  };

  const fmtInline = (s) => {
    let out = s
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = linkifyNodeIds(out);
    if (highlightQuery && highlightQuery.trim()) {
      const q = highlightQuery.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      out = out
        .split(/(<[^>]+>)/g)
        .map((part) => (part.startsWith("<") ? part : part.replace(new RegExp(`(${q})`, "gi"), '<mark class="af-find-hit">$1</mark>')))
        .join("");
    }
    return out;
  };

  const lines = withBlocks.split(/\r?\n/);
  const out = [];
  let listType = null;
  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const line of lines) {
    const t = line.trim();
    if (/^@@CB_(\d+)@@$/.test(t)) {
      closeList();
      out.push(blocks[Number(t.match(/^@@CB_(\d+)@@$/)[1])]);
    } else if (/^\d+\.\s+/.test(t)) {
      if (listType !== "ol") {
        closeList();
        out.push("<ol>");
        listType = "ol";
      }
      out.push(`<li>${fmtInline(t.replace(/^\d+\.\s+/, ""))}</li>`);
    } else if (/^[-*]\s+/.test(t)) {
      if (listType !== "ul") {
        closeList();
        out.push("<ul>");
        listType = "ul";
      }
      out.push(`<li>${fmtInline(t.replace(/^[-*]\s+/, ""))}</li>`);
    } else if (!t) {
      closeList();
    } else {
      closeList();
      out.push(`<p>${fmtInline(line)}</p>`);
    }
  }
  closeList();
  return out.join("") || "<p></p>";
}

// =========================
// 1. Native ComfyUI Graph Bridge
// =========================
function getLiveGraphSnapshot() {
  const g = app.graph;
  if (!g || !Array.isArray(g._nodes)) return { node_count: 0, nodes: [], links: [] };
  const nodes = g._nodes.map((n) => {
    const widgets = {};
    if (Array.isArray(n.widgets)) {
      for (const w of n.widgets) {
        if (!w || !w.name) continue;
        let v = w.value;
        if (typeof v === "string" && v.length > 160) v = v.slice(0, 160) + "...";
        widgets[w.name] = v;
      }
    }
    return {
      id: n.id,
      type: n.type,
      title: n.title || n.type,
      pos: Array.isArray(n.pos) ? [Math.round(n.pos[0]), Math.round(n.pos[1])] : [0, 0],
      widgets,
      inputs: (n.inputs || []).map((inp, idx) => ({ idx, name: inp.name, type: inp.type, linked: inp.link != null })),
      outputs: (n.outputs || []).map((out, idx) => ({ idx, name: out.name, type: out.type }))
    };
  });
  const links = Object.values(g.links || {})
    .filter(Boolean)
    .map((l) => ({ from_node: l.origin_id, from_slot: l.origin_slot, to_node: l.target_id, to_slot: l.target_slot, type: l.type }));
  return { node_count: nodes.length, nodes, links };
}

function focusNodeOnCanvas(nodeId) {
  const idNum = Number(nodeId);
  if (!Number.isFinite(idNum)) return;
  const activeGraph = app.canvas?.graph || app.graph;
  const rootGraph = app.graph;

  let targetGraph = activeGraph;
  let node = activeGraph?.getNodeById?.(idNum) || null;

  if (!node && rootGraph && rootGraph !== activeGraph) {
    node = rootGraph.getNodeById?.(idNum) || null;
    if (node) targetGraph = rootGraph;
  }

  if (!node && rootGraph?.subgraphs) {
    const subs = rootGraph.subgraphs instanceof Map
      ? Array.from(rootGraph.subgraphs.values())
      : Object.values(rootGraph.subgraphs || {});
    for (const sg of subs) {
      const hit = sg?.getNodeById?.(idNum);
      if (hit) {
        node = hit;
        targetGraph = sg;
        break;
      }
    }
  }

  if (!node || !targetGraph) return;
  try {
    if (app.canvas && app.canvas.graph !== targetGraph && typeof app.canvas.setGraph === "function") {
      app.canvas.setGraph(targetGraph);
    }
    app.canvas?.selectNode?.(node, false);
    app.canvas?.centerOnNode?.(node);
    targetGraph.setDirtyCanvas?.(true, true);
  } catch {
    // ignore
  }
}

function applyNodeWidgets(node, widgetsMap) {
  if (!node || !widgetsMap || typeof widgetsMap !== "object" || !Array.isArray(node.widgets)) return [];
  const updated = [];
  for (const [k, v] of Object.entries(widgetsMap)) {
    const w = node.widgets.find((item) => item && (item.name === k || String(item.name).toLowerCase() === String(k).toLowerCase()));
    if (w) {
      w.value = v;
      if (typeof w.callback === "function") {
        try {
          w.callback(v, app.canvas, node, node.pos, null);
        } catch {
          // ignore
        }
      }
      updated.push(w.name);
    }
  }
  return updated;
}

function createNativeNode(classType, { title, widgets, x, y } = {}) {
  const LG = window.LiteGraph;
  if (!LG) throw new Error("未检测到 LiteGraph 实例");
  const node = LG.createNode(classType);
  if (!node) throw new Error(`ComfyUI 中未找到节点类型: ${classType}`);
  if (title) node.title = title;
  if (typeof x === "number" && typeof y === "number") {
    node.pos = [x, y];
  } else {
    const existing = app.graph?._nodes || [];
    if (existing.length) {
      const last = existing[existing.length - 1];
      node.pos = [(last.pos?.[0] || 80) + 320, last.pos?.[1] || 120];
    } else {
      node.pos = [120, 140];
    }
  }
  app.graph.add(node);
  const updatedWidgets = applyNodeWidgets(node, widgets);
  app.graph.setDirtyCanvas(true, true);
  focusNodeOnCanvas(node.id);
  return { node, updatedWidgets };
}

function connectNativeNodes(fromNodeId, fromSlot, toNodeId, toInput) {
  const g = app.graph;
  const src = g.getNodeById(Number(fromNodeId));
  const dst = g.getNodeById(Number(toNodeId));
  if (!src) throw new Error(`源节点 #${fromNodeId} 不存在`);
  if (!dst) throw new Error(`目标节点 #${toNodeId} 不存在`);

  let outIdx = 0;
  if (typeof fromSlot === "number") outIdx = fromSlot;
  else if (typeof fromSlot === "string" && /^\d+$/.test(fromSlot)) outIdx = Number(fromSlot);
  else if (typeof fromSlot === "string") {
    const found = (src.outputs || []).findIndex((o) => o.name?.toLowerCase() === fromSlot.toLowerCase());
    outIdx = found >= 0 ? found : 0;
  }

  let inIdx = -1;
  if (typeof toInput === "number") inIdx = toInput;
  else if (typeof toInput === "string" && /^\d+$/.test(toInput)) inIdx = Number(toInput);
  else if (typeof toInput === "string") {
    inIdx = (dst.inputs || []).findIndex((i) => i.name?.toLowerCase() === toInput.toLowerCase());
  }
  if (inIdx < 0) throw new Error(`目标节点 #${toNodeId} (${dst.type}) 未找到输入端口 "${toInput}"`);
  src.connect(outIdx, dst, inIdx);
  g.setDirtyCanvas(true, true);
  return { ok: true, from_node: src.id, from_slot: outIdx, to_node: dst.id, to_slot: inIdx };
}

async function executeNativeGraphTool(name, args = {}) {
  const g = app.graph;
  if (!g) return { ok: false, error: "ComfyUI 原生画布尚未初始化" };
  try {
    if (name === "get_graph_summary") return { ok: true, ...getLiveGraphSnapshot() };
    if (name === "clear_canvas") {
      g.clear();
      g.setDirtyCanvas(true, true);
      return { ok: true, message: "原生画布已清空" };
    }
    if (name === "add_node") {
      const { node, updatedWidgets } = createNativeNode(args.class_type, args);
      return { ok: true, node_id: node.id, class_type: node.type, title: node.title, updated_widgets: updatedWidgets };
    }
    if (name === "update_node") {
      const node = g.getNodeById(Number(args.node_id));
      if (!node) return { ok: false, error: `未找到节点 #${args.node_id}` };
      if (args.title) node.title = args.title;
      const updatedWidgets = applyNodeWidgets(node, args.widgets);
      g.setDirtyCanvas(true, true);
      focusNodeOnCanvas(node.id);
      return { ok: true, node_id: node.id, updated_widgets: updatedWidgets };
    }
    if (name === "connect_nodes") {
      return connectNativeNodes(args.from_node, args.from_slot ?? 0, args.to_node, args.to_input);
    }
    if (name === "remove_node") {
      const node = g.getNodeById(Number(args.node_id));
      if (!node) return { ok: false, error: `未找到节点 #${args.node_id}` };
      g.remove(node);
      g.setDirtyCanvas(true, true);
      return { ok: true, removed_node_id: Number(args.node_id) };
    }
    if (name === "load_template_workflow") {
      g.clear();
      const tpl = args.template || "txt2img";
      const ckpt = createNativeNode("CheckpointLoaderSimple", {
        title: "主模型加载",
        widgets: args.ckpt_name ? { ckpt_name: args.ckpt_name } : {},
        x: 80,
        y: 160
      }).node;
      let modelSrc = ckpt;
      let clipSrc = ckpt;
      let clipSlot = 1;
      if (tpl === "txt2img_lora") {
        const lora = createNativeNode("LoraLoader", {
          title: "LoRA 加载",
          widgets: args.lora_name ? { lora_name: args.lora_name } : {},
          x: 420,
          y: 120
        }).node;
        ckpt.connect(0, lora, 0);
        ckpt.connect(1, lora, 1);
        modelSrc = lora;
        clipSrc = lora;
        clipSlot = 1;
      }
      const pos = createNativeNode("CLIPTextEncode", {
        title: "正向提示词",
        widgets: { text: args.positive || "masterpiece, best quality, detailed illustration" },
        x: 440,
        y: 300
      }).node;
      const neg = createNativeNode("CLIPTextEncode", {
        title: "负向提示词",
        widgets: { text: args.negative || "worst quality, low quality, blurry, watermark" },
        x: 440,
        y: 500
      }).node;
      const lat = createNativeNode("EmptyLatentImage", {
        title: "画布尺寸",
        widgets: { width: args.width || 1024, height: args.height || 1024, batch_size: 1 },
        x: 440,
        y: 700
      }).node;
      const ks = createNativeNode("KSampler", {
        title: "K采样器",
        widgets: { steps: args.steps || 25, cfg: args.cfg || 7 },
        x: 840,
        y: 260
      }).node;
      const dec = createNativeNode("VAEDecode", { title: "VAE 解码", x: 1200, y: 260 }).node;
      const save = createNativeNode("SaveImage", { title: "保存图片", x: 1460, y: 260 }).node;

      clipSrc.connect(clipSlot, pos, 0);
      clipSrc.connect(clipSlot, neg, 0);
      modelSrc.connect(0, ks, 0);
      pos.connect(0, ks, 1);
      neg.connect(0, ks, 2);
      lat.connect(0, ks, 3);
      ks.connect(0, dec, 0);
      ckpt.connect(2, dec, 1);
      dec.connect(0, save, 0);
      g.setDirtyCanvas(true, true);
      return { ok: true, template: tpl, node_count: g._nodes.length };
    }
    if (name === "queue_prompt") {
      await app.queuePrompt(0, 1);
      return { ok: true, message: "已提交 ComfyUI 生图队列" };
    }
    if (name === "interrupt_execution") {
      await api.fetchApi("/interrupt", { method: "POST" });
      return { ok: true, message: "已发送中断请求" };
    }
    return { ok: false, error: `未知画布工具: ${name}` };
  } catch (err) {
    return { ok: false, error: err?.message || String(err) };
  }
}

// =========================
// 2. Session Storage
// =========================
function createSession(title = "新对话", seedMessages = []) {
  return {
    id: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title,
    updatedAt: new Date().toISOString(),
    messages: seedMessages,
    lastMetrics: null
  };
}

function loadSessions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.sessions) && parsed.sessions.length) {
        state.sessions = parsed.sessions;
        state.activeSessionId = parsed.activeSessionId || parsed.sessions[0].id;
        return;
      }
    }
  } catch {
    // ignore
  }
  const first = createSession("新对话");
  state.sessions = [first];
  state.activeSessionId = first.id;
}

function saveSessions() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ sessions: state.sessions.slice(0, 40), activeSessionId: state.activeSessionId })
    );
  } catch {
    // ignore
  }
}

function getActiveSession() {
  let s = state.sessions.find((x) => x.id === state.activeSessionId);
  if (!s) {
    s = createSession("新对话");
    state.sessions.unshift(s);
    state.activeSessionId = s.id;
  }
  return s;
}

function getAllSessionOutputs(session) {
  const list = [];
  for (const m of session.messages || []) {
    if (Array.isArray(m.outputs)) {
      for (const o of m.outputs) list.push(o);
    }
  }
  return list;
}

// =========================
// 3. UI Rendering & DOM
// =========================
let dom = {};

function injectStylesheet() {
  if (document.getElementById("af-t3-styles")) return;
  const link = document.createElement("link");
  link.id = "af-t3-styles";
  link.rel = "stylesheet";
  link.href = new URL("./styles.css", import.meta.url).href;
  document.head.appendChild(link);
}

function buildUI() {
  injectStylesheet();

  const fab = document.createElement("button");
  fab.id = "af-floating-btn";
  fab.innerHTML = `<span class="af-spark">✦</span><span>AI 助手</span>`;
  fab.title = "打开 ComfyUI AI 助手 (Ctrl+Shift+A)";
  fab.onclick = () => toggleDrawer();
  document.body.appendChild(fab);

  const drawer = document.createElement("aside");
  drawer.id = "af-drawer";
  drawer.innerHTML = `
    <div id="af-resize-handle" title="拖拽调整宽度"></div>
    <header class="af-header">
      <div class="af-header-left">
        <select id="af-session-select" class="af-session-select"></select>
        <button id="af-outputs-badge" class="af-pill-badge" style="display:none;" title="查看本会话产出"></button>
      </div>
      <div class="af-header-actions">
        <button id="af-bookmark-filter" class="af-icon-btn" title="仅看书签消息">${ICONS.bookmark}</button>
        <button id="af-find-btn" class="af-icon-btn" title="会话内查找 (Ctrl+F)">${ICONS.search}</button>
        <button id="af-new-session" class="af-icon-btn" title="新建对话">${ICONS.plus}</button>
        <button id="af-delete-session" class="af-icon-btn" title="删除当前对话">${ICONS.trash}</button>
        <button id="af-open-settings" class="af-icon-btn" title="设置">${ICONS.settings}</button>
        <button id="af-close-drawer" class="af-icon-btn" title="收起侧边栏">${ICONS.close}</button>
      </div>
    </header>
    <div id="af-find-bar" class="af-find-bar">
      <input id="af-find-input" type="text" placeholder="在当前对话中查找..." />
      <span id="af-find-count" class="af-find-count"></span>
      <button id="af-find-close" class="af-icon-btn">${ICONS.close}</button>
    </div>
    <div id="af-messages" class="af-messages"></div>
    <div class="af-composer-wrap">
      <div id="af-suggest-menu" class="af-suggest-menu"></div>
      <div class="af-composer-box">
        <textarea id="af-input" rows="2" placeholder="想问什么都可以。@ 引用画布节点，/ 输入命令，; 快捷提示词"></textarea>
        <div class="af-composer-footer">
          <div class="af-composer-left">
            <button class="af-act-btn" id="af-trigger-at" title="引用画布节点 (@)">@</button>
            <button class="af-act-btn" id="af-trigger-macro" title="快捷提示词 (;)">;</button>
            <button class="af-act-btn" id="af-trigger-slash" title="内置命令 (/)">/</button>
          </div>
          <div class="af-composer-right">
            <button id="af-model-pill" class="af-model-pill" title="切换引擎、模型与推理强度">
              <span id="af-model-pill-label">AGY · Medium</span>
              <span style="opacity:0.6">▾</span>
            </button>
            <button id="af-ring-btn" class="af-ring-btn" title="上下文占用与一键压缩">
              <svg class="af-ring-svg" viewBox="0 0 20 20">
                <circle cx="10" cy="10" r="7.5" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="2.2"/>
                <circle id="af-ring-arc" cx="10" cy="10" r="7.5" fill="none" stroke="#9898a6" stroke-width="2.2" stroke-dasharray="47.12" stroke-dashoffset="47.12" stroke-linecap="round"/>
              </svg>
              <span id="af-ring-pct">0%</span>
            </button>
            <button id="af-speed-pill" class="af-speed-pill" style="display:none;" title="输出速度与耗时明细"></button>
            <button id="af-send-btn" class="af-send-btn" title="发送 (Enter)">${ICONS.send}</button>
          </div>
          <div id="af-composer-popover-slot"></div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(drawer);

  const backdrop = document.createElement("div");
  backdrop.id = "af-settings-backdrop";
  backdrop.innerHTML = `
    <div class="af-settings-modal">
      <h3>ComfyUI AI Chat 设置</h3>
      <div class="af-field">
        <label>运行模式</label>
        <select id="af-set-mode">
          <option value="local">本地订阅 CLI / 本地反代</option>
          <option value="api">云端 API Key（OpenAI 兼容 / Anthropic）</option>
        </select>
      </div>
      <div id="af-set-local-group">
        <div class="af-field">
          <label>本地订阅引擎</label>
          <select id="af-set-engine">
            <option value="agy">Antigravity (agy · 默认 ACP 实时思考流)</option>
            <option value="codex">OpenAI Codex CLI (codex exec --json)</option>
            <option value="claude">Claude Code CLI (claude stream-json)</option>
            <option value="gemini">Gemini CLI (gemini)</option>
            <option value="local-relay">本地中转 / Ollama (OpenAI 兼容)</option>
          </select>
        </div>
        <div class="af-field">
          <label>AGY 协议模式</label>
          <select id="af-set-protocol">
            <option value="acp">ACP 协议（推荐 · 实时思考流 + 实时打字机，失败自动回退）</option>
            <option value="stream-json">Headless stream-json 常驻进程</option>
          </select>
        </div>
        <div class="af-field">
          <label>CLI 命令路径（默认 agy / codex / claude）</label>
          <input id="af-set-cmd" type="text" placeholder="agy" />
        </div>
        <div class="af-field">
          <label>指定模型（可拉取后下拉选择，也可手动输入，留空使用订阅默认）</label>
          <div class="af-input-row">
            <select id="af-set-local-model-select"><option value="">订阅默认模型</option></select>
            <button id="af-set-local-fetch" type="button" class="af-fetch-btn">拉取模型</button>
          </div>
          <input id="af-set-local-model" type="text" placeholder="选择上方模型或手动输入模型 ID（留空为默认）" />
          <div id="af-set-local-model-hint" class="af-field-hint"></div>
        </div>
        <div class="af-field">
          <label>代理地址（可选，如本机代理，自动排除 localhost）</label>
          <input id="af-set-proxy" type="text" placeholder="留空继承系统环境" />
        </div>
      </div>
      <div id="af-set-api-group" style="display:none;">
        <div class="af-field">
          <label>API 提供商</label>
          <select id="af-set-api-provider">
            <option value="openai-compatible">OpenAI 兼容接口（流式）</option>
            <option value="anthropic">Anthropic Claude 接口（流式）</option>
          </select>
        </div>
        <div class="af-field">
          <label>Base URL</label>
          <input id="af-set-api-url" type="text" />
        </div>
        <div class="af-field">
          <label>API Key</label>
          <input id="af-set-api-key" type="password" />
        </div>
        <div class="af-field">
          <label>模型名称（可一键拉取接口可用模型）</label>
          <div class="af-input-row">
            <select id="af-set-api-model-select"><option value="">从已拉取列表选择...</option></select>
            <button id="af-set-api-fetch" type="button" class="af-fetch-btn">拉取模型</button>
          </div>
          <input id="af-set-api-model" type="text" placeholder="gpt-4o" />
          <div id="af-set-api-model-hint" class="af-field-hint"></div>
        </div>
      </div>
      <div class="af-field">
        <label>推理强度（Effort）</label>
        <select id="af-set-effort">
          <option value="low">Low（更快）</option>
          <option value="medium">Medium（均衡）</option>
          <option value="high">High（深度思考）</option>
          <option value="max">Max（极限推理）</option>
        </select>
      </div>
      <div class="af-field">
        <label>上下文窗口上限（用于计算圆环百分比）</label>
        <input id="af-set-ctx-limit" type="number" value="200000" />
      </div>
      <div class="af-settings-footer">
        <button id="af-set-cancel" class="af-btn-secondary">取消</button>
        <button id="af-set-save" class="af-btn-primary">保存配置</button>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  dom = {
    fab,
    drawer,
    resizeHandle: drawer.querySelector("#af-resize-handle"),
    sessionSelect: drawer.querySelector("#af-session-select"),
    outputsBadge: drawer.querySelector("#af-outputs-badge"),
    bookmarkFilter: drawer.querySelector("#af-bookmark-filter"),
    findBtn: drawer.querySelector("#af-find-btn"),
    newSession: drawer.querySelector("#af-new-session"),
    deleteSession: drawer.querySelector("#af-delete-session"),
    openSettings: drawer.querySelector("#af-open-settings"),
    closeDrawer: drawer.querySelector("#af-close-drawer"),
    findBar: drawer.querySelector("#af-find-bar"),
    findInput: drawer.querySelector("#af-find-input"),
    findCount: drawer.querySelector("#af-find-count"),
    findClose: drawer.querySelector("#af-find-close"),
    messages: drawer.querySelector("#af-messages"),
    suggestMenu: drawer.querySelector("#af-suggest-menu"),
    input: drawer.querySelector("#af-input"),
    triggerAt: drawer.querySelector("#af-trigger-at"),
    triggerMacro: drawer.querySelector("#af-trigger-macro"),
    triggerSlash: drawer.querySelector("#af-trigger-slash"),
    modelPill: drawer.querySelector("#af-model-pill"),
    modelPillLabel: drawer.querySelector("#af-model-pill-label"),
    ringBtn: drawer.querySelector("#af-ring-btn"),
    ringArc: drawer.querySelector("#af-ring-arc"),
    ringPct: drawer.querySelector("#af-ring-pct"),
    speedPill: drawer.querySelector("#af-speed-pill"),
    sendBtn: drawer.querySelector("#af-send-btn"),
    popoverSlot: drawer.querySelector("#af-composer-popover-slot"),
    backdrop
  };

  bindEvents();
}

function toggleDrawer(force) {
  state.open = typeof force === "boolean" ? force : !state.open;
  dom.drawer.classList.toggle("open", state.open);
  dom.fab.style.display = state.open ? "none" : "inline-flex";
  if (state.open) {
    renderAll();
    setTimeout(() => dom.input.focus(), 50);
  }
}

function updateComposerFooter() {
  const cfg = state.config || {};
  const mode = cfg.aiMode || "local";
  const effort = (cfg.effort || "medium").replace(/^./, (c) => c.toUpperCase());
  if (mode === "local") {
    const sub = cfg.localSubscription || {};
    const eng = (sub.engine || "agy").toUpperCase();
    const m = sub.model ? sub.model : eng;
    dom.modelPillLabel.textContent = `${m} · ${effort}`;
  } else {
    const m = cfg.api?.model || "API";
    dom.modelPillLabel.textContent = `${m} · ${effort}`;
  }

  const session = getActiveSession();
  const lm = session.lastMetrics;
  const pct = lm?.contextPercent || 0;
  const circ = 47.12;
  const offset = circ * (1 - Math.min(100, Math.max(0, pct)) / 100);
  dom.ringArc.setAttribute("stroke-dashoffset", offset.toFixed(2));
  const color = pct >= 90 ? "#f87171" : pct >= 80 ? "#fbbf24" : "#9898a6";
  dom.ringArc.setAttribute("stroke", color);
  dom.ringPct.textContent = `${pct}%`;

  const isCompact = dom.drawer.offsetWidth > 0 && dom.drawer.offsetWidth < 460;
  dom.ringPct.style.display = isCompact ? "none" : "inline";

  const spd = state.isSending ? state.liveSpeed : lm?.tokPerSec;
  if (spd && !isCompact) {
    dom.speedPill.style.display = "inline-block";
    dom.speedPill.textContent = `约 ${spd} tok/s`;
  } else {
    dom.speedPill.style.display = "none";
  }

  dom.sendBtn.classList.toggle("stop", state.isSending);
  dom.sendBtn.innerHTML = state.isSending ? ICONS.stop : ICONS.send;
  dom.sendBtn.title = state.isSending ? "停止生成" : "发送 (Enter)";
}

function renderSessionSelect() {
  const active = getActiveSession();
  dom.sessionSelect.innerHTML = state.sessions
    .map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === active.id ? "selected" : ""}>${escapeHtml(s.title)} (${s.messages.length})</option>`)
    .join("");

  const outputs = getAllSessionOutputs(active);
  if (outputs.length > 0) {
    dom.outputsBadge.style.display = "inline-flex";
    dom.outputsBadge.textContent = `产出 ${outputs.length}`;
  } else {
    dom.outputsBadge.style.display = "none";
  }
  dom.bookmarkFilter.classList.toggle("active", state.bookmarksOnly);
}

function renderMessages() {
  const session = getActiveSession();
  let msgs = session.messages || [];
  if (state.bookmarksOnly) {
    msgs = msgs.filter((m) => m.bookmarked);
  }

  if (!msgs.length) {
    dom.messages.innerHTML = `
      <div class="af-empty-state">
        <div class="af-empty-title">${state.bookmarksOnly ? "暂无书签消息" : "ComfyUI AI 助手"}</div>
        <div>直接对话操控当前原生画布节点，支持本地订阅 ACP 实时思考流、/ 命令、@ 引用节点与 ; 快捷提示词。</div>
        ${
          state.bookmarksOnly
            ? ""
            : `<div class="af-empty-chips">
                <button class="af-empty-chip" data-quick="/models">扫描本地模型</button>
                <button class="af-empty-chip" data-quick="/explain">分析当前画布</button>
                <button class="af-empty-chip" data-quick="/txt2img">搭建文生图</button>
              </div>`
        }
      </div>
    `;
    dom.findCount.textContent = "";
    return;
  }

  const q = state.findOpen ? state.findQuery : "";
  let totalHits = 0;
  if (q.trim()) {
    const rx = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    for (const m of msgs) totalHits += ((m.content || "").match(rx) || []).length;
    dom.findCount.textContent = `${totalHits} 处`;
  } else {
    dom.findCount.textContent = "";
  }

  dom.messages.innerHTML = msgs
    .map((m) => {
      if (m.role === "user") {
        return `
          <div class="af-turn-user ${m.bookmarked ? "bookmarked" : ""}" data-msg-id="${escapeHtml(m.id)}">
            <div class="af-user-bubble">${escapeHtml(m.content || "")}</div>
            <div class="af-msg-actions right">
              <span class="af-msg-time">${formatTime(m.createdAt)}</span>
              <button class="af-act-btn" data-act="copy" data-id="${m.id}" title="复制">${ICONS.copy}</button>
              <button class="af-act-btn" data-act="quote" data-id="${m.id}" title="引用到输入框">${ICONS.quote}</button>
              <button class="af-act-btn ${m.bookmarked ? "active" : ""}" data-act="bookmark" data-id="${m.id}" title="书签">${ICONS.bookmark}</button>
              <button class="af-act-btn" data-act="rerun" data-id="${m.id}" title="重新运行此指令">${ICONS.rerun}</button>
            </div>
          </div>
        `;
      }

      const hasWork = m.streaming || Boolean(m.thinking) || (Array.isArray(m.steps) && m.steps.length > 0);
      const workExpanded = m.workExpanded ?? Boolean(m.streaming);
      const elapsedLabel = m.streaming
        ? `工作中 · ${(((Date.now() - (m.startedAt || Date.now())) / 1000).toFixed(1))} 秒`
        : `工作了 ${formatDurationSec(m.metrics?.elapsedMs || m.elapsedMs || 1000)}`;

      const stepsHtml = (m.steps || [])
        .map((st) => {
          const stClass = st.running ? "running" : st.ok ? "ok" : "err";
          const stText = st.running ? "执行中..." : st.ok ? "✓" : "✕";
          const clickable = st.targetNodeId != null ? `clickable" data-focus-node="${st.targetNodeId}` : "";
          return `<div class="af-step-row ${clickable}"><span>${escapeHtml(st.label || st.tool)}</span><span class="af-step-status ${stClass}">${stText}</span></div>`;
        })
        .join("");

      const outputs = Array.isArray(m.outputs) ? m.outputs : [];
      const outputsHtml =
        outputs.length > 0
          ? `
            <div class="af-outputs-card">
              <div class="af-outputs-title">产出 ${outputs.length}</div>
              ${outputs
                .map(
                  (o, idx) => `
                  <div class="af-output-item" ${o.nodeId != null ? `data-focus-node="${o.nodeId}"` : ""} data-output-idx="${idx}">
                    <div class="af-output-item-left">
                      <span class="af-output-icon">${o.kind === "workflow" ? "WF" : o.kind === "queue" ? "▶" : "N#"}</span>
                      <span class="af-output-name">${escapeHtml(o.title)}</span>
                      <span class="af-output-sub">${escapeHtml(o.subtitle || "")}</span>
                    </div>
                  </div>
                `
                )
                .join("")}
            </div>
          `
          : "";

      const statsOpen = state.activePopover === `stats:${m.id}`;
      const statsPop = statsOpen ? renderStatsPopover(m) : "";

      return `
        <div class="af-turn-assistant ${m.bookmarked ? "bookmarked" : ""}" data-msg-id="${escapeHtml(m.id)}">
          ${
            hasWork
              ? `
                <div class="af-work-block ${workExpanded ? "expanded" : ""}">
                  <button class="af-work-toggle" data-act="toggle-work" data-id="${m.id}">
                    ${m.streaming ? '<span class="af-work-dot"></span>' : ""}
                    <span class="af-work-label">${escapeHtml(elapsedLabel)}</span>
                    <span class="af-work-chevron">›</span>
                  </button>
                  <div class="af-work-divider"></div>
                  <div class="af-work-body">
                    ${m.thinking ? `<div class="af-thought-text">${escapeHtml(m.thinking)}</div>` : ""}
                    ${stepsHtml ? `<div class="af-step-list">${stepsHtml}</div>` : ""}
                  </div>
                </div>
              `
              : ""
          }
          ${m.content ? `<div class="af-assistant-body">${renderMarkdown(m.content, q)}</div>` : ""}
          ${outputsHtml}
          ${
            m.streaming
              ? ""
              : `
                <div class="af-msg-actions left">
                  <button class="af-act-btn" data-act="copy" data-id="${m.id}" title="复制回复">${ICONS.copy}</button>
                  <button class="af-act-btn" data-act="fork" data-id="${m.id}" title="从此处分支新对话">${ICONS.fork}</button>
                  <button class="af-act-btn" data-act="retry" data-id="${m.id}" title="重新生成">${ICONS.retry}</button>
                  <button class="af-act-btn ${m.bookmarked ? "active" : ""}" data-act="bookmark" data-id="${m.id}" title="书签">${ICONS.bookmark}</button>
                  <span class="af-msg-time">${formatTime(m.createdAt)}</span>
                  <button class="af-act-btn" data-act="stats" data-id="${m.id}" title="耗时与 Token 统计">${ICONS.stats}<span style="font-size:10px">▾</span></button>
                  ${statsPop}
                </div>
              `
          }
        </div>
      `;
    })
    .join("");
}

function renderStatsPopover(msg) {
  const mt = msg.metrics || {};
  return `
    <div class="af-popover" style="bottom: calc(100% + 6px); left: 0;">
      <div class="af-pop-title">本轮统计</div>
      <div class="af-pop-row"><span>引擎协议</span><strong>${escapeHtml(mt.protocol || "—")}</strong></div>
      <div class="af-pop-row"><span>模型 / 强度</span><strong>${escapeHtml(mt.model || "默认")} · ${escapeHtml(mt.effort || "medium")}</strong></div>
      <div class="af-pop-row"><span>总耗时</span><strong>${formatDurationSec(mt.elapsedMs || msg.elapsedMs || 0)}</strong></div>
      ${mt.ttftMs ? `<div class="af-pop-row"><span>首字延迟</span><strong>${(mt.ttftMs / 1000).toFixed(2)}s</strong></div>` : ""}
      ${mt.tokPerSec ? `<div class="af-pop-row"><span>生成速度</span><strong>约 ${mt.tokPerSec} tok/s</strong></div>` : ""}
      <div class="af-pop-row"><span>输入 / 输出</span><strong>${formatTokens(mt.inputTokens)} / ${formatTokens(mt.outputTokens)}${mt.estimated ? " (估)" : ""}</strong></div>
      ${mt.thinkingTokens ? `<div class="af-pop-row"><span>思考 Tokens</span><strong>${formatTokens(mt.thinkingTokens)}</strong></div>` : ""}
      ${mt.cacheHitRate != null ? `<div class="af-pop-row"><span>缓存命中</span><strong>${mt.cacheHitRate}%</strong></div>` : ""}
    </div>
  `;
}

function getModelCacheKey(mode, engine) {
  return mode === "api" ? "api" : `local:${engine || "agy"}`;
}

async function fetchModelsFor(params, forceRefresh = false) {
  const key = getModelCacheKey(params.mode, params.engine);
  if (!forceRefresh && Array.isArray(state.modelsByKey[key]) && state.modelsByKey[key].length) {
    return { ok: true, models: state.modelsByKey[key], cached: true };
  }
  state.modelsLoading = true;
  state.modelsNote = "正在拉取模型列表...";
  if (state.activePopover === "model") renderComposerPopover();
  try {
    const r = await api.fetchApi(`${API_PREFIX}/models`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...params, refresh: forceRefresh })
    });
    const data = await r.json();
    if (Array.isArray(data.models)) {
      state.modelsByKey[key] = data.models;
    }
    state.modelsNote = data.error || data.note || (data.models?.length ? `已加载 ${data.models.length} 个模型` : "暂无可选模型");
    return data;
  } catch (err) {
    state.modelsNote = `拉取失败: ${err?.message || err}`;
    return { ok: false, models: [], error: state.modelsNote };
  } finally {
    state.modelsLoading = false;
    if (state.activePopover === "model") renderComposerPopover();
  }
}

function loadQuickModels(forceRefresh = false) {
  const cfg = state.config || {};
  const mode = cfg.aiMode || "local";
  const engine = cfg.localSubscription?.engine || "agy";
  return fetchModelsFor({ mode, engine }, forceRefresh);
}

function renderComposerPopover() {
  if (state.activePopover === "model") {
    const cfg = state.config || {};
    const mode = cfg.aiMode || "local";
    const engine = cfg.localSubscription?.engine || "agy";
    const proto = cfg.localSubscription?.protocol || "acp";
    const effort = cfg.effort || "medium";
    const curModel = mode === "api" ? (cfg.api?.model || "") : (cfg.localSubscription?.model || "");
    const cacheKey = getModelCacheKey(mode, engine);
    const models = state.modelsByKey[cacheKey] || [];

    const modelOptionsHtml = [
      ...(mode === "local"
        ? [
            `<button class="af-model-opt ${!curModel ? "active" : ""}" data-quick-model="">
              <span class="af-model-opt-name">订阅默认模型</span>
              <span>${!curModel ? "✓" : ""}</span>
            </button>`
          ]
        : []),
      ...models.map(
        (m) => `
          <button class="af-model-opt ${curModel === m.id ? "active" : ""}" data-quick-model="${escapeHtml(m.id)}" title="${escapeHtml(m.id)}">
            <span class="af-model-opt-name">${escapeHtml(m.label || m.id)}</span>
            <span>${curModel === m.id ? "✓" : ""}</span>
          </button>
        `
      )
    ].join("");

    dom.popoverSlot.innerHTML = `
      <div class="af-popover right-aligned" style="min-width:260px;">
        <div class="af-pop-title">切换引擎、模型与推理强度</div>
        <div class="af-pop-row"><span>运行模式</span></div>
        <div class="af-seg-group">
          <button class="af-seg-btn ${mode === "local" && engine === "agy" ? "active" : ""}" data-quick-engine="agy">AGY</button>
          <button class="af-seg-btn ${mode === "local" && engine === "codex" ? "active" : ""}" data-quick-engine="codex">Codex</button>
          <button class="af-seg-btn ${mode === "local" && engine === "claude" ? "active" : ""}" data-quick-engine="claude">Claude</button>
          <button class="af-seg-btn ${mode === "api" ? "active" : ""}" data-quick-engine="api">API</button>
        </div>
        <div class="af-pop-row">
          <span>模型选择</span>
          <button class="af-mini-link" data-refresh-models="1" ${state.modelsLoading ? "disabled" : ""}>${state.modelsLoading ? "拉取中..." : "↻ 刷新"}</button>
        </div>
        <div class="af-model-list">
          ${modelOptionsHtml || `<div style="font-size:11.5px;color:#6e6e7c;padding:4px 2px;">${escapeHtml(state.modelsNote || "点击右上角刷新拉取模型")}</div>`}
        </div>
        ${
          mode === "local" && engine === "agy"
            ? `
              <div class="af-pop-row"><span>AGY 协议</span></div>
              <div class="af-seg-group">
                <button class="af-seg-btn ${proto === "acp" ? "active" : ""}" data-quick-proto="acp">ACP 实时流</button>
                <button class="af-seg-btn ${proto === "stream-json" ? "active" : ""}" data-quick-proto="stream-json">stream-json</button>
              </div>
            `
            : ""
        }
        <div class="af-pop-row"><span>推理强度 (Effort)</span></div>
        <div class="af-seg-group">
          ${["low", "medium", "high", "max"]
            .map((e) => `<button class="af-seg-btn ${effort === e ? "active" : ""}" data-quick-effort="${e}">${e}</button>`)
            .join("")}
        </div>
      </div>
    `;
    return;
  }

  if (state.activePopover === "context") {
    const session = getActiveSession();
    const lm = session.lastMetrics || {};
    const limit = state.config?.contextLimit || 200000;
    const used = lm.contextUsedTokens || 0;
    const pct = lm.contextPercent || 0;
    const canCompact = !state.isSending && session.messages.length >= 4;
    dom.popoverSlot.innerHTML = `
      <div class="af-popover right-aligned">
        <div class="af-pop-title">上下文窗口占用</div>
        <div class="af-pop-row"><span>当前已用</span><strong>${formatTokens(used)} / ${formatTokens(limit)} (${pct}%)</strong></div>
        ${lm.tokPerSec ? `<div class="af-pop-row"><span>上轮速度</span><strong>约 ${lm.tokPerSec} tok/s</strong></div>` : ""}
        ${lm.cacheHitRate != null ? `<div class="af-pop-row"><span>缓存命中率</span><strong>${lm.cacheHitRate}%</strong></div>` : ""}
        <button class="af-pop-btn" id="af-compact-now-btn" ${canCompact ? "" : "disabled"}>立即压缩上下文 (/compact)</button>
        ${!canCompact ? '<div style="font-size:11px;color:#6e6e7c;margin-top:4px;">至少 2 轮对话且非生成中时可用</div>' : ""}
      </div>
    `;
    return;
  }

  if (state.activePopover === "outputs") {
    const outputs = getAllSessionOutputs(getActiveSession());
    dom.popoverSlot.innerHTML = `
      <div class="af-popover right-aligned">
        <div class="af-pop-title">本会话全部产出 (${outputs.length})</div>
        <div style="max-height:200px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;">
          ${outputs
            .map(
              (o) => `
              <div class="af-output-item" ${o.nodeId != null ? `data-focus-node="${o.nodeId}"` : ""}>
                <div class="af-output-item-left">
                  <span class="af-output-icon">${o.kind === "workflow" ? "WF" : o.kind === "queue" ? "▶" : "N#"}</span>
                  <span class="af-output-name">${escapeHtml(o.title)}</span>
                </div>
              </div>
            `
            )
            .join("")}
        </div>
      </div>
    `;
    return;
  }

  dom.popoverSlot.innerHTML = "";
}

function renderAll() {
  renderSessionSelect();
  renderMessages();
  updateComposerFooter();
  renderComposerPopover();
}

// =========================
// 4. Autocomplete (/, @, ;)
// =========================
function updateSuggestMenu() {
  const val = dom.input.value;
  const cursor = dom.input.selectionStart || val.length;
  const before = val.slice(0, cursor);
  const match = before.match(/(?:^|\s)([/@;])([^\s]*)$/);
  if (!match) {
    dom.suggestMenu.classList.remove("open");
    state.suggestItems = [];
    return;
  }

  const trigger = match[1];
  const kw = match[2].toLowerCase();
  let items = [];

  if (trigger === "/") {
    items = SLASH_COMMANDS.filter((c) => c.cmd.toLowerCase().includes("/" + kw)).map((c) => ({
      key: c.cmd,
      desc: c.desc,
      insert: c.cmd,
      isCmd: true,
      cmdObj: c
    }));
  } else if (trigger === "@") {
    const snap = getLiveGraphSnapshot();
    items = snap.nodes
      .filter((n) => !kw || String(n.id).includes(kw) || n.type.toLowerCase().includes(kw) || n.title.toLowerCase().includes(kw))
      .slice(0, 12)
      .map((n) => ({
        key: `@#${n.id} ${n.title}`,
        desc: n.type,
        insert: `#${n.id}(${n.type}) `
      }));
  } else if (trigger === ";") {
    const macros = state.config?.promptMacros || [];
    items = macros
      .filter((m) => !kw || m.name.toLowerCase().includes(kw) || (m.desc || "").toLowerCase().includes(kw))
      .map((m) => ({
        key: `;${m.name}`,
        desc: m.desc || m.text.slice(0, 28),
        insert: m.text
      }));
  }

  if (!items.length) {
    dom.suggestMenu.classList.remove("open");
    state.suggestItems = [];
    return;
  }

  state.suggestItems = items;
  state.suggestIndex = Math.min(state.suggestIndex, items.length - 1);
  dom.suggestMenu.innerHTML = items
    .map(
      (it, idx) => `
      <div class="af-suggest-item ${idx === state.suggestIndex ? "active" : ""}" data-sidx="${idx}">
        <span class="af-suggest-key">${escapeHtml(it.key)}</span>
        <span class="af-suggest-desc">${escapeHtml(it.desc)}</span>
      </div>
    `
    )
    .join("");
  dom.suggestMenu.classList.add("open");
}

function applySuggestItem(idx) {
  const item = state.suggestItems[idx];
  if (!item) return;
  const val = dom.input.value;
  const cursor = dom.input.selectionStart || val.length;
  const before = val.slice(0, cursor);
  const after = val.slice(cursor);
  const replaced = before.replace(/([/@;])([^\s]*)$/, item.insert);
  dom.input.value = replaced + after;
  dom.suggestMenu.classList.remove("open");
  state.suggestItems = [];
  dom.input.focus();
  if (item.isCmd && item.cmdObj) {
    if (item.cmdObj.action === "compact") {
      dom.input.value = "";
      runCompactSession();
    } else if (item.cmdObj.prompt) {
      dom.input.value = item.cmdObj.prompt;
    }
  }
}

// =========================
// 5. Chat Streaming & Actions
// =========================
async function runCompactSession() {
  const session = getActiveSession();
  if (state.isSending || session.messages.length < 4) return;
  const keepTail = session.messages.slice(-2);
  const older = session.messages.slice(0, -2);
  const summaryLines = older
    .map((m) => `[${m.role === "user" ? "用户" : "助手"}] ${(m.content || "").slice(0, 120)}`)
    .join("\n");
  session.messages = [
    {
      id: `msg_${Date.now()}_cmp`,
      role: "assistant",
      content: `**已压缩早期 ${older.length} 条历史消息：**\n\n${summaryLines}`,
      createdAt: new Date().toISOString()
    },
    ...keepTail
  ];
  if (session.lastMetrics) {
    session.lastMetrics.contextPercent = Math.max(2, Math.round((session.lastMetrics.contextPercent || 10) * 0.3));
  }
  await api.fetchApi(`${API_PREFIX}/session/reset`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: session.id })
  });
  state.activePopover = null;
  saveSessions();
  renderAll();
}

async function cancelActiveGeneration() {
  const session = getActiveSession();
  try {
    await api.fetchApi(`${API_PREFIX}/chat/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: session.id })
    });
  } catch {
    // ignore
  }
  if (state.abortController) {
    try {
      state.abortController.abort();
    } catch {
      // ignore
    }
  }
}

async function sendPrompt(overrideText = null) {
  if (state.isSending) {
    await cancelActiveGeneration();
    return;
  }

  let text = (overrideText !== null ? overrideText : dom.input.value).trim();
  if (!text) return;

  if (text === "/compact") {
    dom.input.value = "";
    await runCompactSession();
    return;
  }
  const slashHit = SLASH_COMMANDS.find((c) => c.cmd === text && c.prompt);
  if (slashHit) text = slashHit.prompt;

  const macros = state.config?.promptMacros || [];
  const macroHit = macros.find((m) => text === `;${m.name}`);
  if (macroHit) text = macroHit.text;

  const session = getActiveSession();
  if (session.messages.length === 0) {
    session.title = text.slice(0, 20);
  }

  const userMsg = {
    id: `u_${Date.now()}`,
    role: "user",
    content: text,
    createdAt: new Date().toISOString(),
    bookmarked: false
  };
  const asstMsg = {
    id: `a_${Date.now() + 1}`,
    role: "assistant",
    content: "",
    thinking: "",
    steps: [],
    outputs: [],
    streaming: true,
    workExpanded: true,
    startedAt: Date.now(),
    createdAt: new Date().toISOString(),
    bookmarked: false,
    metrics: null
  };

  session.messages.push(userMsg, asstMsg);
  session.updatedAt = new Date().toISOString();
  if (overrideText === null) dom.input.value = "";
  dom.input.style.height = "auto";
  state.isSending = true;
  state.liveSpeed = null;
  state.activePopover = null;
  saveSessions();
  renderAll();
  dom.messages.scrollTop = dom.messages.scrollHeight;

  const timer = setInterval(() => {
    if (!state.isSending) return;
    const lbl = dom.messages.querySelector(`[data-msg-id="${asstMsg.id}"] .af-work-label`);
    if (lbl) lbl.textContent = `工作中 · ${((Date.now() - asstMsg.startedAt) / 1000).toFixed(1)} 秒`;
  }, 200);

  const payloadMsgs = session.messages
    .filter((m) => m.id !== asstMsg.id)
    .map((m) => ({ role: m.role, content: m.content || "" }));

  state.abortController = new AbortController();

  try {
    const resp = await api.fetchApi(`${API_PREFIX}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: session.id,
        messages: payloadMsgs,
        graphSnapshot: getLiveGraphSnapshot()
      }),
      signal: state.abortController.signal
    });

    const reader = resp.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buf = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() || "";

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;
        let ev;
        try {
          ev = JSON.parse(line.slice(5).trim());
        } catch {
          continue;
        }

        if (ev.type === "ai_thought_delta" && ev.delta) {
          asstMsg.thinking += ev.delta;
          renderMessages();
          dom.messages.scrollTop = dom.messages.scrollHeight;
        } else if (ev.type === "ai_text_delta" && ev.delta) {
          asstMsg.content += ev.delta;
          renderMessages();
          dom.messages.scrollTop = dom.messages.scrollHeight;
        } else if (ev.type === "ai_live_speed" && ev.tokPerSec) {
          state.liveSpeed = ev.tokPerSec;
          updateComposerFooter();
        } else if (ev.type === "ai_step_start") {
          asstMsg.steps.push({ tool: ev.tool, label: ev.label, running: true, ok: true, targetNodeId: ev.targetNodeId });
          renderMessages();
        } else if (ev.type === "ai_step_end") {
          const st = [...asstMsg.steps].reverse().find((x) => x.tool === ev.tool && x.running);
          if (st) {
            st.running = false;
            st.ok = ev.ok;
            if (ev.targetNodeId != null) st.targetNodeId = ev.targetNodeId;
          }
          renderMessages();
        } else if (ev.type === "canvas_tool_call") {
          const toolRes = await executeNativeGraphTool(ev.name, ev.args);
          await api.fetchApi(`${API_PREFIX}/tool_result`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ callId: ev.callId, result: toolRes })
          });
        } else if (ev.type === "ai_turn_metrics") {
          asstMsg.metrics = ev.metrics;
          asstMsg.outputs = Array.isArray(ev.outputs) ? ev.outputs : [];
          session.lastMetrics = ev.metrics;
          updateComposerFooter();
        } else if (ev.type === "ai_message") {
          if (ev.content) asstMsg.content = ev.content;
          if (ev.thinking && !asstMsg.thinking) asstMsg.thinking = ev.thinking;
        } else if (ev.type === "ai_error") {
          asstMsg.content = `**执行出错**：${ev.error || "未知错误"}`;
        } else if (ev.type === "ai_cancelled") {
          if (!asstMsg.content) asstMsg.content = "*（已手动停止生成）*";
        }
      }
    }
  } catch (err) {
    if (err?.name !== "AbortError") {
      asstMsg.content = `**连接失败**：${err?.message || String(err)}`;
    } else if (!asstMsg.content) {
      asstMsg.content = "*（已手动停止生成）*";
    }
  } finally {
    clearInterval(timer);
    asstMsg.streaming = false;
    asstMsg.workExpanded = false;
    asstMsg.elapsedMs = Date.now() - asstMsg.startedAt;
    state.isSending = false;
    state.liveSpeed = null;
    state.abortController = null;
    saveSessions();
    renderAll();
    dom.messages.scrollTop = dom.messages.scrollHeight;
  }
}

// =========================
// 6. Events & Settings
// =========================
async function fetchConfig() {
  try {
    const r = await api.fetchApi(`${API_PREFIX}/config`);
    state.config = await r.json();
    const d = await api.fetchApi(`${API_PREFIX}/detect-local`);
    const dj = await d.json();
    state.localClis = dj.clis || {};
  } catch {
    state.config = { aiMode: "local", effort: "medium", contextLimit: 200000, localSubscription: { engine: "agy", protocol: "acp" } };
  }
}

async function patchConfig(patch) {
  const r = await api.fetchApi(`${API_PREFIX}/config`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch)
  });
  state.config = await r.json();
  updateComposerFooter();
  renderComposerPopover();
}

function fillModelSelect(selectEl, models, currentVal, defaultLabel) {
  const opts = [`<option value="">${escapeHtml(defaultLabel)}</option>`];
  let hasCurrent = !currentVal;
  for (const m of models || []) {
    if (m.id === currentVal) hasCurrent = true;
    opts.push(`<option value="${escapeHtml(m.id)}" ${m.id === currentVal ? "selected" : ""}>${escapeHtml(m.label || m.id)}</option>`);
  }
  if (currentVal && !hasCurrent) {
    opts.push(`<option value="${escapeHtml(currentVal)}" selected>${escapeHtml(currentVal)} (当前)</option>`);
  }
  selectEl.innerHTML = opts.join("");
}

function openSettingsModal() {
  const cfg = state.config || {};
  const sub = cfg.localSubscription || {};
  const ap = cfg.api || {};
  const q = (id) => dom.backdrop.querySelector(id);
  q("#af-set-mode").value = cfg.aiMode || "local";
  q("#af-set-engine").value = sub.engine || "agy";
  q("#af-set-protocol").value = sub.protocol || "acp";
  q("#af-set-cmd").value = sub.command || "agy";
  q("#af-set-local-model").value = sub.model || "";
  q("#af-set-proxy").value = cfg.proxyUrl || "";
  q("#af-set-api-provider").value = ap.provider || "openai-compatible";
  q("#af-set-api-url").value = ap.baseUrl || "";
  q("#af-set-api-key").value = ap.apiKey || "";
  q("#af-set-api-model").value = ap.model || "gpt-4o";
  q("#af-set-effort").value = cfg.effort || "medium";
  q("#af-set-ctx-limit").value = cfg.contextLimit || 200000;

  const loadLocalModelsInModal = async (refresh = false) => {
    const btn = q("#af-set-local-fetch");
    const hint = q("#af-set-local-model-hint");
    const sel = q("#af-set-local-model-select");
    btn.disabled = true;
    btn.textContent = "拉取中...";
    hint.textContent = "正在查询可用模型...";
    const res = await fetchModelsFor(
      {
        mode: "local",
        engine: q("#af-set-engine").value,
        command: q("#af-set-cmd").value.trim(),
        proxyUrl: q("#af-set-proxy").value.trim()
      },
      refresh
    );
    fillModelSelect(sel, res.models || [], q("#af-set-local-model").value.trim(), "订阅默认模型");
    hint.textContent = res.error || res.note || (res.models?.length ? `已获取 ${res.models.length} 个模型` : "暂无可选列表，可留空使用默认");
    btn.disabled = false;
    btn.textContent = "拉取模型";
  };

  const loadApiModelsInModal = async (refresh = false) => {
    const btn = q("#af-set-api-fetch");
    const hint = q("#af-set-api-model-hint");
    const sel = q("#af-set-api-model-select");
    btn.disabled = true;
    btn.textContent = "拉取中...";
    hint.textContent = "正在拉取接口模型...";
    const res = await fetchModelsFor(
      {
        mode: "api",
        provider: q("#af-set-api-provider").value,
        baseUrl: q("#af-set-api-url").value.trim(),
        apiKey: q("#af-set-api-key").value.trim()
      },
      refresh
    );
    fillModelSelect(sel, res.models || [], q("#af-set-api-model").value.trim(), "从已拉取列表选择...");
    hint.textContent = res.error || (res.models?.length ? `已拉取 ${res.models.length} 个模型` : "未获取到模型列表");
    btn.disabled = false;
    btn.textContent = "拉取模型";
  };

  q("#af-set-local-model-select").onchange = () => {
    q("#af-set-local-model").value = q("#af-set-local-model-select").value;
  };
  q("#af-set-api-model-select").onchange = () => {
    if (q("#af-set-api-model-select").value) {
      q("#af-set-api-model").value = q("#af-set-api-model-select").value;
    }
  };
  q("#af-set-local-fetch").onclick = () => loadLocalModelsInModal(true);
  q("#af-set-api-fetch").onclick = () => loadApiModelsInModal(true);
  q("#af-set-engine").onchange = () => {
    const eng = q("#af-set-engine").value;
    if (["agy", "codex", "claude", "gemini"].includes(eng)) q("#af-set-cmd").value = eng;
    loadLocalModelsInModal(false);
  };

  const syncVisibility = () => {
    const isLocal = q("#af-set-mode").value === "local";
    q("#af-set-local-group").style.display = isLocal ? "block" : "none";
    q("#af-set-api-group").style.display = isLocal ? "none" : "block";
    if (isLocal) loadLocalModelsInModal(false);
    else loadApiModelsInModal(false);
  };
  q("#af-set-mode").onchange = syncVisibility;
  syncVisibility();
  dom.backdrop.classList.add("open");
}

function bindEvents() {
  let resizing = false;
  dom.resizeHandle.addEventListener("mousedown", (e) => {
    resizing = true;
    e.preventDefault();
  });
  window.addEventListener("mousemove", (e) => {
    if (!resizing) return;
    const w = Math.min(window.innerWidth * 0.82, Math.max(380, window.innerWidth - e.clientX));
    dom.drawer.style.width = `${w}px`;
    updateComposerFooter();
  });
  window.addEventListener("mouseup", () => {
    resizing = false;
  });

  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "a") {
      e.preventDefault();
      toggleDrawer();
    } else if (state.open && e.ctrlKey && e.key.toLowerCase() === "f") {
      e.preventDefault();
      state.findOpen = true;
      dom.findBar.classList.add("open");
      dom.findInput.focus();
    }
  });

  dom.closeDrawer.onclick = () => toggleDrawer(false);
  dom.openSettings.onclick = () => openSettingsModal();
  dom.sessionSelect.onchange = () => {
    state.activeSessionId = dom.sessionSelect.value;
    state.activePopover = null;
    saveSessions();
    renderAll();
  };
  dom.newSession.onclick = () => {
    const s = createSession("新对话");
    state.sessions.unshift(s);
    state.activeSessionId = s.id;
    state.activePopover = null;
    saveSessions();
    renderAll();
    dom.input.focus();
  };
  dom.deleteSession.onclick = async () => {
    const cur = getActiveSession();
    await api.fetchApi(`${API_PREFIX}/session/reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: cur.id })
    }).catch(() => {});
    state.sessions = state.sessions.filter((s) => s.id !== cur.id);
    if (!state.sessions.length) state.sessions.push(createSession("新对话"));
    state.activeSessionId = state.sessions[0].id;
    saveSessions();
    renderAll();
  };
  dom.bookmarkFilter.onclick = () => {
    state.bookmarksOnly = !state.bookmarksOnly;
    renderAll();
  };
  dom.outputsBadge.onclick = (e) => {
    e.stopPropagation();
    state.activePopover = state.activePopover === "outputs" ? null : "outputs";
    renderComposerPopover();
  };
  dom.findBtn.onclick = () => {
    state.findOpen = !state.findOpen;
    dom.findBar.classList.toggle("open", state.findOpen);
    if (state.findOpen) dom.findInput.focus();
    else {
      state.findQuery = "";
      dom.findInput.value = "";
      renderMessages();
    }
  };
  dom.findClose.onclick = () => {
    state.findOpen = false;
    state.findQuery = "";
    dom.findInput.value = "";
    dom.findBar.classList.remove("open");
    renderMessages();
  };
  dom.findInput.oninput = () => {
    state.findQuery = dom.findInput.value;
    renderMessages();
  };

  dom.input.addEventListener("input", () => {
    dom.input.style.height = "auto";
    dom.input.style.height = Math.min(180, dom.input.scrollHeight) + "px";
    updateSuggestMenu();
  });
  dom.input.addEventListener("keydown", (e) => {
    if (dom.suggestMenu.classList.contains("open") && state.suggestItems.length) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        state.suggestIndex = (state.suggestIndex + 1) % state.suggestItems.length;
        updateSuggestMenu();
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        state.suggestIndex = (state.suggestIndex - 1 + state.suggestItems.length) % state.suggestItems.length;
        updateSuggestMenu();
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        applySuggestItem(state.suggestIndex);
        return;
      }
      if (e.key === "Escape") {
        dom.suggestMenu.classList.remove("open");
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendPrompt();
    }
  });

  dom.suggestMenu.addEventListener("click", (e) => {
    const item = e.target.closest("[data-sidx]");
    if (item) applySuggestItem(Number(item.dataset.sidx));
  });

  const insertTrigger = (ch) => {
    const v = dom.input.value;
    dom.input.value = v && !v.endsWith(" ") ? `${v} ${ch}` : `${v}${ch}`;
    dom.input.focus();
    updateSuggestMenu();
  };
  dom.triggerAt.onclick = () => insertTrigger("@");
  dom.triggerMacro.onclick = () => insertTrigger(";");
  dom.triggerSlash.onclick = () => insertTrigger("/");

  dom.modelPill.onclick = (e) => {
    e.stopPropagation();
    const opening = state.activePopover !== "model";
    state.activePopover = opening ? "model" : null;
    renderComposerPopover();
    if (opening) loadQuickModels(false);
  };
  dom.ringBtn.onclick = (e) => {
    e.stopPropagation();
    state.activePopover = state.activePopover === "context" ? null : "context";
    renderComposerPopover();
  };
  dom.speedPill.onclick = (e) => {
    e.stopPropagation();
    state.activePopover = state.activePopover === "context" ? null : "context";
    renderComposerPopover();
  };
  dom.sendBtn.onclick = () => sendPrompt();

  dom.popoverSlot.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (e.target.closest("[data-refresh-models]")) {
      await loadQuickModels(true);
      return;
    }
    const modelBtn = e.target.closest("[data-quick-model]");
    if (modelBtn) {
      const chosen = modelBtn.dataset.quickModel || "";
      if ((state.config?.aiMode || "local") === "api") {
        await patchConfig({ api: { model: chosen } });
      } else {
        await patchConfig({ localSubscription: { model: chosen } });
      }
      return;
    }
    const engBtn = e.target.closest("[data-quick-engine]");
    if (engBtn) {
      const val = engBtn.dataset.quickEngine;
      if (val === "api") await patchConfig({ aiMode: "api" });
      else await patchConfig({ aiMode: "local", localSubscription: { engine: val, command: val } });
      await loadQuickModels(false);
      return;
    }
    const protoBtn = e.target.closest("[data-quick-proto]");
    if (protoBtn) {
      await patchConfig({ localSubscription: { protocol: protoBtn.dataset.quickProto } });
      return;
    }
    const effBtn = e.target.closest("[data-quick-effort]");
    if (effBtn) {
      await patchConfig({ effort: effBtn.dataset.quickEffort });
      return;
    }
    if (e.target.closest("#af-compact-now-btn")) {
      await runCompactSession();
      return;
    }
    const nodeEl = e.target.closest("[data-focus-node]");
    if (nodeEl) {
      focusNodeOnCanvas(nodeEl.dataset.focusNode);
      state.activePopover = null;
      renderComposerPopover();
    }
  });

  dom.messages.addEventListener("click", (e) => {
    const quick = e.target.closest("[data-quick]");
    if (quick) {
      sendPrompt(quick.dataset.quick);
      return;
    }
    const focusEl = e.target.closest("[data-focus-node]");
    if (focusEl) {
      focusNodeOnCanvas(focusEl.dataset.focusNode);
      return;
    }
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    e.stopPropagation();
    const act = btn.dataset.act;
    const id = btn.dataset.id;
    const session = getActiveSession();
    const idx = session.messages.findIndex((m) => m.id === id);
    if (idx < 0) return;
    const msg = session.messages[idx];

    if (act === "toggle-work") {
      msg.workExpanded = !msg.workExpanded;
      renderMessages();
    } else if (act === "copy") {
      navigator.clipboard?.writeText(msg.content || "").catch(() => {});
      btn.innerHTML = ICONS.check;
      setTimeout(() => (btn.innerHTML = ICONS.copy), 1200);
    } else if (act === "quote") {
      dom.input.value = `> ${(msg.content || "").split("\n")[0]}\n\n${dom.input.value}`;
      dom.input.focus();
    } else if (act === "bookmark") {
      msg.bookmarked = !msg.bookmarked;
      saveSessions();
      renderMessages();
    } else if (act === "rerun") {
      sendPrompt(msg.content || "");
    } else if (act === "fork") {
      const cloned = JSON.parse(JSON.stringify(session.messages.slice(0, idx + 1)));
      const forked = createSession(`分支 · ${session.title}`, cloned);
      state.sessions.unshift(forked);
      state.activeSessionId = forked.id;
      saveSessions();
      renderAll();
    } else if (act === "retry") {
      const prevUser = [...session.messages.slice(0, idx)].reverse().find((m) => m.role === "user");
      if (prevUser) {
        session.messages = session.messages.slice(0, idx);
        saveSessions();
        sendPrompt(prevUser.content || "");
      }
    } else if (act === "stats") {
      const key = `stats:${id}`;
      state.activePopover = state.activePopover === key ? null : key;
      renderMessages();
    }
  });

  document.addEventListener("click", () => {
    if (state.activePopover) {
      state.activePopover = null;
      renderComposerPopover();
      renderMessages();
    }
  });

  dom.backdrop.querySelector("#af-set-cancel").onclick = () => dom.backdrop.classList.remove("open");
  dom.backdrop.querySelector("#af-set-save").onclick = async () => {
    const q = (id) => dom.backdrop.querySelector(id);
    await patchConfig({
      aiMode: q("#af-set-mode").value,
      effort: q("#af-set-effort").value,
      contextLimit: Number(q("#af-set-ctx-limit").value) || 200000,
      proxyUrl: q("#af-set-proxy").value.trim(),
      localSubscription: {
        engine: q("#af-set-engine").value,
        protocol: q("#af-set-protocol").value,
        command: q("#af-set-cmd").value.trim() || q("#af-set-engine").value,
        model: q("#af-set-local-model").value.trim()
      },
      api: {
        provider: q("#af-set-api-provider").value,
        baseUrl: q("#af-set-api-url").value.trim(),
        apiKey: q("#af-set-api-key").value.trim(),
        model: q("#af-set-api-model").value.trim() || "gpt-4o"
      }
    });
    dom.backdrop.classList.remove("open");
  };
}

app.registerExtension({
  name: "ComfyUI.AIChat",
  async setup() {
    loadSessions();
    buildUI();
    await fetchConfig();
    renderAll();
  }
});
