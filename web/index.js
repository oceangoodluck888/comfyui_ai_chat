import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

const API_PREFIX = "/comfyui_ai_chat";
const STORAGE_KEY = "comfyui_ai_chat_sessions_v1";
const RESTART_KEY = "comfyui_ai_chat_restart_v1";
const ENABLE_CHAT_RESTART = false;

const ICONS = {
  restart: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2 6.4"/><path d="M20 5v6h-6"/></svg>',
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
  stop: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
  imageAsset: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 15l-5-5L5 20"/></svg>',
  nodeHub: '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2"/><line x1="2" y1="12" x2="7" y2="12"/><line x1="17" y1="12" x2="22" y2="12"/></svg>',
  workflow: '<svg viewBox="0 0 24 24"><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M8.5 6h7M7.5 8l3.5 7.5M16.5 8L13 15.5"/></svg>',
  paperclip: '<svg viewBox="0 0 24 24"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',
  sliders: '<svg viewBox="0 0 24 24"><line x1="4" y1="7" x2="20" y2="7"/><circle cx="9" cy="7" r="2"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="15" cy="17" r="2"/></svg>',
  camera: '<svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24"><path d="M12 3l2.2 6.2L20 12l-5.8 2.8L12 21l-2.2-6.2L4 12l5.8-2.8L12 3z"/></svg>'
};

const SLASH_COMMANDS = [
  { cmd: "/models", desc: "扫描本地可用 Checkpoint / LoRA / ControlNet", prompt: "帮我扫描当前 ComfyUI 本地安装的 Checkpoint、LoRA 和 ControlNet 模型" },
  { cmd: "/txt2img", desc: "在原生画布搭建标准文生图工作流", prompt: "先检查我本地真实存在的 Checkpoint 模型，然后在当前画布搭建一套标准文生图工作流" },
  { cmd: "/explain", desc: "分析当前画布工作流与可优化点", prompt: "读取并分析当前 ComfyUI 画布上的工作流结构和关键参数，告诉我有没有可以优化的地方" },
  { cmd: "/run", desc: "直接提交当前画布工作流开始生图", prompt: "帮我直接提交当前画布工作流到 ComfyUI 队列开始出图" },
  { cmd: "/compact", desc: "压缩当前会话上下文，释放窗口占用", action: "compact" },
  ...(ENABLE_CHAT_RESTART ? [{ cmd: "/restart", desc: "重启 ComfyUI，服务恢复后自动刷新页面", action: "restart" }] : [])
];

const state = {
  open: false,
  config: null,
  localClis: {},
  sessions: [],
  activeSessionId: null,
  isSending: false,
  sendingSessionId: null,
  abortController: null,
  pendingCancelPromise: null,
  liveSpeed: null,
  bookmarksOnly: false,
  findOpen: false,
  findQuery: "",
  activePopover: null,
  suggestItems: [],
  suggestIndex: 0,
  modelsByKey: {},
  modelsLoading: false,
  modelsNote: "",
  pendingAttachments: [],
  uploadingCount: 0,
  userSkills: [],
  builtinSkills: [],
  skillsViewOpen: false,
  selectedSkillId: "builtin_comfy_director",
  skillCreatorOpen: false,
  queuedSteer: null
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
  const withBlocks = escaped.replace(/```([\w-]*)[\r\n]([\s\S]*?)```/g, (_, lang, code) => {
    const idx = blocks.length;
    const langLabel = (lang || "text").trim();
    blocks.push(
      `<div class="af-code-block">` +
        `<div class="af-code-header">` +
          `<span class="af-code-lang">${escapeHtml(langLabel)}</span>` +
          `<button type="button" class="af-code-copy-btn" data-copy-code="1" title="复制代码">${ICONS.copy}<span>复制</span></button>` +
        `</div>` +
        `<pre><code>${code.trim()}</code></pre>` +
      `</div>`
    );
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
  const g = app.canvas?.graph || app.graph;
  if (!g || !Array.isArray(g._nodes)) return { node_count: 0, nodes: [], links: [] };
  const isSubgraph = Boolean(app.canvas?.graph && app.graph && app.canvas.graph !== app.graph);
  const selectedObj = app.canvas?.selected_nodes || {};
  const selectedIds = Object.values(selectedObj)
    .map((n) => n?.id)
    .filter((id) => id != null);
  const nodes = g._nodes.map((n) => {
    const widgets = {};
    if (Array.isArray(n.widgets)) {
      for (const w of n.widgets) {
        if (!w || !w.name) continue;
        let v = w.value;
        if (typeof v === "string" && v.length > 300) v = v.slice(0, 300) + "...";
        widgets[w.name] = v;
      }
    }
    const item = {
      id: n.id,
      type: n.type,
      title: n.title || n.type,
      pos: Array.isArray(n.pos) ? [Math.round(n.pos[0]), Math.round(n.pos[1])] : [0, 0],
      widgets,
      inputs: (n.inputs || []).map((inp, idx) => ({ idx, name: inp.name, type: inp.type, linked: inp.link != null })),
      outputs: (n.outputs || []).map((out, idx) => ({ idx, name: out.name, type: out.type }))
    };
    if (Array.isArray(n.imgs) && n.imgs.length > 0) {
      item.preview_image_count = n.imgs.length;
    }
    return item;
  });
  const links = Object.values(g.links || {})
    .filter(Boolean)
    .map((l) => ({ from_node: l.origin_id, from_slot: l.origin_slot, to_node: l.target_id, to_slot: l.target_slot, type: l.type }));
  const snap = { node_count: nodes.length, nodes, links };
  if (isSubgraph) {
    snap.is_subgraph = true;
    if (g.name || g.title) snap.graph_title = String(g.name || g.title);
  }
  if (selectedIds.length) snap.selected_node_ids = selectedIds;
  return snap;
}

async function captureCanvasScreenshotFile() {
  const srcCanvas =
    app.canvas?.canvas ||
    document.querySelector("canvas#graph-canvas, canvas.litegraph, .graph-canvas-container canvas");
  if (!srcCanvas || !srcCanvas.width || !srcCanvas.height) {
    throw new Error("未检测到可截取的 ComfyUI 画布");
  }
  try {
    app.canvas?.draw?.(true, true);
  } catch {
    // ignore
  }
  const maxDim = 1920;
  const scale = Math.min(1, maxDim / Math.max(srcCanvas.width, srcCanvas.height));
  const outW = Math.max(1, Math.round(srcCanvas.width * scale));
  const outH = Math.max(1, Math.round(srcCanvas.height * scale));
  const outCanvas = document.createElement("canvas");
  outCanvas.width = outW;
  outCanvas.height = outH;
  const ctx = outCanvas.getContext("2d");
  if (!ctx) throw new Error("无法创建截图画布上下文");
  ctx.fillStyle = "#111216";
  ctx.fillRect(0, 0, outW, outH);
  ctx.drawImage(srcCanvas, 0, 0, outW, outH);

  const blob = await new Promise((resolve) => outCanvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("画布截图编码失败");
  return new File([blob], `comfyui_canvas_${Date.now()}.png`, { type: "image/png" });
}

async function uploadCanvasScreenshotSilent() {
  const file = await captureCanvasScreenshotFile();
  const fd = new FormData();
  fd.append("file", file, file.name);
  const r = await api.fetchApi(`${API_PREFIX}/upload`, {
    method: "POST",
    body: fd
  });
  const data = await r.json();
  if (!data?.ok || !data.attachment) {
    throw new Error(data?.error || "画布截图上传失败");
  }
  return data.attachment;
}

async function attachCanvasScreenshot() {
  try {
    const file = await captureCanvasScreenshotFile();
    await uploadLocalFile(file);
    dom.input?.focus();
  } catch (err) {
    showToast(`截取画布失败: ${err?.message || err}`);
  }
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
    if (name === "capture_canvas_screenshot") {
      const att = await uploadCanvasScreenshotSilent();
      return {
        ok: true,
        attachment: att,
        width: app.canvas?.canvas?.width || 0,
        height: app.canvas?.canvas?.height || 0,
        message: "已截取当前 ComfyUI 画布实时画面"
      };
    }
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

const LEGACY_STORAGE_KEYS = ["artfactory_ai_sessions_v1"];
const DRAWER_WIDTH_KEY = "comfyui_ai_chat_drawer_width_v1";
let _saveServerTimer = null;

function sanitizeSessionsForStorage(list) {
  return (Array.isArray(list) ? list : []).slice(0, 60).map((s) => ({
    ...s,
    messages: (Array.isArray(s.messages) ? s.messages : []).map((m) => {
      const { _translatedOffset, _translatePending, _translateTimer, _translateForceAfter, thinkingTranslating, ...rest } = m;
      return {
        ...rest,
        streaming: false
      };
    })
  }));
}

function mergeSessionLists(primary, secondary) {
  const byId = new Map();
  const ingest = (arr) => {
    for (const s of Array.isArray(arr) ? arr : []) {
      if (!s || !s.id) continue;
      const prev = byId.get(s.id);
      if (!prev) {
        byId.set(s.id, s);
      } else {
        const prevMsgs = Array.isArray(prev.messages) ? prev.messages.length : 0;
        const curMsgs = Array.isArray(s.messages) ? s.messages.length : 0;
        const prevTs = Date.parse(prev.updatedAt || 0) || 0;
        const curTs = Date.parse(s.updatedAt || 0) || 0;
        if (curMsgs > prevMsgs || (curMsgs === prevMsgs && curTs > prevTs)) {
          byId.set(s.id, s);
        }
      }
    }
  };
  ingest(primary);
  ingest(secondary);
  const merged = Array.from(byId.values());
  const nonEmpty = merged.filter((s) => Array.isArray(s.messages) && s.messages.length > 0);
  const list = nonEmpty.length ? merged.filter((s) => (s.messages?.length || 0) > 0 || s.id === state.activeSessionId) : merged;
  list.sort((a, b) => (Date.parse(b.updatedAt || 0) || 0) - (Date.parse(a.updatedAt || 0) || 0));
  return list.slice(0, 60);
}

function loadSessions() {
  const keysToTry = [STORAGE_KEY, ...LEGACY_STORAGE_KEYS];
  for (const key of keysToTry) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.sessions) && parsed.sessions.length) {
        state.sessions = sanitizeSessionsForStorage(parsed.sessions);
        state.activeSessionId = parsed.activeSessionId || state.sessions[0].id;
        return;
      }
    } catch {
      // ignore
    }
  }
  const first = createSession("新对话");
  state.sessions = [first];
  state.activeSessionId = first.id;
}

async function flushSessionsToServer(keepalive = false) {
  if (_saveServerTimer) {
    clearTimeout(_saveServerTimer);
    _saveServerTimer = null;
  }
  const payload = {
    sessions: sanitizeSessionsForStorage(state.sessions),
    activeSessionId: state.activeSessionId
  };
  try {
    const response = await api.fetchApi(`${API_PREFIX}/sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
      keepalive: Boolean(keepalive)
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function syncSessionsFromServer() {
  try {
    const r = await api.fetchApi(`${API_PREFIX}/sessions`);
    if (!r.ok) return;
    const data = await r.json();
    const serverSessions = Array.isArray(data?.sessions) ? sanitizeSessionsForStorage(data.sessions) : [];
    const localHasHistory = state.sessions.some((s) => Array.isArray(s.messages) && s.messages.length > 0);
    if (serverSessions.length) {
      const merged = mergeSessionLists(serverSessions, state.sessions);
      if (merged.length) {
        state.sessions = merged;
        const preferredId = data.activeSessionId || state.activeSessionId;
        state.activeSessionId = merged.some((s) => s.id === preferredId) ? preferredId : merged[0].id;
        try {
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ sessions: state.sessions, activeSessionId: state.activeSessionId })
          );
        } catch {
          // ignore
        }
        if (localHasHistory && merged.length !== serverSessions.length) {
          flushSessionsToServer(false);
        }
      }
    } else if (localHasHistory) {
      flushSessionsToServer(false);
    }
  } catch {
    // ignore
  }
}

function saveSessions(immediate = false) {
  const payload = {
    sessions: sanitizeSessionsForStorage(state.sessions),
    activeSessionId: state.activeSessionId
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
  if (immediate) return flushSessionsToServer();
  if (_saveServerTimer) clearTimeout(_saveServerTimer);
  _saveServerTimer = setTimeout(() => {
    _saveServerTimer = null;
    flushSessionsToServer(false);
  }, 350);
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
        <input id="af-session-rename-input" class="af-session-rename-input" type="text" maxlength="60" placeholder="输入对话名称，Enter 保存" style="display:none;" />
        <button id="af-rename-session" class="af-icon-btn af-rename-btn" title="重命名当前对话" aria-label="重命名当前对话">${ICONS.edit}</button>
        <button id="af-outputs-badge" class="af-pill-badge" style="display:none;" title="查看本会话产出"></button>
      </div>
      <div class="af-header-actions">
        <button id="af-bookmark-filter" class="af-icon-btn" title="仅看书签消息">${ICONS.bookmark}</button>
        <button id="af-find-btn" class="af-icon-btn" title="会话内查找 (Ctrl+F)">${ICONS.search}</button>
        <button id="af-new-session" class="af-icon-btn" title="新建对话">${ICONS.plus}</button>
        <button id="af-delete-session" class="af-icon-btn" title="删除当前对话">${ICONS.trash}</button>
        <button id="af-restart-btn" class="af-icon-btn" title="重启 ComfyUI 并刷新页面 (/restart)" aria-label="重启 ComfyUI 并刷新页面" ${ENABLE_CHAT_RESTART ? "" : 'style="display:none;"'}>${ICONS.restart}</button>
        <button id="af-open-settings" class="af-icon-btn" title="设置">${ICONS.settings}</button>
        <button id="af-close-drawer" class="af-icon-btn" title="收起侧边栏">${ICONS.close}</button>
      </div>
    </header>
    <dialog id="af-restart-dialog" class="af-settings-modal" aria-labelledby="af-restart-title" aria-describedby="af-restart-note">
      <h3 id="af-restart-title"></h3>
      <div id="af-restart-note" role="status"></div>
      <div class="af-settings-footer">
        <button type="button" class="af-btn-secondary" id="af-restart-cancel" autofocus>取消</button>
        <button type="button" class="af-btn-primary" id="af-restart-confirm">重启并刷新</button>
      </div>
    </dialog>
    <div id="af-find-bar" class="af-find-bar">
      <input id="af-find-input" type="text" placeholder="在当前对话中查找..." />
      <span id="af-find-count" class="af-find-count"></span>
      <button id="af-find-close" class="af-icon-btn">${ICONS.close}</button>
    </div>
    <div id="af-messages" class="af-messages"></div>
    <div id="af-skills-view"></div>
    <div id="af-toast" class="af-toast"></div>
    <div class="af-composer-wrap">
      <div id="af-suggest-menu" class="af-suggest-menu"></div>
      <div class="af-composer-box">
        <div id="af-attach-bar" class="af-attach-bar"></div>
        <div class="af-input-stage">
          <div id="af-input-backdrop" class="af-input-backdrop" aria-hidden="true"></div>
          <textarea id="af-input" class="af-mirror-active" rows="2" placeholder="想问什么都可以。支持拖入图片/文件，@ 引用节点，/ 技能命令，; 快捷提示词"></textarea>
        </div>
        <input id="af-file-input" type="file" multiple style="display:none;" />
        <input id="af-wf-file-input" type="file" accept=".json" style="display:none;" />
        <div class="af-composer-footer">
          <div class="af-composer-left">
            <button class="af-tool-btn primary-plus" id="af-add-btn" title="添加资源、工作流、技能或上传文件">${ICONS.plus}</button>
            <button class="af-tool-btn" id="af-skills-btn" title="技能列表与管理">${ICONS.book}</button>
            <button class="af-act-btn" id="af-trigger-at" title="引用画布节点 (@)">@</button>
            <button class="af-act-btn" id="af-trigger-macro" title="快捷提示词 (;)">;</button>
            <button class="af-act-btn" id="af-trigger-slash" title="命令与技能 (/)">/</button>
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
      <div class="af-field">
        <label>单轮最大操作步数（防死循环上限，默认 24，范围 4–100）</label>
        <input id="af-set-max-steps" type="number" min="4" max="100" value="24" />
        <label class="af-check-row"><input id="af-set-auto-translate-thought" type="checkbox" checked /><span>自动将英文思考过程译为中文（可随时切回原文）</span></label>
      </div>
      <div class="af-field">
        <label>ComfyUI 安装目录访问权限（修改前自动生成 .bak 备份）</label>
        <select id="af-set-workspace-access">
          <option value="readwrite">读写模式（允许查看、修改、整理文件与确认后下载/安装）</option>
          <option value="readonly">只读模式（仅允许浏览目录、读源码与查日志）</option>
          <option value="disabled">关闭（仅操作画布与模型，不访问目录文件）</option>
        </select>
      </div>
      <div class="af-field">
        <label>Hugging Face 地址（可一键切换国内 HF-Mirror 镜像）</label>
        <div class="af-input-row">
          <input id="af-set-hf-endpoint" type="text" placeholder="https://huggingface.co 或 https://hf-mirror.com" />
          <button id="af-set-hf-mirror-btn" type="button" class="af-fetch-btn">切换国内镜像</button>
        </div>
      </div>
      <div class="af-field">
        <label>Hugging Face Token（可选，用于受限/需同意协议的模型）</label>
        <input id="af-set-hf-token" type="password" placeholder="hf_..." />
      </div>
      <div class="af-field">
        <label>Civitai API Key（可选，用于 C 站模型直链下载）</label>
        <input id="af-set-civitai-key" type="password" placeholder="可选填写 Civitai API Key" />
      </div>
      <div class="af-field">
        <label>自定义模型站点 / 清单链接（可选，每行一个）</label>
        <textarea id="af-set-custom-mirrors" rows="3" placeholder="例如自定义 HF 镜像站、私有模型库或 model-list.json 链接，每行一个" style="width:100%;background:var(--t3-surface-2);color:var(--t3-text);border:1px solid var(--t3-border-strong);border-radius:8px;padding:7px 9px;font-size:12px;font-family:var(--t3-mono);resize:vertical;"></textarea>
      </div>
      <div class="af-field">
        <label>模型下载器（自动优先调用本机 Gopeed / Aria2·Motrix / IDM / 自定义命令）</label>
        <div class="af-input-row">
          <select id="af-set-dl-mode">
            <option value="auto">自动选择（推荐：Gopeed → Aria2/Motrix → IDM → 自定义 → 内置）</option>
            <option value="gopeed">Gopeed（本地 HTTP API）</option>
            <option value="aria2">Aria2 / Motrix（通用 JSON-RPC）</option>
            <option value="idm">IDM（Internet Download Manager）</option>
            <option value="custom">自定义命令模板（任意 CLI 下载器）</option>
            <option value="builtin">内置流式下载（断点续传）</option>
          </select>
          <button id="af-set-dl-detect" type="button" class="af-fetch-btn">检测本机</button>
        </div>
        <div id="af-set-dl-hint" class="af-field-hint"></div>
      </div>
      <div class="af-field">
        <label>Gopeed API 地址与 Token（需在 Gopeed 设置 → API 开启，默认 127.0.0.1:9999）</label>
        <div class="af-input-row">
          <input id="af-set-gopeed-url" type="text" placeholder="http://127.0.0.1:9999" />
          <input id="af-set-gopeed-token" type="password" placeholder="API Token（可选）" style="max-width:155px;" />
        </div>
      </div>
      <div class="af-field">
        <label>Aria2 / Motrix RPC 地址与密钥（留空自动探测 Motrix 16800 与 Aria2 6800）</label>
        <div class="af-input-row">
          <input id="af-set-aria2-url" type="text" placeholder="留空自动探测，或填 http://127.0.0.1:6800/jsonrpc" />
          <input id="af-set-aria2-secret" type="password" placeholder="RPC Secret（可选）" style="max-width:155px;" />
        </div>
      </div>
      <div class="af-field">
        <label>IDM 程序路径（留空自动查找 IDMan.exe）</label>
        <input id="af-set-idm-path" type="text" placeholder="例如 C:\Program Files (x86)\Internet Download Manager\IDMan.exe" />
        <label class="af-check-row"><input id="af-set-idm-silent" type="checkbox" checked /><span>IDM 静默开始下载（不弹确认窗 /n）</span></label>
      </div>
      <div class="af-field">
        <label>自定义下载命令模板（支持任意 CLI 下载器，可用占位符：{url} {dir} {filename} {path} {proxy} {token}）</label>
        <input id="af-set-custom-dl-cmd" type="text" placeholder='例如 aria2c -x16 -s16 -d "{dir}" -o "{filename}" "{url}"' />
      </div>
      <div class="af-settings-footer">
        <button id="af-set-cancel" class="af-btn-secondary">取消</button>
        <button id="af-set-save" class="af-btn-primary">保存配置</button>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  const skillTooltip = document.createElement("div");
  skillTooltip.id = "af-skill-tooltip";
  document.body.appendChild(skillTooltip);

  dom = {
    fab,
    drawer,
    resizeHandle: drawer.querySelector("#af-resize-handle"),
    sessionSelect: drawer.querySelector("#af-session-select"),
    sessionRenameInput: drawer.querySelector("#af-session-rename-input"),
    renameSession: drawer.querySelector("#af-rename-session"),
    outputsBadge: drawer.querySelector("#af-outputs-badge"),
    bookmarkFilter: drawer.querySelector("#af-bookmark-filter"),
    findBtn: drawer.querySelector("#af-find-btn"),
    newSession: drawer.querySelector("#af-new-session"),
    deleteSession: drawer.querySelector("#af-delete-session"),
    restartBtn: drawer.querySelector("#af-restart-btn"),
    restartDialog: drawer.querySelector("#af-restart-dialog"),
    openSettings: drawer.querySelector("#af-open-settings"),
    closeDrawer: drawer.querySelector("#af-close-drawer"),
    findBar: drawer.querySelector("#af-find-bar"),
    findInput: drawer.querySelector("#af-find-input"),
    findCount: drawer.querySelector("#af-find-count"),
    findClose: drawer.querySelector("#af-find-close"),
    messages: drawer.querySelector("#af-messages"),
    skillsView: drawer.querySelector("#af-skills-view"),
    toast: drawer.querySelector("#af-toast"),
    composerWrap: drawer.querySelector(".af-composer-wrap"),
    composerBox: drawer.querySelector(".af-composer-box"),
    attachBar: drawer.querySelector("#af-attach-bar"),
    fileInput: drawer.querySelector("#af-file-input"),
    wfFileInput: drawer.querySelector("#af-wf-file-input"),
    suggestMenu: drawer.querySelector("#af-suggest-menu"),
    inputBackdrop: drawer.querySelector("#af-input-backdrop"),
    input: drawer.querySelector("#af-input"),
    addBtn: drawer.querySelector("#af-add-btn"),
    skillsBtn: drawer.querySelector("#af-skills-btn"),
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
    backdrop,
    skillTooltip
  };

  bindEvents();
}

let _workspaceAnimTimer = null;
let _workspaceResizeTimer = null;

function triggerComfyCanvasResize() {
  try {
    if (typeof app?.resizeCanvas === "function") {
      app.resizeCanvas();
    } else if (typeof app?.canvas?.resize === "function") {
      app.canvas.resize();
    }
    app?.graph?.setDirtyCanvas?.(true, true);
  } catch {
    // ignore
  }
  try {
    window.dispatchEvent(new Event("resize"));
  } catch {
    // ignore
  }
}

function syncWorkspaceLayout(animate = true) {
  const root = document.documentElement;
  const drawerWidth = state.open
    ? Math.round(dom.drawer.getBoundingClientRect().width || parseFloat(dom.drawer.style.width) || 490)
    : 0;
  if (animate) {
    root.classList.add("af-workspace-animating");
    if (_workspaceAnimTimer) clearTimeout(_workspaceAnimTimer);
    _workspaceAnimTimer = setTimeout(() => {
      root.classList.remove("af-workspace-animating");
    }, 260);
  }
  root.style.setProperty("--af-drawer-offset", `${drawerWidth}px`);
  root.classList.toggle("af-workspace-pushed", state.open);
  requestAnimationFrame(() => triggerComfyCanvasResize());
  if (_workspaceResizeTimer) clearTimeout(_workspaceResizeTimer);
  _workspaceResizeTimer = setTimeout(() => triggerComfyCanvasResize(), animate ? 240 : 30);
}

function scrollMessagesToBottom() {
  if (!dom.messages) return;
  dom.messages.scrollTop = dom.messages.scrollHeight;
  requestAnimationFrame(() => {
    if (dom.messages) dom.messages.scrollTop = dom.messages.scrollHeight;
  });
}

function toggleDrawer(force) {
  state.open = typeof force === "boolean" ? force : !state.open;
  dom.drawer.classList.toggle("open", state.open);
  dom.fab.style.display = state.open ? "none" : "inline-flex";
  syncWorkspaceLayout(true);
  if (state.open) {
    renderAll();
    scrollMessagesToBottom();
    setTimeout(() => {
      scrollMessagesToBottom();
      dom.input.focus();
    }, 60);
  } else {
    hideSkillTooltip();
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

  const hasDraft = Boolean(dom.input?.value.trim()) || state.pendingAttachments.length > 0;
  const isSteerMode = state.isSending && hasDraft;
  dom.sendBtn.classList.toggle("stop", state.isSending && !isSteerMode);
  dom.sendBtn.classList.toggle("steer", isSteerMode);
  dom.sendBtn.innerHTML = isSteerMode ? ICONS.send : state.isSending ? ICONS.stop : ICONS.send;
  dom.sendBtn.title = isSteerMode ? "运行中直接引导 (Enter)" : state.isSending ? "停止生成" : "发送 (Enter)";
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

function isMostlyEnglishText(text) {
  const s = String(text || "").trim();
  if (s.length < 24) return false;
  const latin = (s.match(/[A-Za-z]/g) || []).length;
  const cjk = (s.match(/[\u4e00-\u9fff]/g) || []).length;
  return latin >= 20 && latin > cjk * 3;
}

function summarizeStepArgs(tool, args) {
  if (!args || typeof args !== "object") return "";
  const clip = (v, n = 42) => {
    const str = String(v ?? "").replace(/\s+/g, " ").trim();
    return str.length > n ? str.slice(0, n) + "…" : str;
  };
  if (tool === "list_comfy_dir") return clip(args.path || "/");
  if (tool === "read_comfy_file") {
    const rng = args.start_line || args.end_line ? ` (L${args.start_line || 1}-${args.end_line || ""})` : "";
    return clip((args.path || "") + rng);
  }
  if (tool === "search_comfy_files") return clip(args.query || args.pattern || args.path || "");
  if (tool === "edit_comfy_file" || tool === "write_comfy_file") return clip(args.path || "");
  if (tool === "get_node_info") return clip(args.class_type || "");
  if (tool === "search_node_types" || tool === "search_online_models" || tool === "search_online_nodes") return clip(args.query || "");
  if (tool === "list_comfy_models") return clip(args.category || "全部模型");
  if (tool === "add_node") return clip(args.title ? `${args.class_type} (${args.title})` : args.class_type || "");
  if (tool === "update_node") {
    const keys = args.widgets && typeof args.widgets === "object" ? Object.keys(args.widgets).slice(0, 3).join(", ") : "";
    return clip(`#${args.node_id ?? ""}${keys ? " · " + keys : ""}`);
  }
  if (tool === "connect_nodes") return clip(`#${args.from_node ?? ""} → #${args.to_node ?? ""}${args.to_input ? "." + args.to_input : ""}`);
  if (tool === "remove_node") return clip(`#${args.node_id ?? ""}`);
  if (tool === "download_comfy_file") return clip(args.target_path || args.url || "");
  if (tool === "install_comfy_node") return clip(args.folder_name || args.repo_url || "");
  if (tool === "run_comfy_command") return clip(args.command || "");
  if (tool === "manage_comfy_files") return clip(args.summary || `${(args.operations || []).length} 项文件操作`);
  for (const v of Object.values(args)) {
    if (typeof v === "string" && v.trim()) return clip(v);
    if (typeof v === "number") return String(v);
  }
  return "";
}

function clipStepJson(val, maxLen = 4000) {
  if (val == null) return "";
  try {
    let text = typeof val === "string" ? val : JSON.stringify(val, null, 2);
    if (text.length > maxLen) text = text.slice(0, maxLen) + "\n…（已截断）";
    return text;
  } catch {
    return String(val).slice(0, maxLen);
  }
}

function formatStepResultPreview(res) {
  if (res == null) return "";
  if (typeof res === "string") return clipStepJson(res, 4000);
  if (typeof res !== "object") return String(res);
  const clone = { ...res };
  if (clone.attachment && typeof clone.attachment === "object") {
    clone.attachment = {
      name: clone.attachment.name,
      comfyFilename: clone.attachment.comfyFilename,
      kind: clone.attachment.kind,
      size: clone.attachment.size
    };
  }
  return clipStepJson(clone, 4000);
}

function findCleanTranslateBoundary(raw, startIdx, forceAll = false) {
  if (forceAll) return raw.length;
  const pending = raw.slice(startIdx);
  if (pending.length < 36) return startIdx;
  const minStep = 24;
  const lastNl = pending.lastIndexOf("\n");
  if (lastNl >= minStep) return startIdx + lastNl + 1;
  let best = -1;
  const rx = /[.!?。！？；](?:\s|$)/g;
  let m;
  while ((m = rx.exec(pending)) !== null) {
    if (m.index + m[0].length >= minStep) {
      best = m.index + m[0].length;
    }
  }
  if (best > 0) return startIdx + best;
  if (pending.length >= 200) {
    const sp = pending.lastIndexOf(" ");
    if (sp >= minStep) return startIdx + sp + 1;
    return raw.length;
  }
  return startIdx;
}

function scheduleStreamingThoughtTranslate(msg, immediate = false) {
  if (!msg || !msg.thinking || state.config?.autoTranslateThought === false) return;
  if (msg._translateTimer) {
    clearTimeout(msg._translateTimer);
    msg._translateTimer = null;
  }
  if (immediate) {
    pumpStreamingThoughtTranslate(msg, !msg.streaming);
    return;
  }
  msg._translateTimer = setTimeout(() => {
    msg._translateTimer = null;
    pumpStreamingThoughtTranslate(msg, !msg.streaming);
  }, 1100);
}

async function pumpStreamingThoughtTranslate(msg, forceAll = false) {
  if (!msg || !msg.thinking) return;
  if (state.config?.autoTranslateThought === false && msg.streaming) return;
  if (msg._translatePending) {
    if (forceAll) msg._translateForceAfter = true;
    return;
  }
  const startIdx = Number.isFinite(msg._translatedOffset) ? msg._translatedOffset : 0;
  if (startIdx >= msg.thinking.length) {
    if (!msg.streaming && msg.thinkingZh) saveSessions();
    return;
  }
  if (startIdx === 0 && !isMostlyEnglishText(msg.thinking)) {
    return;
  }
  const endIdx = findCleanTranslateBoundary(msg.thinking, startIdx, forceAll);
  if (endIdx <= startIdx) return;

  const chunk = msg.thinking.slice(startIdx, endIdx);
  if (!chunk.trim()) {
    msg._translatedOffset = endIdx;
    return;
  }

  msg._translatePending = true;
  msg.thinkingTranslating = true;
  renderMessages();
  try {
    const r = await api.fetchApi(`${API_PREFIX}/translate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: chunk })
    });
    const data = await r.json();
    if (data?.ok && data.translated) {
      const prev = msg.thinkingZh || "";
      const sep = prev ? (chunk.startsWith("\n") || prev.endsWith("\n") ? "\n" : " ") : "";
      msg.thinkingZh = prev + sep + data.translated;
      msg._translatedOffset = endIdx;
      if (msg.showThinkingOrig == null) msg.showThinkingOrig = false;
      if (!msg.streaming) saveSessions();
    }
  } catch {
    // ignore transient streaming translate error
  } finally {
    msg._translatePending = false;
    msg.thinkingTranslating = false;
    renderMessages();
    if (msg.streaming && dom.messages) {
      const nearBottom = dom.messages.scrollHeight - dom.messages.scrollTop - dom.messages.clientHeight < 140;
      if (nearBottom) dom.messages.scrollTop = dom.messages.scrollHeight;
    }
    const shouldForce = Boolean(msg._translateForceAfter) || !msg.streaming;
    msg._translateForceAfter = false;
    if ((msg._translatedOffset || 0) < (msg.thinking || "").length) {
      if (shouldForce) {
        pumpStreamingThoughtTranslate(msg, true);
      } else {
        scheduleStreamingThoughtTranslate(msg, false);
      }
    }
  }
}

async function translateMessageThought(msg, silent = false) {
  if (!msg || !msg.thinking || msg.thinkingTranslating || msg._translatePending) return;
  msg._translatePending = true;
  msg.thinkingTranslating = true;
  renderMessages();
  try {
    const r = await api.fetchApi(`${API_PREFIX}/translate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: msg.thinking })
    });
    const data = await r.json();
    if (data?.ok && data.translated) {
      msg.thinkingZh = data.translated;
      msg._translatedOffset = msg.thinking.length;
      msg.showThinkingOrig = false;
      saveSessions();
    } else if (!silent) {
      showToast(data?.error || "翻译失败，请稍后重试");
    }
  } catch (err) {
    if (!silent) showToast(`翻译失败：${err?.message || err}`);
  } finally {
    msg._translatePending = false;
    msg.thinkingTranslating = false;
    renderMessages();
  }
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
        const atts = Array.isArray(m.attachments) ? m.attachments : [];
        const attsHtml = atts.length
          ? `<div class="af-msg-attachments">${atts
              .map((a) => {
                if (a.kind === "workflow-tab" || a.tabName) {
                  const label = a.tabName || a.name;
                  return `<button type="button" class="af-msg-att-wf" data-focus-wf-key="${escapeHtml(a.tabKey || "")}" data-focus-wf-path="${escapeHtml(a.tabPath || "")}" data-focus-wf-name="${escapeHtml(label)}" title="点击切换到该工作流页签">${ICONS.workflow}<span>${escapeHtml(label)}</span></button>`;
                }
                return a.kind === "image" && a.previewUrl
                  ? `<img class="af-msg-att-img" src="${escapeHtml(a.previewUrl)}" title="${escapeHtml(a.comfyFilename || a.name)}" alt="" />`
                  : `<span class="af-msg-att-file">📎 ${escapeHtml(a.name)}</span>`;
              })
              .join("")}</div>`
          : "";
        return `
          <div class="af-turn-user ${m.bookmarked ? "bookmarked" : ""}" data-msg-id="${escapeHtml(m.id)}">
            ${attsHtml}
            <div class="af-user-bubble">${highlightSkillsInText(m.content || "")}</div>
            <div class="af-msg-actions right">
              ${m.steered ? '<span class="af-steer-badge">运行中引导</span>' : ""}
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
        .map((st, sIdx) => {
          const stClass = st.running ? "running" : st.ok ? "ok" : "err";
          const stText = st.running ? "执行中..." : st.ok ? "✓" : "✕";
          const summary = st.summary || summarizeStepArgs(st.tool, st.args);
          const durTxt = !st.running && typeof st.elapsedMs === "number" && st.elapsedMs >= 50
            ? `${(st.elapsedMs / 1000).toFixed(1)}s`
            : "";
          const hasArgs = st.args && typeof st.args === "object" && Object.keys(st.args).length > 0;
          const hasResult = Boolean(st.resultPreview || st.error);
          const expanded = Boolean(st.expanded);
          const nodeJumpHtml =
            st.targetNodeId != null
              ? `<button type="button" class="af-step-node-chip" data-focus-node="${escapeHtml(st.targetNodeId)}" title="点击定位到画布节点 #${escapeHtml(st.targetNodeId)}">#${escapeHtml(st.targetNodeId)}</button>`
              : "";
          const detailHtml = expanded
            ? `
              <div class="af-step-detail">
                ${
                  hasArgs
                    ? `<div class="af-step-detail-sec"><div class="af-step-detail-title">调用参数 (${escapeHtml(st.tool || "")})</div><pre class="af-step-detail-pre">${escapeHtml(clipStepJson(st.args, 2400))}</pre></div>`
                    : ""
                }
                ${
                  st.error
                    ? `<div class="af-step-detail-sec"><div class="af-step-detail-title err">错误信息</div><pre class="af-step-detail-pre err">${escapeHtml(st.error)}</pre></div>`
                    : hasResult
                    ? `<div class="af-step-detail-sec"><div class="af-step-detail-title">返回结果</div><pre class="af-step-detail-pre">${escapeHtml(st.resultPreview)}</pre></div>`
                    : st.running
                    ? `<div class="af-step-detail-empty">正在执行中…</div>`
                    : !hasArgs
                    ? `<div class="af-step-detail-empty">（该步骤无额外详情，或为旧版本历史记录）</div>`
                    : ""
                }
              </div>
            `
            : "";
          return `
            <div class="af-step-item ${expanded ? "expanded" : ""}">
              <div class="af-step-row clickable" data-toggle-step-msg="${escapeHtml(m.id)}" data-toggle-step-idx="${sIdx}" title="点击展开/收起本步详情">
                <span class="af-step-left">
                  <span class="af-step-chevron">›</span>
                  <span class="af-step-name">${escapeHtml(st.label || st.tool)}</span>
                  ${summary ? `<span class="af-step-sub">${escapeHtml(summary)}</span>` : ""}
                  ${nodeJumpHtml}
                </span>
                <span class="af-step-right">
                  ${durTxt ? `<span class="af-step-dur">${durTxt}</span>` : ""}
                  <span class="af-step-status ${stClass}">${stText}</span>
                </span>
              </div>
              ${detailHtml}
            </div>
          `;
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

      const approvals = Array.isArray(m.approvals) ? m.approvals : [];
      const approvalsHtml = approvals
        .map((ap) => {
          const st = ap.status || "pending";
          const badge = st === "approved" ? "已确认执行" : st === "rejected" ? "已取消" : "等待你的确认";
          const opsHtml = (ap.operations || [])
            .map((op) => {
              const tagCls = op.action === "delete" ? "delete" : "";
              const pathHtml =
                op.action === "mkdir"
                  ? `<span class="af-op-path">${escapeHtml(op.target || op.source)}</span>`
                  : op.action === "delete" || op.action === "command"
                  ? `<span class="af-op-path">${escapeHtml(op.source)}</span>`
                  : `<span class="af-op-path">${escapeHtml(op.source)}</span><span class="af-op-arrow">→</span><span class="af-op-path">${escapeHtml(op.target)}</span>`;
              return `
                <div class="af-confirm-op">
                  <div class="af-confirm-op-top">
                    <span class="af-op-tag ${tagCls}">${escapeHtml(op.actionLabel || op.action)}</span>
                    ${op.size ? `<span class="af-op-size">${escapeHtml(op.size)}</span>` : ""}
                    ${op.overwrite ? `<span class="af-op-size">允许覆盖</span>` : ""}
                  </div>
                  <div>${pathHtml}</div>
                  ${op.reason ? `<div class="af-op-reason">${escapeHtml(op.reason)}</div>` : ""}
                  ${op.warning ? `<div class="af-op-warn">⚠ ${escapeHtml(op.warning)}</div>` : ""}
                </div>
              `;
            })
            .join("");
          const dlOpts = Array.isArray(ap.downloaderOptions) ? ap.downloaderOptions : [];
          const selectedDl = ap.downloader || dlOpts.find((o) => o.available)?.id || "builtin";
          const dlSelectorHtml =
            ap.tool === "download_comfy_file" && dlOpts.length
              ? `
                <div class="af-confirm-dl-row">
                  <span class="af-confirm-dl-label">下载方式：</span>
                  <div class="af-confirm-dl-pills">
                    ${dlOpts
                      .map(
                        (opt) => `
                          <button type="button" class="af-dl-pill ${selectedDl === opt.id ? "active" : ""} ${opt.available ? "" : "unavailable"}" data-confirm-dl-call="${escapeHtml(ap.callId)}" data-confirm-dl="${escapeHtml(opt.id)}" ${st !== "pending" ? "disabled" : ""} title="${escapeHtml(opt.detail || "")}">
                            <span>${escapeHtml(opt.label)}</span>
                            ${opt.detail ? `<span class="af-dl-pill-sub">${escapeHtml(opt.detail)}</span>` : ""}
                          </button>
                        `
                      )
                      .join("")}
                  </div>
                </div>
              `
              : "";
          const selectedOpt = dlOpts.find((o) => o.id === selectedDl);
          const approveLabel =
            ap.tool === "download_comfy_file" && dlOpts.length
              ? selectedDl === "gopeed"
                ? "用 Gopeed 下载"
                : selectedDl === "aria2"
                ? `用 ${selectedOpt?.label || "Aria2/Motrix"} 下载`
                : selectedDl === "idm"
                ? "用 IDM 下载"
                : selectedDl === "custom"
                ? "用自定义命令下载"
                : "用内置方式下载"
              : "确认执行";
          return `
            <div class="af-confirm-card ${st}">
              <div class="af-confirm-head">
                <span class="af-confirm-badge">${badge}</span>
                <span class="af-op-size">共 ${(ap.operations || []).length} 项操作</span>
              </div>
              <div class="af-confirm-summary">${escapeHtml(ap.summary || "文件操作确认")}</div>
              <div class="af-confirm-ops">${opsHtml}</div>
              ${dlSelectorHtml}
              ${
                st === "pending"
                  ? `
                    <div class="af-confirm-actions">
                      <button type="button" class="af-confirm-btn approve" data-confirm-call="${escapeHtml(ap.callId)}" data-confirm-ok="1">${approveLabel}</button>
                      <button type="button" class="af-confirm-btn reject" data-confirm-call="${escapeHtml(ap.callId)}" data-confirm-ok="0">取消</button>
                    </div>
                  `
                  : ""
              }
            </div>
          `;
        })
        .join("");

      const showThoughtBar = Boolean(m.thinking) && (Boolean(m.thinkingZh) || isMostlyEnglishText(m.thinking));
      let displayedThought = m.thinking;
      if (m.thinkingZh && !m.showThinkingOrig) {
        const tailOffset = Number.isFinite(m._translatedOffset) ? m._translatedOffset : m.thinking.length;
        const untranslatedTail = m.streaming && tailOffset < m.thinking.length ? m.thinking.slice(tailOffset).trim() : "";
        displayedThought = untranslatedTail ? `${m.thinkingZh}\n${untranslatedTail}` : m.thinkingZh;
      }
      const thoughtBarHtml = showThoughtBar
        ? `
          <div class="af-thought-bar">
            <span class="af-thought-bar-label">${
              m.thinkingZh && !m.showThinkingOrig
                ? m.streaming
                  ? "思考过程（实时译为中文）"
                  : "思考过程（中文译文）"
                : "思考过程（原文）"
            }</span>
            <button type="button" class="af-thought-lang-btn" data-toggle-thought-lang="${escapeHtml(m.id)}" ${m.thinkingTranslating && !m.thinkingZh ? "disabled" : ""}>
              ${m.thinkingTranslating && !m.thinkingZh ? "翻译中..." : m.thinkingZh ? (m.showThinkingOrig ? "显示中文" : "查看原文") : "译为中文"}
            </button>
          </div>
        `
        : "";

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
                    ${thoughtBarHtml}
                    ${displayedThought ? `<div class="af-thought-text">${escapeHtml(displayedThought)}</div>` : ""}
                    ${stepsHtml ? `<div class="af-step-list">${stepsHtml}</div>` : ""}
                  </div>
                </div>
              `
              : ""
          }
          ${approvalsHtml}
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

let _toastTimer = null;
function showToast(msg) {
  if (!dom.toast) return;
  dom.toast.textContent = msg;
  dom.toast.classList.add("show");
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => dom.toast?.classList.remove("show"), 3200);
}

async function fetchSkills() {
  try {
    const r = await api.fetchApi(`${API_PREFIX}/skills`);
    const data = await r.json();
    state.userSkills = Array.isArray(data.userSkills) ? data.userSkills : [];
    state.builtinSkills = Array.isArray(data.builtinSkills) ? data.builtinSkills : [];
    const all = [...state.userSkills, ...state.builtinSkills];
    if (all.length && !all.some((s) => s.id === state.selectedSkillId)) {
      state.selectedSkillId = all[0].id;
    }
    if (state.skillsViewOpen) renderSkillsView();
    if (state.activePopover === "skills") renderComposerPopover();
  } catch {
    // ignore
  }
}

async function deleteUserSkill(skillId) {
  try {
    const r = await api.fetchApi(`${API_PREFIX}/skills/${encodeURIComponent(skillId)}`, { method: "DELETE" });
    const data = await r.json();
    if (Array.isArray(data.userSkills)) state.userSkills = data.userSkills;
    if (Array.isArray(data.builtinSkills)) state.builtinSkills = data.builtinSkills;
    showToast("已删除自定义技能");
    renderSkillsView();
  } catch (err) {
    showToast(`删除失败: ${err?.message || err}`);
  }
}

function matchSkillsInText(text) {
  const raw = String(text || "");
  const tokens = (raw.match(/(?:^|\s)(\/[^\s,，。；;]+)/g) || []).map((t) => t.trim().toLowerCase());
  if (!tokens.length) return [];
  const all = [...(state.userSkills || []), ...(state.builtinSkills || [])];
  return all.filter((s) => {
    const keys = [s.command, `/${s.name}`, ...(s.aliases || [])].filter(Boolean).map((x) => x.toLowerCase());
    return keys.some((k) => tokens.includes(k));
  });
}

async function startAgentCreateSkill(requirement) {
  state.skillsViewOpen = false;
  state.skillCreatorOpen = false;
  renderSkillsView();
  const prompt =
    `请根据我的以下工作方式和需求，帮我设计一条可复用的 ComfyUI 自定义技能，并直接调用 save_user_skill 工具保存下来：\n` +
    `需求描述：${requirement}\n` +
    `要求：给出简洁清晰的中文或英文技能名（如 /名称）、适用触发条件（summary）和完整可执行的步骤指令（instructions），保存后告诉我怎么用 /命令 调用。`;
  await sendPrompt(prompt);
}

function openComfyAssetsPanel() {
  let opened = false;
  try {
    const mgr = app?.extensionManager?.sidebarTab;
    if (mgr && typeof mgr.toggleSidebarTab === "function") {
      const tabs = mgr.sidebarTabs || [];
      const target =
        tabs.find((t) => /asset|media|library|resource|queue/i.test(String(t.id || ""))) ||
        tabs.find((t) => /资源|资产|队列|素材/.test(String(t.title || t.tooltip || "")));
      if (target?.id) {
        mgr.toggleSidebarTab(target.id);
        opened = true;
      } else {
        try {
          mgr.toggleSidebarTab("assets");
          opened = true;
        } catch {
          // ignore
        }
      }
    }
  } catch {
    // ignore
  }
  if (!opened) {
    const candidates = Array.from(document.querySelectorAll("button, [role='tab'], .side-bar-button"));
    const btn = candidates.find((el) => {
      if (dom.drawer.contains(el)) return false;
      const label = `${el.getAttribute("aria-label") || ""} ${el.getAttribute("title") || ""} ${el.textContent || ""}`;
      return /assets|资源|资产|媒体|queue|队列/i.test(label);
    });
    if (btn) {
      btn.click();
      opened = true;
    }
  }
  dom.composerBox.classList.add("drag-over");
  setTimeout(() => dom.composerBox.classList.remove("drag-over"), 1800);
  showToast(
    opened
      ? "已打开 ComfyUI 资源面板，直接将图片或文件拖入下方输入框即可"
      : "可直接从 ComfyUI 左侧资源/队列面板或电脑文件夹拖拽图片、JSON 到输入框"
  );
}

function insertSelectedNodesOrTriggerAt() {
  const selected = Object.values(app?.canvas?.selected_nodes || {});
  if (selected.length) {
    const refs = selected.map((n) => `#${n.id}(${n.type || n.title || "Node"})`).join(" ");
    const v = dom.input.value;
    dom.input.value = v && !v.endsWith(" ") ? `${v} ${refs} ` : `${v}${refs} `;
    dom.input.focus();
    showToast(`已引用选中的 ${selected.length} 个画布节点`);
  } else {
    const v = dom.input.value;
    dom.input.value = v && !v.endsWith(" ") ? `${v} @` : `${v}@`;
    dom.input.focus();
    updateSuggestMenu();
  }
}

let cachedOpenWorkflowTabs = [];

function findSkillByCommand(cmd) {
  const target = String(cmd || "").trim().toLowerCase();
  if (!target) return null;
  const all = [...(state.userSkills || []), ...(state.builtinSkills || [])];
  return (
    all.find((s) => {
      const keys = [s.command, `/${s.name}`, ...(s.aliases || [])]
        .filter(Boolean)
        .map((x) => String(x).trim().toLowerCase());
      return keys.includes(target);
    }) || null
  );
}

function highlightSkillsInText(raw) {
  const text = String(raw || "");
  const rx = /(^|[\s(（\[【])(\/[^\s,;，；。!?！？)\]】]+)/g;
  let out = "";
  let last = 0;
  let m;
  while ((m = rx.exec(text)) !== null) {
    const fullIdx = m.index;
    const lead = m[1];
    const tok = m[2];
    out += escapeHtml(text.slice(last, fullIdx)) + escapeHtml(lead);
    const skill = findSkillByCommand(tok);
    if (skill) {
      out += `<span class="af-skill-token" data-skill-cmd="${escapeHtml(skill.command || tok)}">${escapeHtml(tok)}</span>`;
    } else {
      out += escapeHtml(tok);
    }
    last = fullIdx + m[0].length;
  }
  out += escapeHtml(text.slice(last));
  return out;
}

function syncInputBackdrop() {
  if (!dom.inputBackdrop || !dom.input) return;
  const val = dom.input.value || "";
  dom.inputBackdrop.innerHTML = highlightSkillsInText(val) + (val.endsWith("\n") ? " " : "");
  dom.inputBackdrop.scrollTop = dom.input.scrollTop;
  if (state.isSending) updateComposerFooter();
}

function showSkillTooltip(skill, rect) {
  if (!dom.skillTooltip || !skill || !rect) return;
  const cmd = skill.command || `/${skill.name}`;
  const summary = skill.summary || skill.instructions || "暂无详情";
  dom.skillTooltip.innerHTML = `<div class="af-skill-tip-cmd">${escapeHtml(cmd)}</div><div>${escapeHtml(summary)}</div>`;
  dom.skillTooltip.classList.add("open");
  const tipW = dom.skillTooltip.offsetWidth || 280;
  const tipH = dom.skillTooltip.offsetHeight || 90;
  let left = rect.left;
  if (left + tipW > window.innerWidth - 12) left = window.innerWidth - tipW - 12;
  if (left < 12) left = 12;
  let top = rect.top - tipH - 10;
  if (top < 12) top = rect.bottom + 10;
  dom.skillTooltip.style.left = `${Math.round(left)}px`;
  dom.skillTooltip.style.top = `${Math.round(top)}px`;
}

function hideSkillTooltip() {
  if (dom.skillTooltip) dom.skillTooltip.classList.remove("open");
}

function getOpenWorkflowTabs() {
  const tabs = [];
  const seen = new Set();
  try {
    const mgr = app?.extensionManager?.workflow || app?.workflowManager || null;
    const rawList = mgr?.openWorkflows || mgr?.workflows || [];
    const activeWf = mgr?.activeWorkflow || null;
    if (Array.isArray(rawList) && rawList.length) {
      for (const wf of rawList) {
        const key = String(wf?.key || wf?.path || wf?.fullFilename || wf?.filename || "");
        const path = String(wf?.path || wf?.fullFilename || "");
        const name = String(wf?.filename || wf?.name || wf?.key || "Unsaved Workflow").replace(/\.json$/i, "");
        const dedup = key || name;
        if (seen.has(dedup)) continue;
        seen.add(dedup);
        const isActive = Boolean(
          activeWf &&
            (activeWf === wf ||
              (activeWf.key && activeWf.key === wf?.key) ||
              (activeWf.path && activeWf.path === wf?.path))
        );
        tabs.push({ key, path, name, isActive, wfObj: wf, domEl: null });
      }
    }
  } catch {
    // fallback to DOM scan
  }

  if (!tabs.length) {
    const selectors = [
      ".workflow-tabs-container .p-togglebutton",
      ".comfyui-workflows-tabs .p-togglebutton",
      ".workflow-tab",
      "[data-workflow-path]"
    ];
    const els = Array.from(document.querySelectorAll(selectors.join(", ")));
    for (const el of els) {
      if (dom.drawer && dom.drawer.contains(el)) continue;
      const rawText = (el.textContent || "").replace(/\s+/g, " ").trim();
      const name = rawText.replace(/^[•*]\s*/, "").replace(/\s*[×✕]$/, "").trim();
      if (!name) continue;
      const path = el.getAttribute("data-workflow-path") || "";
      const key = path || name;
      if (seen.has(key)) continue;
      seen.add(key);
      const isActive =
        el.getAttribute("aria-pressed") === "true" ||
        el.classList.contains("p-togglebutton-checked") ||
        el.classList.contains("active");
      tabs.push({ key, path, name, isActive, wfObj: null, domEl: el });
    }
  }

  tabs.sort((a, b) => Number(a.isActive) - Number(b.isActive));
  return tabs;
}

function attachWorkflowTab(tabInfo) {
  if (!tabInfo) return;
  let wfJson = null;
  try {
    if (tabInfo.isActive) {
      wfJson = app?.graph?.serialize ? app.graph.serialize() : getLiveGraphSnapshot();
    } else if (tabInfo.wfObj) {
      const w = tabInfo.wfObj;
      wfJson = w.activeState || w.changeTracker?.activeState || w.initialState || null;
      if (!wfJson && typeof w.content === "string" && w.content.trim().startsWith("{")) {
        wfJson = JSON.parse(w.content);
      }
    }
  } catch {
    wfJson = null;
  }

  const jsonStr = wfJson ? JSON.stringify(wfJson, null, 2) : "";
  const displayName = tabInfo.name || "Unsaved Workflow";
  const att = {
    id: `att_wftab_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    name: displayName,
    comfyFilename: "",
    localPath: "",
    kind: "workflow-tab",
    tabKey: tabInfo.key || "",
    tabPath: tabInfo.path || "",
    tabName: displayName,
    mimeType: "application/json",
    size: jsonStr.length,
    previewUrl: "",
    textPreview: jsonStr
      ? jsonStr.slice(0, 14000)
      : `[ComfyUI 页签工作流引用: ${displayName}${tabInfo.path ? ` (${tabInfo.path})` : ""}]`
  };
  state.pendingAttachments.push(att);
  renderAttachmentBar();
  showToast(`已附加工作流页签：${displayName}（点击标签可跳转定位）`);
}

function focusWorkflowTab(tabKey, tabPath, tabName) {
  let switched = false;
  try {
    const mgr = app?.extensionManager?.workflow || app?.workflowManager || null;
    const rawList = mgr?.openWorkflows || mgr?.workflows || [];
    if (Array.isArray(rawList) && rawList.length) {
      const target = rawList.find((wf) => {
        const k = String(wf?.key || "");
        const p = String(wf?.path || wf?.fullFilename || "");
        const n = String(wf?.filename || wf?.name || wf?.key || "").replace(/\.json$/i, "");
        return (tabKey && k === tabKey) || (tabPath && p === tabPath) || (tabName && n === tabName);
      });
      if (target) {
        if (typeof mgr.openWorkflow === "function") {
          mgr.openWorkflow(target);
          switched = true;
        } else if (typeof mgr.focusWorkflow === "function") {
          mgr.focusWorkflow(target);
          switched = true;
        } else if (typeof mgr.setActiveWorkflow === "function") {
          mgr.setActiveWorkflow(target);
          switched = true;
        }
      }
    }
  } catch {
    switched = false;
  }

  if (!switched) {
    const selectors = [
      ".workflow-tabs-container .p-togglebutton",
      ".comfyui-workflows-tabs .p-togglebutton",
      ".workflow-tab",
      "[data-workflow-path]"
    ];
    const els = Array.from(document.querySelectorAll(selectors.join(", ")));
    const hit = els.find((el) => {
      if (dom.drawer && dom.drawer.contains(el)) return false;
      const p = el.getAttribute("data-workflow-path") || "";
      const txt = (el.textContent || "").replace(/\s+/g, " ").replace(/^[•*]\s*/, "").replace(/\s*[×✕]$/, "").trim();
      return (tabPath && p === tabPath) || (tabName && txt === tabName);
    });
    if (hit) {
      hit.click();
      switched = true;
    }
  }

  showToast(
    switched
      ? `已定位到工作流页签：${tabName || tabKey || "工作流"}`
      : `未找到对应工作流页签（可能已关闭）：${tabName || tabKey || "工作流"}`
  );
}

function attachCurrentCanvasWorkflow() {
  try {
    const tabs = getOpenWorkflowTabs();
    const active = tabs.find((t) => t.isActive);
    if (active) {
      attachWorkflowTab(active);
      return;
    }
    const wf = app?.graph?.serialize ? app.graph.serialize() : getLiveGraphSnapshot();
    const jsonStr = JSON.stringify(wf, null, 2);
    const att = {
      id: `att_wf_${Date.now()}`,
      name: `Unsaved Workflow (${(wf?.nodes || []).length} nodes)`,
      comfyFilename: "",
      localPath: "",
      kind: "workflow-tab",
      tabKey: "",
      tabPath: "",
      tabName: "Unsaved Workflow",
      mimeType: "application/json",
      size: jsonStr.length,
      previewUrl: "",
      textPreview: jsonStr.slice(0, 14000)
    };
    state.pendingAttachments.push(att);
    renderAttachmentBar();
    showToast("已附加当前画布完整工作流 JSON");
  } catch (err) {
    showToast(`读取画布工作流失败: ${err?.message || err}`);
  }
}

async function uploadLocalFile(file) {
  if (!file) return;
  state.uploadingCount += 1;
  renderAttachmentBar();
  try {
    const fd = new FormData();
    fd.append("file", file, file.name || "upload.png");
    const r = await api.fetchApi(`${API_PREFIX}/upload`, {
      method: "POST",
      body: fd
    });
    const data = await r.json();
    if (!data.ok || !data.attachment) {
      throw new Error(data.error || "上传失败");
    }
    state.pendingAttachments.push(data.attachment);
    showToast(
      data.attachment.comfyFilename
        ? `已上传 ${data.attachment.name}（已存入 ComfyUI input）`
        : `已附加文件 ${data.attachment.name}`
    );
  } catch (err) {
    showToast(`上传失败: ${err?.message || err}`);
  } finally {
    state.uploadingCount = Math.max(0, state.uploadingCount - 1);
    renderAttachmentBar();
  }
}

async function attachComfyAssetByName(filename, subfolder = "", type = "input") {
  const comfyFn = subfolder ? `${subfolder}/${filename}` : filename;
  const isImg = /\.(png|jpe?g|webp|gif|bmp)$/i.test(filename);
  const previewUrl = isImg
    ? `/view?filename=${encodeURIComponent(filename)}&subfolder=${encodeURIComponent(subfolder)}&type=${encodeURIComponent(type)}`
    : "";
  state.pendingAttachments.push({
    id: `att_asset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: filename,
    comfyFilename: comfyFn,
    localPath: "",
    kind: isImg ? "image" : "file",
    mimeType: isImg ? "image/png" : "application/octet-stream",
    size: 0,
    previewUrl,
    textPreview: ""
  });
  renderAttachmentBar();
  showToast(`已从资源面板拖入 ${filename}`);
}

function renderAttachmentBar() {
  if (!dom.attachBar) return;
  const items = state.pendingAttachments || [];
  if (!items.length && !state.uploadingCount) {
    dom.attachBar.classList.remove("has-items");
    dom.attachBar.innerHTML = "";
    if (state.isSending) updateComposerFooter();
    return;
  }
  const chips = items.map((a) => {
    if (a.kind === "workflow-tab" || a.tabName) {
      const label = a.tabName || a.name;
      return `
        <span class="af-attach-chip wf-tab-chip" data-focus-wf-key="${escapeHtml(a.tabKey || "")}" data-focus-wf-path="${escapeHtml(a.tabPath || "")}" data-focus-wf-name="${escapeHtml(label)}" title="点击切换到工作流页签：${escapeHtml(label)}">
          ${ICONS.workflow}
          <span class="af-attach-name">${escapeHtml(label)}</span>
          <button class="af-attach-rm" data-rm-att="${escapeHtml(a.id)}" title="移除">×</button>
        </span>
      `;
    }
    const thumb =
      a.kind === "image" && a.previewUrl
        ? `<img class="af-attach-thumb" src="${escapeHtml(a.previewUrl)}" alt="" />`
        : `<span class="af-attach-icon">${a.kind === "workflow" ? "WF" : a.kind === "image" ? "IMG" : "FILE"}</span>`;
    return `
      <span class="af-attach-chip" title="${escapeHtml(a.comfyFilename || a.name)}">
        ${thumb}
        <span class="af-attach-name">${escapeHtml(a.name)}</span>
        <button class="af-attach-rm" data-rm-att="${escapeHtml(a.id)}" title="移除">×</button>
      </span>
    `;
  });
  if (state.uploadingCount > 0) {
    chips.push(`<span class="af-attach-chip"><span class="af-attach-name">上传中 (${state.uploadingCount})...</span></span>`);
  }
  dom.attachBar.innerHTML = chips.join("");
  dom.attachBar.classList.add("has-items");
  if (state.isSending) updateComposerFooter();
}

function renderSkillsView() {
  if (!dom.skillsView) return;
  const open = Boolean(state.skillsViewOpen);
  dom.skillsView.classList.toggle("open", open);
  dom.messages.style.display = open ? "none" : "";
  dom.composerWrap.style.display = open ? "none" : "";
  if (!open) return;

  const userSkills = state.userSkills || [];
  const builtinSkills = state.builtinSkills || [];
  const all = [...userSkills, ...builtinSkills];
  const selected = all.find((s) => s.id === state.selectedSkillId) || all[0] || null;

  dom.skillsView.innerHTML = `
    <button id="af-skills-back-btn" class="af-skills-back">‹ 技能</button>
    <div class="af-skills-hero">
      <h3>教智能体了解你的工作方式</h3>
      <p>技能是当你的请求符合条件时智能体会遵循的指令。描述你的需求，智能体将为你创建技能</p>
      <button id="af-open-skill-creator" class="af-skills-create-btn">${ICONS.sparkle}<span>使用智能体创建技能</span></button>
      ${
        state.skillCreatorOpen
          ? `
            <div class="af-skills-creator-box">
              <textarea id="af-skill-creator-input" placeholder="例如：创建一个 /国风图标 技能，默认用 1024x1024、先扫描本地 Flux 模型、生成带透明背景的国风游戏道具图标..."></textarea>
              <div class="af-skills-creator-actions">
                <button id="af-cancel-skill-creator" class="af-btn-secondary" style="padding:5px 10px;font-size:12px;">取消</button>
                <button id="af-submit-skill-creator" class="af-btn-primary" style="padding:5px 12px;font-size:12px;">交给智能体生成</button>
              </div>
            </div>
          `
          : ""
      }
    </div>
    ${
      userSkills.length
        ? `
          <div class="af-skills-section">
            <div class="af-skills-section-title">你的技能 (${userSkills.length})</div>
            <div class="af-skill-pills">
              ${userSkills
                .map(
                  (s) =>
                    `<button class="af-skill-pill ${selected?.id === s.id ? "active" : ""}" data-skill-id="${escapeHtml(s.id)}">${escapeHtml(s.command || "/" + s.name)}</button>`
                )
                .join("")}
            </div>
          </div>
        `
        : ""
    }
    <div class="af-skills-section">
      <div class="af-skills-section-title">智能体自带的功能</div>
      <div class="af-skills-section-desc">
        内置于智能体的技能。当你的请求符合条件时，它会选择一项技能；你也可以在输入框键入直接使用一项技能。<code>/name</code>
      </div>
      <div class="af-skill-pills">
        ${builtinSkills
          .map(
            (s) =>
              `<button class="af-skill-pill ${selected?.id === s.id ? "active" : ""}" data-skill-id="${escapeHtml(s.id)}">${escapeHtml(s.command || "/" + s.name)}</button>`
          )
          .join("")}
      </div>
      ${
        selected
          ? `
            <div class="af-skill-detail">
              <div><span class="af-skill-detail-cmd">${escapeHtml(selected.command || "/" + selected.name)}</span>${escapeHtml(selected.summary || "")}</div>
              <div class="af-skill-detail-actions">
                <button class="af-mini-link" data-use-skill-cmd="${escapeHtml(selected.command || "/" + selected.name)}">在对话中使用 ${escapeHtml(selected.command || "/" + selected.name)} →</button>
                ${
                  !selected.builtin
                    ? `<button class="af-mini-link" style="color:#f87171;" data-del-skill-id="${escapeHtml(selected.id)}">删除</button>`
                    : ""
                }
              </div>
            </div>
          `
          : ""
      }
    </div>
  `;
}

function renderComposerPopover() {
  if (dom.addBtn) dom.addBtn.classList.toggle("active", state.activePopover === "add" || state.activePopover === "workflow");
  if (dom.skillsBtn) dom.skillsBtn.classList.toggle("active", state.activePopover === "skills");

  if (state.activePopover === "add") {
    dom.popoverSlot.innerHTML = `
      <div class="af-popover left-aligned">
        <div class="af-menu-list">
          <button class="af-menu-item" data-add-act="assets">
            <span class="af-menu-item-left">${ICONS.imageAsset}<span>从资源面板拖入资源</span></span>
          </button>
          <button class="af-menu-item" data-add-act="node">
            <span class="af-menu-item-left">${ICONS.nodeHub}<span>引用当前节点</span></span>
          </button>
          <button class="af-menu-item" data-add-act="workflow">
            <span class="af-menu-item-left">${ICONS.workflow}<span>工作流</span></span>
            <span class="af-menu-chevron">›</span>
          </button>
          <button class="af-menu-item" data-add-act="skills">
            <span class="af-menu-item-left">${ICONS.book}<span>技能</span></span>
            <span class="af-menu-chevron">›</span>
          </button>
          <div class="af-menu-divider"></div>
          <button class="af-menu-item" data-add-act="screenshot">
            <span class="af-menu-item-left">${ICONS.camera}<span>截取当前画布画面</span></span>
          </button>
          <button class="af-menu-item" data-add-act="upload">
            <span class="af-menu-item-left">${ICONS.paperclip}<span>上传图像或文件</span></span>
          </button>
        </div>
      </div>
    `;
    return;
  }

  if (state.activePopover === "workflow") {
    const tabs = getOpenWorkflowTabs();
    cachedOpenWorkflowTabs = tabs;
    const tabsHtml = tabs.length
      ? `<div class="af-menu-scroll" style="max-height:170px;">
          ${tabs
            .map(
              (t, idx) => `
              <button class="af-menu-item" data-attach-wf-idx="${idx}" title="点击附加到聊天框：${escapeHtml(t.path || t.name)}">
                <span class="af-menu-item-left">${ICONS.workflow}<span>${escapeHtml(t.name)}</span></span>
                ${t.isActive ? `<span class="af-wf-tab-badge">当前</span>` : `<span class="af-wf-tab-badge">其他页签</span>`}
              </button>
            `
            )
            .join("")}
        </div>`
      : `<div class="af-menu-empty">未检测到已打开的工作流页签</div>`;
    dom.popoverSlot.innerHTML = `
      <div class="af-popover left-aligned" style="min-width:248px;">
        <div class="af-menu-list">
          <button class="af-menu-item" data-wf-act="back">
            <span class="af-menu-item-left"><span style="opacity:0.7;">‹</span><span>返回</span></span>
          </button>
          <div class="af-menu-divider"></div>
          <div class="af-menu-section">打开的工作流页签（点击附加）</div>
          ${tabsHtml}
          <div class="af-menu-divider"></div>
          <button class="af-menu-item" data-wf-act="attach-current">
            <span class="af-menu-item-left">${ICONS.workflow}<span>附加当前画布完整 JSON</span></span>
          </button>
          <button class="af-menu-item" data-wf-act="upload-json">
            <span class="af-menu-item-left">${ICONS.paperclip}<span>上传本地 .json 工作流</span></span>
          </button>
        </div>
      </div>
    `;
    return;
  }

  if (state.activePopover === "skills") {
    const userSkills = state.userSkills || [];
    const builtinSkills = state.builtinSkills || [];
    dom.popoverSlot.innerHTML = `
      <div class="af-popover left-aligned" style="min-width:214px;">
        <div class="af-menu-section">你的技能</div>
        ${
          userSkills.length
            ? `<div class="af-menu-scroll" style="max-height:110px;">
                ${userSkills
                  .map(
                    (s) => `
                    <button class="af-menu-item" data-pick-skill="${escapeHtml(s.command || "/" + s.name)}" title="${escapeHtml(s.summary || "")}">
                      <span class="af-menu-item-left">${ICONS.book}<span>${escapeHtml(s.name)}</span></span>
                    </button>
                  `
                  )
                  .join("")}
              </div>`
            : `<div class="af-menu-empty">尚无技能</div>`
        }
        <div class="af-menu-divider"></div>
        <div class="af-menu-section">内置技能</div>
        <div class="af-menu-scroll">
          ${builtinSkills
            .map(
              (s) => `
              <button class="af-menu-item" data-pick-skill="${escapeHtml(s.command || "/" + s.name)}" title="${escapeHtml(s.summary || "")}">
                <span class="af-menu-item-left">${ICONS.book}<span>${escapeHtml(s.name)}</span></span>
              </button>
            `
            )
            .join("")}
        </div>
        <div class="af-menu-divider"></div>
        <button class="af-menu-item" data-open-skills-mgr="1">
          <span class="af-menu-item-left">${ICONS.sliders}<span>管理技能</span></span>
        </button>
      </div>
    `;
    return;
  }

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
      <div class="af-popover right-aligned" style="min-width:270px;">
        <div class="af-pop-title">切换引擎、模型与推理强度</div>
        <div class="af-pop-row"><span>运行模式</span></div>
        <div class="af-seg-group">
          <button class="af-seg-btn ${mode === "local" && engine === "agy" ? "active" : ""}" data-quick-engine="agy">AGY</button>
          <button class="af-seg-btn ${mode === "local" && engine === "codex" ? "active" : ""}" data-quick-engine="codex">Codex</button>
          <button class="af-seg-btn ${mode === "local" && engine === "claude" ? "active" : ""}" data-quick-engine="claude">Claude</button>
          <button class="af-seg-btn ${mode === "local" && engine === "gemini" ? "active" : ""}" data-quick-engine="gemini">Gemini</button>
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
  renderAttachmentBar();
  renderSkillsView();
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
    const cmdItems = SLASH_COMMANDS.filter((c) => c.cmd.toLowerCase().includes("/" + kw)).map((c) => ({
      key: c.cmd,
      desc: c.desc,
      insert: c.cmd,
      isCmd: true,
      cmdObj: c
    }));
    const allSkills = [...(state.userSkills || []), ...(state.builtinSkills || [])];
    const skillItems = allSkills
      .filter(
        (s) =>
          !kw ||
          (s.command || "").toLowerCase().includes(kw) ||
          (s.name || "").toLowerCase().includes(kw) ||
          (s.summary || "").toLowerCase().includes(kw)
      )
      .map((s) => ({
        key: s.command || `/${s.name}`,
        desc: `${s.builtin ? "技能" : "我的技能"} · ${s.summary || ""}`,
        insert: `${s.command || `/${s.name}`} `,
        isSkill: true
      }));
    items = [...skillItems, ...cmdItems].slice(0, 14);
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
    if (item.cmdObj.action === "restart" && isRestartCommand(dom.input.value)) {
      openRestartDialog();
    } else if (item.cmdObj.action === "compact") {
      dom.input.value = "";
      runCompactSession();
    } else if (item.cmdObj.prompt) {
      dom.input.value = item.cmdObj.prompt;
    }
  }
  syncInputBackdrop();
}

// =========================
// 5. Chat Streaming & Actions
// =========================
function isRestartCommand(text) {
  if (!ENABLE_CHAT_RESTART) return false;
  return /^(?:\/restart|(?:请|请帮我|帮我)?重启\s*ComfyUI(?:\s*并?刷新(?:页面|网页)?)?[。！!]?)$/i.test(text.trim());
}

async function getRestartStatus() {
  const response = await api.fetchApi(`${API_PREFIX}/restart-status`, {
    cache: "no-store", signal: AbortSignal.timeout(5000), skipStatusRetry: true
  });
  if (response.status === 404) throw new Error("请先从启动器重启一次 ComfyUI，加载新版聊天插件。");
  if (!response.ok) throw new Error(`无法检查 ComfyUI 状态（HTTP ${response.status}）。`);
  const status = await response.json().catch(() => null);
  if (typeof status?.instanceId !== "string" || !status.instanceId) {
    throw new Error("未能确认 ComfyUI 实例，请检查服务状态。");
  }
  return status;
}

async function restartComfyUI(signal, note, cancel) {
  const before = await getRestartStatus();
  if (signal.aborted) return;
  if (before.chatBusy) throw new Error("还有对话正在生成，请等待完成或先停止生成。");
  if (before.queueRemaining) throw new Error(`ComfyUI 队列还有 ${before.queueRemaining} 个任务，请等待任务完成后再重启。`);
  const desktop = typeof window.electronAPI?.restartApp === "function";
  if (!desktop && !before.rebootMethod) throw new Error("未检测到重启接口，请启用 ComfyUI-Manager 或使用启动器重启。");

  if (!(await saveSessions(true))) throw new Error("未能保存对话，请检查连接后重试。");
  if (signal.aborted) return;
  try {
    sessionStorage.setItem(RESTART_KEY, JSON.stringify({
      sessionId: state.activeSessionId,
      draft: isRestartCommand(dom.input.value) ? "" : dom.input.value,
      attachments: state.pendingAttachments
    }));
  } catch {
    throw new Error("无法暂存对话草稿，请检查浏览器存储空间。");
  }
  signal.onabort = () => sessionStorage.removeItem(RESTART_KEY);
  cancel.textContent = "停止等待";
  note.textContent = "服务恢复后将自动刷新本页。停止等待不会撤销重启。";
  if (desktop) {
    await window.electronAPI.restartApp();
  } else {
    // Manager can replace the server process before returning an HTTP response.
    const response = await api.fetchApi("/manager/reboot", {
      method: before.rebootMethod, cache: "no-store", signal: AbortSignal.timeout(8000), skipStatusRetry: true
    }).catch(() => null);
    if (response?.status === 403) throw new Error("ComfyUI-Manager 拒绝了重启请求，请联系管理员或使用启动器重启。");
    if (response && !response.ok && ![502, 503, 504].includes(response.status)) {
      throw new Error(`重启请求失败（HTTP ${response.status}），请检查 ComfyUI-Manager。`);
    }
  }

  const deadline = Date.now() + 180000;
  while (!signal.aborted && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    if (signal.aborted) return;
    const status = await getRestartStatus().catch(() => null);
    if (status && status.instanceId !== before.instanceId && !signal.aborted) {
      note.textContent = "ComfyUI 已恢复，正在刷新…";
      window.location.reload();
      return;
    }
  }
  if (!signal.aborted) throw new Error("等待服务恢复超时。请检查 ComfyUI 启动日志，服务就绪后手动刷新页面。");
}

function openRestartDialog() {
  if (!ENABLE_CHAT_RESTART) return;
  const dialog = dom.restartDialog;
  if (dialog.open) return;
  if (state.isSending || state.uploadingCount) {
    showToast("请等待对话生成和文件上传结束后再重启。");
    return;
  }
  const title = dialog.querySelector("#af-restart-title");
  const note = dialog.querySelector("#af-restart-note");
  const cancel = dialog.querySelector("#af-restart-cancel");
  const confirm = dialog.querySelector("#af-restart-confirm");
  const controller = new AbortController();
  title.textContent = "重启 ComfyUI？";
  note.textContent = "请先保存工作流。重启会暂时断开所有连接，服务恢复后将自动刷新本页。";
  cancel.textContent = "取消";
  confirm.hidden = false;
  dialog.removeAttribute("aria-busy");
  dialog.oncancel = () => controller.abort();
  cancel.onclick = () => {
    controller.abort();
    dialog.close();
  };
  confirm.onclick = async () => {
    if (confirm.hidden) return;
    confirm.hidden = true;
    dialog.setAttribute("aria-busy", "true");
    title.textContent = "正在重启 ComfyUI";
    note.textContent = "正在检查任务队列并保存对话…";
    try {
      await restartComfyUI(controller.signal, note, cancel);
    } catch (err) {
      if (controller.signal.aborted) return;
      controller.abort();
      dialog.removeAttribute("aria-busy");
      title.textContent = "未能完成重启";
      note.textContent = err.name === "TimeoutError" || err instanceof TypeError
        ? "无法连接 ComfyUI，请检查启动器中的服务状态。" : err.message;
      cancel.textContent = "关闭";
    }
  };
  dialog.showModal();
}

function restoreRestartDraft() {
  let saved;
  try {
    saved = JSON.parse(sessionStorage.getItem(RESTART_KEY));
    sessionStorage.removeItem(RESTART_KEY);
  } catch {
    return;
  }
  if (!saved) return;
  if (state.sessions.some((s) => s.id === saved.sessionId)) state.activeSessionId = saved.sessionId;
  state.pendingAttachments = Array.isArray(saved.attachments) ? saved.attachments : [];
  dom.input.value = saved.draft || "";
  syncInputBackdrop();
  toggleDrawer(true);
}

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
  const sessionId = state.sendingSessionId || getActiveSession().id;
  const targetAbort = state.abortController;
  const cancelReq = (async () => {
    const reqAbort = new AbortController();
    const timer = setTimeout(() => {
      try {
        reqAbort.abort();
      } catch {
        // ignore
      }
    }, 3000);
    try {
      await api.fetchApi(`${API_PREFIX}/chat/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
        signal: reqAbort.signal
      });
    } catch {
      // ignore
    } finally {
      clearTimeout(timer);
    }
  })();
  state.pendingCancelPromise = cancelReq;
  if (targetAbort && !targetAbort.signal.aborted) {
    try {
      targetAbort.abort();
    } catch {
      // ignore
    }
  }
  try {
    await cancelReq;
  } finally {
    if (state.pendingCancelPromise === cancelReq) state.pendingCancelPromise = null;
  }
}

async function sendPrompt(overrideText = null, extraOpts = {}) {
  if (dom.restartDialog.open) return;
  if (overrideText === null && isRestartCommand(dom.input.value)) {
    openRestartDialog();
    return;
  }
  if (state.isSending) {
    const steerText = (overrideText !== null ? overrideText : dom.input.value).trim();
    const steerAtts = Array.isArray(extraOpts.attachments)
      ? extraOpts.attachments
      : [...state.pendingAttachments];
    if (!steerText && !steerAtts.length) {
      await cancelActiveGeneration();
      return;
    }
    if (overrideText === null) dom.input.value = "";
    dom.input.style.height = "auto";
    syncInputBackdrop();
    hideSkillTooltip();
    if (!extraOpts.attachments) {
      state.pendingAttachments = [];
      renderAttachmentBar();
    }
    updateComposerFooter();

    if (state.queuedSteer) {
      state.queuedSteer = {
        text: [state.queuedSteer.text, steerText].filter(Boolean).join("\n"),
        attachments: [...(state.queuedSteer.attachments || []), ...steerAtts]
      };
      showToast("已更新待切换的新引导…");
      return;
    }

    const session = state.sessions.find((s) => s.id === state.sendingSessionId) || getActiveSession();
    const activeAsstMsg = [...(session.messages || [])].reverse().find((m) => m.role === "assistant" && m.streaming) || null;
    if (steerText && !steerAtts.length) {
      try {
        const r = await api.fetchApi(`${API_PREFIX}/chat/steer`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId: session.id, text: steerText })
        });
        const data = await r.json();
        if (data?.ok && data.mode === "injected") {
          const steerMsg = {
            id: `u_${Date.now()}_steer`,
            role: "user",
            content: steerText,
            attachments: [],
            steered: true,
            createdAt: new Date().toISOString(),
            bookmarked: false
          };
          const asstIdx = activeAsstMsg ? session.messages.indexOf(activeAsstMsg) : -1;
          if (asstIdx >= 0) {
            if (data.unblockedConfirm && Array.isArray(activeAsstMsg.approvals)) {
              for (const ap of activeAsstMsg.approvals) {
                if (ap && ap.status === "pending") ap.status = "rejected";
              }
            }
            session.messages.splice(asstIdx, 0, steerMsg);
          } else {
            session.messages.push(steerMsg);
          }
          session.updatedAt = new Date().toISOString();
          saveSessions();
          renderAll();
          dom.messages.scrollTop = dom.messages.scrollHeight;
          showToast("已将引导注入当前任务，下一步立即生效");
          return;
        }
      } catch {
        // fall through to interrupt_and_continue
      }
    }

    state.queuedSteer = { text: steerText, attachments: steerAtts };
    showToast("正在按新引导切换方向…");
    await cancelActiveGeneration();
    return;
  }

  if (state.pendingCancelPromise) {
    try {
      await state.pendingCancelPromise;
    } catch {
      // ignore
    }
  }

  let text = (overrideText !== null ? overrideText : dom.input.value).trim();
  const attachmentsToSend = Array.isArray(extraOpts.attachments)
    ? extraOpts.attachments
    : [...state.pendingAttachments];

  if (!text && !attachmentsToSend.length) return;
  if (!text && attachmentsToSend.length) {
    text = "请查看我附带的资源文件并协助处理";
  }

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

  const matchedSkills = matchSkillsInText(text);
  const activeSkills = [
    ...new Set([
      ...matchedSkills.map((s) => s.id),
      ...(Array.isArray(extraOpts.activeSkills) ? extraOpts.activeSkills : [])
    ])
  ];

  const session = getActiveSession();
  if (session.messages.length === 0 && !session.titleCustom) {
    session.title = text.slice(0, 20);
  }

  const storedAttachments = attachmentsToSend.map((a) => ({
    id: a.id,
    name: a.name,
    comfyFilename: a.comfyFilename || "",
    kind: a.kind || "file",
    previewUrl: a.previewUrl || "",
    tabKey: a.tabKey || "",
    tabPath: a.tabPath || "",
    tabName: a.tabName || ""
  }));

  const userMsg = {
    id: `u_${Date.now()}`,
    role: "user",
    content: text,
    attachments: storedAttachments,
    steered: Boolean(extraOpts.steered),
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
  syncInputBackdrop();
  hideSkillTooltip();
  if (!extraOpts.attachments) {
    state.pendingAttachments = [];
  }
  state.isSending = true;
  state.sendingSessionId = session.id;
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

  const abortCtrl = new AbortController();
  state.abortController = abortCtrl;

  try {
    const resp = await api.fetchApi(`${API_PREFIX}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: session.id,
        messages: payloadMsgs,
        graphSnapshot: getLiveGraphSnapshot(),
        attachments: attachmentsToSend,
        activeSkills
      }),
      signal: abortCtrl.signal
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
          scheduleStreamingThoughtTranslate(asstMsg, false);
        } else if (ev.type === "ai_text_delta" && ev.delta) {
          asstMsg.content += ev.delta;
          renderMessages();
          dom.messages.scrollTop = dom.messages.scrollHeight;
        } else if (ev.type === "ai_live_speed" && ev.tokPerSec) {
          state.liveSpeed = ev.tokPerSec;
          updateComposerFooter();
        } else if (ev.type === "ai_step_start") {
          asstMsg.steps.push({
            tool: ev.tool,
            label: ev.label,
            args: ev.args && typeof ev.args === "object" ? ev.args : null,
            summary: summarizeStepArgs(ev.tool, ev.args),
            running: true,
            ok: true,
            startedAt: Date.now(),
            targetNodeId: ev.targetNodeId,
            expanded: false
          });
          renderMessages();
        } else if (ev.type === "ai_step_progress" && ev.label) {
          const st = [...asstMsg.steps].reverse().find((x) => x.tool === ev.tool && x.running);
          if (st) {
            st.label = ev.label;
            renderMessages();
          }
        } else if (ev.type === "ai_step_end") {
          const st = [...asstMsg.steps].reverse().find((x) => x.tool === ev.tool && x.running);
          if (st) {
            st.running = false;
            st.ok = ev.ok;
            st.elapsedMs = st.startedAt ? Math.max(0, Date.now() - st.startedAt) : null;
            if (ev.result !== undefined) st.resultPreview = formatStepResultPreview(ev.result);
            if (ev.error) st.error = String(ev.error);
            if (ev.targetNodeId != null) st.targetNodeId = ev.targetNodeId;
          }
          renderMessages();
        } else if (ev.type === "skill_saved" && ev.skill) {
          fetchSkills().then(() => {
            showToast(`已创建技能 ${ev.skill.command}，可在技能面板或输入 ${ev.skill.command} 使用`);
          });
        } else if (ev.type === "canvas_tool_call") {
          const toolRes = await executeNativeGraphTool(ev.name, ev.args);
          await api.fetchApi(`${API_PREFIX}/tool_result`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ callId: ev.callId, result: toolRes })
          });
        } else if (ev.type === "tool_confirm_request") {
          if (!Array.isArray(asstMsg.approvals)) asstMsg.approvals = [];
          asstMsg.approvals.push({
            callId: ev.callId,
            tool: ev.tool,
            summary: ev.summary || "请确认以下文件操作",
            operations: Array.isArray(ev.operations) ? ev.operations : [],
            downloader: ev.downloader || "",
            downloaderOptions: Array.isArray(ev.downloaderOptions) ? ev.downloaderOptions : [],
            status: "pending"
          });
          renderMessages();
          dom.messages.scrollTop = dom.messages.scrollHeight;
        } else if (ev.type === "ai_turn_metrics") {
          asstMsg.metrics = ev.metrics;
          asstMsg.outputs = Array.isArray(ev.outputs) ? ev.outputs : [];
          session.lastMetrics = ev.metrics;
          updateComposerFooter();
        } else if (ev.type === "ai_steered" && ev.text) {
          asstMsg.steps.push({
            tool: "steer",
            label: `已采纳运行中引导：${String(ev.text).slice(0, 48)}`,
            running: false,
            ok: true
          });
          renderMessages();
          dom.messages.scrollTop = dom.messages.scrollHeight;
        } else if (ev.type === "ai_message") {
          if (ev.content) asstMsg.content = ev.content;
          if (ev.thinking && !asstMsg.thinking) asstMsg.thinking = ev.thinking;
        } else if (ev.type === "ai_error") {
          asstMsg.content = `**执行出错**：${ev.error || "未知错误"}`;
        } else if (ev.type === "ai_cancelled") {
          if (!asstMsg.content) asstMsg.content = state.queuedSteer ? "*（已按新引导切换方向）*" : "*（已手动停止生成）*";
        }
      }
    }
  } catch (err) {
    const isAborted = err?.name === "AbortError" || abortCtrl.signal.aborted;
    if (!isAborted) {
      asstMsg.content = `**连接失败**：${err?.message || String(err)}`;
    } else if (!asstMsg.content) {
      asstMsg.content = state.queuedSteer ? "*（已按新引导切换方向）*" : "*（已手动停止生成）*";
    }
  } finally {
    clearInterval(timer);
    asstMsg.streaming = false;
    asstMsg.workExpanded = false;
    asstMsg.elapsedMs = Date.now() - asstMsg.startedAt;
    state.liveSpeed = null;
    if (state.abortController === abortCtrl) state.abortController = null;
    const nextSteer = state.queuedSteer;
    if (nextSteer) {
      state.queuedSteer = null;
      saveSessions();
      renderAll();
      dom.messages.scrollTop = dom.messages.scrollHeight;
      const waitCancel = state.pendingCancelPromise;
      (async () => {
        if (waitCancel) {
          try {
            await waitCancel;
          } catch {
            // ignore
          }
        }
        state.isSending = false;
        state.sendingSessionId = null;
        await sendPrompt(nextSteer.text, { attachments: nextSteer.attachments, steered: true });
      })();
    } else {
      state.isSending = false;
      state.sendingSessionId = null;
      saveSessions();
      renderAll();
      scrollMessagesToBottom();
      if (state.config?.autoTranslateThought !== false && asstMsg.thinking && isMostlyEnglishText(asstMsg.thinking)) {
        if (asstMsg._translateTimer) {
          clearTimeout(asstMsg._translateTimer);
          asstMsg._translateTimer = null;
        }
        if ((asstMsg._translatedOffset || 0) < asstMsg.thinking.length) {
          pumpStreamingThoughtTranslate(asstMsg, true);
        }
      }
    }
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
  q("#af-set-max-steps").value = cfg.maxToolSteps || 24;
  q("#af-set-auto-translate-thought").checked = cfg.autoTranslateThought !== false;
  q("#af-set-workspace-access").value = cfg.workspaceAccess || "readwrite";
  const ms = cfg.modelSources || {};
  q("#af-set-hf-endpoint").value = ms.hfEndpoint || "https://huggingface.co";
  q("#af-set-hf-token").value = ms.hfToken || "";
  q("#af-set-civitai-key").value = ms.civitaiApiKey || "";
  q("#af-set-custom-mirrors").value = Array.isArray(ms.customMirrors) ? ms.customMirrors.join("\n") : "";
  const dl = cfg.downloader || {};
  q("#af-set-dl-mode").value = dl.mode || "auto";
  q("#af-set-gopeed-url").value = dl.gopeedApiUrl || "http://127.0.0.1:9999";
  q("#af-set-gopeed-token").value = dl.gopeedToken || "";
  q("#af-set-aria2-url").value = dl.aria2RpcUrl || "";
  q("#af-set-aria2-secret").value = dl.aria2Secret || "";
  q("#af-set-idm-path").value = dl.idmPath || "";
  q("#af-set-idm-silent").checked = dl.idmSilent !== false;
  q("#af-set-custom-dl-cmd").value = dl.customCommand || "";

  const detectDownloadersInModal = async () => {
    const btn = q("#af-set-dl-detect");
    const hint = q("#af-set-dl-hint");
    btn.disabled = true;
    btn.textContent = "检测中...";
    hint.textContent = "正在探测本机 Gopeed / Aria2·Motrix / IDM / 自定义命令...";
    try {
      const r = await api.fetchApi(`${API_PREFIX}/detect-downloaders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: q("#af-set-dl-mode").value,
          gopeedApiUrl: q("#af-set-gopeed-url").value.trim() || "http://127.0.0.1:9999",
          gopeedToken: q("#af-set-gopeed-token").value.trim(),
          aria2RpcUrl: q("#af-set-aria2-url").value.trim(),
          aria2Secret: q("#af-set-aria2-secret").value.trim(),
          idmPath: q("#af-set-idm-path").value.trim(),
          customCommand: q("#af-set-custom-dl-cmd").value.trim()
        })
      });
      const res = await r.json();
      const gp = res.gopeed || {};
      const a2 = res.aria2 || {};
      const idm = res.idm || {};
      const cu = res.custom || {};
      const parts = [
        gp.available ? `Gopeed: 已连接${gp.version ? " " + gp.version : ""}` : "Gopeed: 未连接",
        a2.available ? `${a2.flavor || "Aria2"}: 已连接${a2.version ? " " + a2.version : ""}` : "Aria2/Motrix: 未连接",
        idm.available ? `IDM: 已找到 (${idm.path})` : "IDM: 未找到"
      ];
      if (q("#af-set-custom-dl-cmd").value.trim()) {
        parts.push(cu.available ? `自定义命令: 就绪 (${cu.executable})` : `自定义命令: ${cu.error || "未就绪"}`);
      }
      hint.textContent = parts.join(" ｜ ");
    } catch (err) {
      hint.textContent = `检测失败：${err?.message || err}`;
    } finally {
      btn.disabled = false;
      btn.textContent = "检测本机";
    }
  };
  q("#af-set-dl-detect").onclick = () => detectDownloadersInModal();
  detectDownloadersInModal();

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
  let resizeRaf = null;
  dom.resizeHandle.addEventListener("mousedown", (e) => {
    resizing = true;
    document.documentElement.classList.add("af-workspace-resizing");
    e.preventDefault();
  });
  window.addEventListener("mousemove", (e) => {
    if (!resizing) return;
    const w = Math.round(Math.min(window.innerWidth * 0.82, Math.max(380, window.innerWidth - e.clientX)));
    dom.drawer.style.width = `${w}px`;
    if (state.open) {
      document.documentElement.style.setProperty("--af-drawer-offset", `${w}px`);
    }
    updateComposerFooter();
    if (!resizeRaf) {
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        triggerComfyCanvasResize();
      });
    }
  });
  window.addEventListener("mouseup", () => {
    if (!resizing) return;
    resizing = false;
    document.documentElement.classList.remove("af-workspace-resizing");
    const w = Math.round(dom.drawer.getBoundingClientRect().width || 490);
    try {
      localStorage.setItem(DRAWER_WIDTH_KEY, String(w));
    } catch {
      // ignore
    }
    syncWorkspaceLayout(false);
  });
  window.addEventListener("resize", () => {
    if (!state.open || resizing) return;
    const maxW = Math.round(window.innerWidth * 0.82);
    const curW = Math.round(dom.drawer.getBoundingClientRect().width || 490);
    if (curW > maxW && maxW >= 380) {
      dom.drawer.style.width = `${maxW}px`;
    }
    const finalW = Math.round(dom.drawer.getBoundingClientRect().width || 490);
    document.documentElement.style.setProperty("--af-drawer-offset", `${finalW}px`);
  });
  window.addEventListener("beforeunload", () => {
    flushSessionsToServer(true);
  });

  window.addEventListener("keydown", (e) => {
    if (dom.restartDialog.open) return;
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
  dom.restartBtn.onclick = openRestartDialog;
  dom.openSettings.onclick = () => openSettingsModal();
  dom.sessionSelect.onchange = () => {
    state.activeSessionId = dom.sessionSelect.value;
    state.activePopover = null;
    saveSessions();
    renderAll();
    scrollMessagesToBottom();
  };
  let _renamingSession = false;
  const finishRenameSession = (commit) => {
    if (!_renamingSession) return;
    _renamingSession = false;
    const nextTitle = (dom.sessionRenameInput.value || "").trim().slice(0, 60);
    dom.sessionRenameInput.style.display = "none";
    dom.sessionSelect.style.display = "";
    dom.renameSession.style.display = "";
    if (commit && nextTitle) {
      const cur = getActiveSession();
      if (cur.title !== nextTitle) {
        cur.title = nextTitle;
        cur.titleCustom = true;
        cur.updatedAt = new Date().toISOString();
        saveSessions(true);
        renderSessionSelect();
        showToast(`已重命名对话：${nextTitle}`);
      }
    }
  };
  dom.renameSession.onclick = () => {
    const cur = getActiveSession();
    _renamingSession = true;
    dom.sessionSelect.style.display = "none";
    dom.renameSession.style.display = "none";
    dom.sessionRenameInput.style.display = "inline-block";
    dom.sessionRenameInput.value = cur.title || "";
    dom.sessionRenameInput.focus();
    dom.sessionRenameInput.select();
  };
  dom.sessionRenameInput.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      finishRenameSession(true);
    } else if (e.key === "Escape") {
      e.preventDefault();
      finishRenameSession(false);
    }
  });
  dom.sessionRenameInput.addEventListener("blur", () => {
    finishRenameSession(true);
  });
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
    scrollMessagesToBottom();
  };
  dom.bookmarkFilter.onclick = () => {
    state.bookmarksOnly = !state.bookmarksOnly;
    renderAll();
    scrollMessagesToBottom();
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
    syncInputBackdrop();
    updateSuggestMenu();
    if (state.isSending) updateComposerFooter();
  });
  dom.input.addEventListener("scroll", () => {
    if (dom.inputBackdrop) dom.inputBackdrop.scrollTop = dom.input.scrollTop;
  });
  dom.input.addEventListener("mousemove", (e) => {
    if (!dom.inputBackdrop) return;
    const tokens = dom.inputBackdrop.querySelectorAll(".af-skill-token");
    for (const el of tokens) {
      const rects = el.getClientRects();
      for (const r of rects) {
        if (e.clientX >= r.left - 2 && e.clientX <= r.right + 2 && e.clientY >= r.top - 2 && e.clientY <= r.bottom + 2) {
          const sk = findSkillByCommand(el.dataset.skillCmd || el.textContent);
          if (sk) {
            dom.input.style.cursor = "pointer";
            showSkillTooltip(sk, r);
            return;
          }
        }
      }
    }
    dom.input.style.cursor = "";
    hideSkillTooltip();
  });
  dom.input.addEventListener("mouseleave", () => {
    dom.input.style.cursor = "";
    hideSkillTooltip();
  });
  dom.messages.addEventListener("mouseover", (e) => {
    const tok = e.target.closest(".af-skill-token");
    if (!tok) return;
    const sk = findSkillByCommand(tok.dataset.skillCmd || tok.textContent);
    if (sk) showSkillTooltip(sk, tok.getBoundingClientRect());
  });
  dom.messages.addEventListener("mouseout", (e) => {
    const tok = e.target.closest(".af-skill-token");
    if (tok && !tok.contains(e.relatedTarget)) hideSkillTooltip();
  });
  dom.input.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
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
    syncInputBackdrop();
    dom.input.focus();
    updateSuggestMenu();
  };
  dom.triggerAt.onclick = () => insertTrigger("@");
  dom.triggerMacro.onclick = () => insertTrigger(";");
  dom.triggerSlash.onclick = () => insertTrigger("/");

  dom.addBtn.onclick = (e) => {
    e.stopPropagation();
    state.activePopover = state.activePopover === "add" ? null : "add";
    renderComposerPopover();
  };
  dom.skillsBtn.onclick = (e) => {
    e.stopPropagation();
    state.activePopover = state.activePopover === "skills" ? null : "skills";
    renderComposerPopover();
  };

  dom.fileInput.onchange = async () => {
    const files = Array.from(dom.fileInput.files || []);
    dom.fileInput.value = "";
    for (const f of files) {
      await uploadLocalFile(f);
    }
  };
  dom.wfFileInput.onchange = async () => {
    const files = Array.from(dom.wfFileInput.files || []);
    dom.wfFileInput.value = "";
    for (const f of files) {
      await uploadLocalFile(f);
    }
  };

  dom.attachBar.addEventListener("click", (e) => {
    const rm = e.target.closest("[data-rm-att]");
    if (rm) {
      e.stopPropagation();
      const id = rm.dataset.rmAtt;
      state.pendingAttachments = state.pendingAttachments.filter((a) => a.id !== id);
      renderAttachmentBar();
      return;
    }
    const wfPill = e.target.closest("[data-focus-wf-name]");
    if (wfPill) {
      focusWorkflowTab(wfPill.dataset.focusWfKey || "", wfPill.dataset.focusWfPath || "", wfPill.dataset.focusWfName || "");
    }
  });

  const handleDropData = async (e) => {
    e.preventDefault();
    dom.composerBox.classList.remove("drag-over");
    const dt = e.dataTransfer;
    if (!dt) return;
    const files = Array.from(dt.files || []);
    if (files.length) {
      for (const f of files) {
        await uploadLocalFile(f);
      }
      return;
    }
    const rawHtml = dt.getData("text/html") || "";
    const rawUri = dt.getData("text/uri-list") || dt.getData("text/plain") || "";
    const combined = `${rawHtml} ${rawUri}`;
    const viewMatch = combined.match(/\/view\?([^"'<>\s]+)/i);
    if (viewMatch) {
      const sp = new URLSearchParams(viewMatch[1].replace(/&amp;/g, "&"));
      const fn = sp.get("filename");
      const sub = sp.get("subfolder") || "";
      const tp = sp.get("type") || "input";
      if (fn) {
        await attachComfyAssetByName(fn, sub, tp);
        return;
      }
    }
  };

  for (const target of [dom.composerBox, dom.messages]) {
    target.addEventListener("dragover", (e) => {
      e.preventDefault();
      dom.composerBox.classList.add("drag-over");
    });
    target.addEventListener("dragleave", (e) => {
      if (!dom.composerBox.contains(e.relatedTarget)) {
        dom.composerBox.classList.remove("drag-over");
      }
    });
    target.addEventListener("drop", handleDropData);
  }

  dom.input.addEventListener("paste", async (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItems = items.filter((it) => it.kind === "file" && it.type.startsWith("image/"));
    if (!imgItems.length) return;
    e.preventDefault();
    for (const it of imgItems) {
      const file = it.getAsFile();
      if (file) await uploadLocalFile(file);
    }
  });

  dom.skillsView.addEventListener("click", async (e) => {
    if (e.target.closest("#af-skills-back-btn")) {
      state.skillsViewOpen = false;
      state.skillCreatorOpen = false;
      renderSkillsView();
      scrollMessagesToBottom();
      return;
    }
    if (e.target.closest("#af-open-skill-creator")) {
      state.skillCreatorOpen = !state.skillCreatorOpen;
      renderSkillsView();
      if (state.skillCreatorOpen) {
        setTimeout(() => dom.skillsView.querySelector("#af-skill-creator-input")?.focus(), 30);
      }
      return;
    }
    if (e.target.closest("#af-cancel-skill-creator")) {
      state.skillCreatorOpen = false;
      renderSkillsView();
      return;
    }
    if (e.target.closest("#af-submit-skill-creator")) {
      const ta = dom.skillsView.querySelector("#af-skill-creator-input");
      const req = (ta?.value || "").trim();
      if (!req) {
        showToast("请先描述你希望技能如何帮你工作");
        return;
      }
      await startAgentCreateSkill(req);
      return;
    }
    const pill = e.target.closest("[data-skill-id]");
    if (pill) {
      state.selectedSkillId = pill.dataset.skillId;
      renderSkillsView();
      return;
    }
    const useBtn = e.target.closest("[data-use-skill-cmd]");
    if (useBtn) {
      const cmd = useBtn.dataset.useSkillCmd;
      state.skillsViewOpen = false;
      state.skillCreatorOpen = false;
      renderSkillsView();
      dom.input.value = `${cmd} ${dom.input.value.trimStart()}`;
      syncInputBackdrop();
      dom.input.focus();
      return;
    }
    const delBtn = e.target.closest("[data-del-skill-id]");
    if (delBtn) {
      await deleteUserSkill(delBtn.dataset.delSkillId);
      return;
    }
  });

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
    const addAct = e.target.closest("[data-add-act]");
    if (addAct) {
      const act = addAct.dataset.addAct;
      if (act === "assets") {
        state.activePopover = null;
        renderComposerPopover();
        openComfyAssetsPanel();
      } else if (act === "node") {
        state.activePopover = null;
        renderComposerPopover();
        insertSelectedNodesOrTriggerAt();
      } else if (act === "workflow") {
        state.activePopover = "workflow";
        renderComposerPopover();
      } else if (act === "skills") {
        state.activePopover = "skills";
        renderComposerPopover();
      } else if (act === "screenshot") {
        state.activePopover = null;
        renderComposerPopover();
        await attachCanvasScreenshot();
      } else if (act === "upload") {
        state.activePopover = null;
        renderComposerPopover();
        dom.fileInput.click();
      }
      return;
    }
    const attachWfTab = e.target.closest("[data-attach-wf-idx]");
    if (attachWfTab) {
      const idx = Number(attachWfTab.dataset.attachWfIdx);
      const tabInfo = cachedOpenWorkflowTabs[idx];
      state.activePopover = null;
      renderComposerPopover();
      if (tabInfo) attachWorkflowTab(tabInfo);
      return;
    }
    const wfAct = e.target.closest("[data-wf-act]");
    if (wfAct) {
      const act = wfAct.dataset.wfAct;
      state.activePopover = null;
      renderComposerPopover();
      if (act === "upload-json") {
        dom.wfFileInput.click();
      } else if (act === "attach-current") {
        attachCurrentCanvasWorkflow();
      } else if (act === "back") {
        state.activePopover = "add";
        renderComposerPopover();
      }
      return;
    }
    const pickSk = e.target.closest("[data-pick-skill]");
    if (pickSk) {
      const cmd = pickSk.dataset.pickSkill;
      state.activePopover = null;
      renderComposerPopover();
      const cur = dom.input.value.trimStart();
      dom.input.value = cur.startsWith(cmd) ? cur : `${cmd} ${cur}`;
      syncInputBackdrop();
      dom.input.focus();
      return;
    }
    if (e.target.closest("[data-open-skills-mgr]")) {
      state.activePopover = null;
      state.skillsViewOpen = true;
      state.skillCreatorOpen = false;
      renderComposerPopover();
      renderSkillsView();
      return;
    }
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

  dom.messages.addEventListener("click", async (e) => {
    const copyCodeBtn = e.target.closest("[data-copy-code]");
    if (copyCodeBtn) {
      e.stopPropagation();
      const codeEl = copyCodeBtn.closest(".af-code-block")?.querySelector("pre code");
      const text = codeEl ? codeEl.textContent || "" : "";
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement("textarea");
          ta.value = text;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
        }
        copyCodeBtn.classList.add("copied");
        copyCodeBtn.innerHTML = `${ICONS.check}<span>已复制</span>`;
        setTimeout(() => {
          copyCodeBtn.classList.remove("copied");
          copyCodeBtn.innerHTML = `${ICONS.copy}<span>复制</span>`;
        }, 1500);
      } catch {
        showToast("复制失败，请手动选中复制");
      }
      return;
    }
    const confirmDlBtn = e.target.closest("[data-confirm-dl-call]");
    if (confirmDlBtn) {
      e.stopPropagation();
      const callId = confirmDlBtn.dataset.confirmDlCall;
      const chosen = confirmDlBtn.dataset.confirmDl || "";
      const session = getActiveSession();
      for (const m of session.messages || []) {
        const hit = (m.approvals || []).find((a) => a.callId === callId);
        if (hit && hit.status === "pending" && chosen) {
          hit.downloader = chosen;
        }
      }
      renderMessages();
      return;
    }
    const confirmBtn = e.target.closest("[data-confirm-call]");
    if (confirmBtn) {
      e.stopPropagation();
      const callId = confirmBtn.dataset.confirmCall;
      const approved = confirmBtn.dataset.confirmOk === "1";
      const session = getActiveSession();
      let chosenDownloader = "";
      for (const m of session.messages || []) {
        const hit = (m.approvals || []).find((a) => a.callId === callId);
        if (hit && hit.status === "pending") {
          hit.status = approved ? "approved" : "rejected";
          chosenDownloader = hit.downloader || "";
        }
      }
      renderMessages();
      const resultPayload = approved && chosenDownloader ? { approved, downloader: chosenDownloader } : { approved };
      await api.fetchApi(`${API_PREFIX}/tool_result`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ callId, result: resultPayload })
      }).catch(() => {});
      return;
    }
    const wfPill = e.target.closest("[data-focus-wf-name]");
    if (wfPill) {
      focusWorkflowTab(wfPill.dataset.focusWfKey || "", wfPill.dataset.focusWfPath || "", wfPill.dataset.focusWfName || "");
      return;
    }
    const quick = e.target.closest("[data-quick]");
    if (quick) {
      sendPrompt(quick.dataset.quick);
      return;
    }
    const focusEl = e.target.closest("[data-focus-node]");
    if (focusEl) {
      e.stopPropagation();
      focusNodeOnCanvas(focusEl.dataset.focusNode);
      return;
    }
    const stepToggle = e.target.closest("[data-toggle-step-msg]");
    if (stepToggle) {
      e.stopPropagation();
      const mid = stepToggle.dataset.toggleStepMsg;
      const sIdx = Number(stepToggle.dataset.toggleStepIdx);
      const session = getActiveSession();
      const msg = (session.messages || []).find((m) => m.id === mid);
      const st = msg?.steps?.[sIdx];
      if (st) {
        st.expanded = !st.expanded;
        renderMessages();
      }
      return;
    }
    const thoughtLangBtn = e.target.closest("[data-toggle-thought-lang]");
    if (thoughtLangBtn) {
      e.stopPropagation();
      const mid = thoughtLangBtn.dataset.toggleThoughtLang;
      const session = getActiveSession();
      const msg = (session.messages || []).find((m) => m.id === mid);
      if (msg) {
        if (msg.thinkingZh) {
          msg.showThinkingOrig = !msg.showThinkingOrig;
          renderMessages();
        } else {
          await translateMessageThought(msg, false);
        }
      }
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
      syncInputBackdrop();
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
  const hfMirrorBtn = dom.backdrop.querySelector("#af-set-hf-mirror-btn");
  if (hfMirrorBtn) {
    hfMirrorBtn.onclick = () => {
      const inp = dom.backdrop.querySelector("#af-set-hf-endpoint");
      const cur = (inp.value || "").trim().toLowerCase();
      inp.value = cur.includes("hf-mirror.com") ? "https://huggingface.co" : "https://hf-mirror.com";
    };
  }
  dom.backdrop.querySelector("#af-set-save").onclick = async () => {
    const q = (id) => dom.backdrop.querySelector(id);
    const customMirrors = (q("#af-set-custom-mirrors").value || "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    await patchConfig({
      aiMode: q("#af-set-mode").value,
      effort: q("#af-set-effort").value,
      contextLimit: Number(q("#af-set-ctx-limit").value) || 200000,
      maxToolSteps: Math.max(4, Math.min(100, Number(q("#af-set-max-steps").value) || 24)),
      autoTranslateThought: Boolean(q("#af-set-auto-translate-thought").checked),
      workspaceAccess: q("#af-set-workspace-access").value,
      proxyUrl: q("#af-set-proxy").value.trim(),
      modelSources: {
        hfEndpoint: q("#af-set-hf-endpoint").value.trim() || "https://huggingface.co",
        hfToken: q("#af-set-hf-token").value.trim(),
        civitaiApiKey: q("#af-set-civitai-key").value.trim(),
        customMirrors
      },
      downloader: {
        mode: q("#af-set-dl-mode").value || "auto",
        gopeedApiUrl: q("#af-set-gopeed-url").value.trim() || "http://127.0.0.1:9999",
        gopeedToken: q("#af-set-gopeed-token").value.trim(),
        aria2RpcUrl: q("#af-set-aria2-url").value.trim(),
        aria2Secret: q("#af-set-aria2-secret").value.trim(),
        idmPath: q("#af-set-idm-path").value.trim(),
        idmSilent: Boolean(q("#af-set-idm-silent").checked),
        customCommand: q("#af-set-custom-dl-cmd").value.trim()
      },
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
    try {
      const savedW = Number(localStorage.getItem(DRAWER_WIDTH_KEY));
      if (Number.isFinite(savedW) && savedW >= 380) {
        dom.drawer.style.width = `${Math.min(window.innerWidth * 0.82, savedW)}px`;
      }
    } catch {
      // ignore
    }
    await Promise.all([fetchConfig(), fetchSkills(), syncSessionsFromServer()]);
    renderAll();
    scrollMessagesToBottom();
    restoreRestartDraft();
  }
});
