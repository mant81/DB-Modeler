const sampleSchema = `Table users {
  id int [pk]
  name varchar [not null]
  email varchar [unique]
  created_at timestamp
}

Table posts {
  id int [pk]
  user_id int [not null]
  title varchar
  body text
  created_at timestamp
}

Table comments {
  id int [pk]
  post_id int [not null]
  user_id int
  content text
}

Ref: posts.user_id > users.id
Ref: comments.post_id > posts.id
Ref: comments.user_id > users.id`;

const schemaEditorEl = document.querySelector("#schemaEditor");
const canvas = document.querySelector("#canvas");
const relationLayer = document.querySelector("#relationLayer");
const statusText = document.querySelector("#statusText");
const emptyState = document.querySelector("#emptyState");
const appShell = document.querySelector("#appShell");
const resizeHandle = document.querySelector("#resizeHandle");
const toggleEditorBtn = document.querySelector("#toggleEditorBtn");
const openEditorBtn = document.querySelector("#openEditorBtn");

let zoom = 1;
let diagram = { tables: [], refs: [] };
let renderTimer = null;
let editor = null;

document.querySelector("#renderBtn").addEventListener("click", render);
document.querySelector("#sampleBtn").addEventListener("click", () => {
  setEditorValue(sampleSchema);
  render();
});
document.querySelector("#clearBtn").addEventListener("click", () => {
  setEditorValue("");
  render();
});
toggleEditorBtn.addEventListener("click", () => setEditorOpen(false));
openEditorBtn.addEventListener("click", () => setEditorOpen(true));
document.querySelector("#zoomInBtn").addEventListener("click", () => setZoom(zoom + 0.1));
document.querySelector("#zoomOutBtn").addEventListener("click", () => setZoom(zoom - 0.1));
document.querySelector("#zoomResetBtn").addEventListener("click", () => setZoom(1));
document.querySelector("#fitViewBtn").addEventListener("click", fitView);
resizeHandle.addEventListener("pointerdown", startResize);
initEditor();

function parseSchema(text) {
  const tables = [];
  const refs = [];
  const tableRegex = /Table\s+([A-Za-z_][\w]*)\s*\{([\s\S]*?)\}/g;
  let tableMatch;

  while ((tableMatch = tableRegex.exec(text)) !== null) {
    const [, name, body] = tableMatch;
    const fields = body
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .filter((line) => !line.startsWith("//"))
      .map(parseField)
      .filter(Boolean);

    tables.push({ name, fields });
  }

  text.split(/\r?\n/).forEach((line) => {
    const match = line.trim().match(/^Ref:\s*([\w]+)\.([\w]+)\s*([<>-]+)\s*([\w]+)\.([\w]+)/i);
    if (!match) return;
    refs.push({
      fromTable: match[1],
      fromField: match[2],
      relation: match[3],
      toTable: match[4],
      toField: match[5],
    });
  });

  return { tables, refs };
}

function parseField(line) {
  const match = line.match(/^([A-Za-z_][\w]*)\s+([A-Za-z_][\w]*(?:\([^)]*\))?)\s*(.*)$/);
  if (!match) return null;

  const options = match[3].toLowerCase();
  return {
    name: match[1],
    type: match[2],
    pk: options.includes("pk"),
    unique: options.includes("unique"),
    required: options.includes("not null"),
  };
}

function layoutTables(tables) {
  const columns = Math.max(1, Math.ceil(Math.sqrt(tables.length)));
  const cardWidth = 270;
  const gapX = 130;
  const gapY = 92;

  return tables.map((table, index) => {
    const row = Math.floor(index / columns);
    const column = index % columns;
    const height = 42 + table.fields.length * 34;
    return {
      ...table,
      x: 64 + column * (cardWidth + gapX),
      y: 58 + row * (height + gapY),
      width: cardWidth,
      height,
    };
  });
}

function render() {
  clearTimeout(renderTimer);
  diagram = parseSchema(getEditorValue());
  diagram.tables = layoutTables(diagram.tables);
  canvas.innerHTML = "";
  relationLayer.innerHTML = "";

  emptyState.classList.toggle("hidden", diagram.tables.length > 0);
  diagram.tables.forEach(renderTable);
  renderRelations();

  const refCount = diagram.refs.length;
  statusText.textContent = `${diagram.tables.length}개 테이블, ${refCount}개 관계`;
}

function scheduleRender() {
  statusText.textContent = "수정 반영 중...";
  clearTimeout(renderTimer);
  renderTimer = setTimeout(render, 180);
}

function renderTable(table) {
  const card = document.createElement("article");
  card.className = "table-card";
  card.style.left = `${table.x}px`;
  card.style.top = `${table.y}px`;
  card.dataset.table = table.name;

  const fields = table.fields
    .map((field) => {
      const marker = field.pk ? "PK" : field.unique ? "U" : field.required ? "*" : "";
      const markerClass = field.pk ? " pk" : "";
      const fieldName = escapeHtml(field.name);
      const fieldType = escapeHtml(field.type);
      return `<div class="field-row" data-field="${field.name}">
        <span class="badge${markerClass}">${marker}</span>
        <span class="name" title="${fieldName}">${fieldName}</span>
        <span class="type">${fieldType}</span>
      </div>`;
    })
    .join("");

  const tableName = escapeHtml(table.name);
  card.innerHTML = `<header class="table-head">
    <span title="${tableName}">${tableName}</span>
    <small class="table-count">${table.fields.length}</small>
  </header>${fields}`;

  makeDraggable(card);
  canvas.appendChild(card);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[char];
  });
}

function renderRelations() {
  const tableMap = new Map(diagram.tables.map((table) => [table.name, table]));

  diagram.refs.forEach((ref) => {
    const from = tableMap.get(ref.fromTable);
    const to = tableMap.get(ref.toTable);
    if (!from || !to) return;

    const start = getAnchor(from, ref.fromField, "right");
    const end = getAnchor(to, ref.toField, "left");
    const middle = Math.max(40, Math.abs(end.x - start.x) / 2);
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("class", "relation-line");
    path.setAttribute("d", `M ${start.x} ${start.y} C ${start.x + middle} ${start.y}, ${end.x - middle} ${end.y}, ${end.x} ${end.y}`);
    relationLayer.appendChild(path);

    const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
    label.setAttribute("class", "relation-label");
    label.setAttribute("x", String((start.x + end.x) / 2 - 18));
    label.setAttribute("y", String((start.y + end.y) / 2 - 8));
    label.textContent = "1:N";
    relationLayer.appendChild(label);
  });
}

function getAnchor(table, fieldName, side) {
  const fieldIndex = Math.max(0, table.fields.findIndex((field) => field.name === fieldName));
  return {
    x: side === "right" ? table.x + table.width : table.x,
    y: table.y + 42 + fieldIndex * 34 + 17,
  };
}

function makeDraggable(card) {
  const header = card.querySelector(".table-head");
  header.addEventListener("pointerdown", (event) => {
    const table = diagram.tables.find((item) => item.name === card.dataset.table);
    const origin = { x: event.clientX, y: event.clientY, left: table.x, top: table.y };
    card.setPointerCapture(event.pointerId);

    const move = (moveEvent) => {
      table.x = origin.left + (moveEvent.clientX - origin.x) / zoom;
      table.y = origin.top + (moveEvent.clientY - origin.y) / zoom;
      card.style.left = `${table.x}px`;
      card.style.top = `${table.y}px`;
      relationLayer.innerHTML = "";
      renderRelations();
    };

    const up = () => {
      card.removeEventListener("pointermove", move);
      card.removeEventListener("pointerup", up);
    };

    card.addEventListener("pointermove", move);
    card.addEventListener("pointerup", up);
  });
}

function setZoom(nextZoom) {
  zoom = Math.min(1.6, Math.max(0.55, Number(nextZoom.toFixed(2))));
  canvas.style.transform = `scale(${zoom})`;
  relationLayer.style.transform = `scale(${zoom})`;
  document.querySelector("#zoomResetBtn").textContent = `${Math.round(zoom * 100)}%`;
}

function fitView() {
  const wrap = document.querySelector(".canvas-wrap");
  const tableRight = Math.max(...diagram.tables.map((table) => table.x + table.width), 800);
  const tableBottom = Math.max(...diagram.tables.map((table) => table.y + table.height), 500);
  const nextZoom = Math.min((wrap.clientWidth - 80) / tableRight, (wrap.clientHeight - 120) / tableBottom, 1.2);
  setZoom(nextZoom);
  wrap.scrollTo({ left: 0, top: 0, behavior: "smooth" });
}

function setEditorOpen(isOpen) {
  appShell.classList.toggle("editor-closed", !isOpen);
  toggleEditorBtn.textContent = isOpen ? "접기" : "열기";
  if (isOpen && editor) {
    requestAnimationFrame(() => editor.layout());
  }
}

function startResize(event) {
  const startX = event.clientX;
  const startWidth = appShell.getBoundingClientRect().width - document.querySelector(".workspace").getBoundingClientRect().width;
  resizeHandle.classList.add("dragging");
  resizeHandle.setPointerCapture(event.pointerId);

  const move = (moveEvent) => {
    const nextWidth = Math.min(640, Math.max(260, startWidth + moveEvent.clientX - startX));
    document.documentElement.style.setProperty("--sidebar-width", `${nextWidth}px`);
    if (editor) editor.layout();
  };

  const up = () => {
    resizeHandle.classList.remove("dragging");
    resizeHandle.removeEventListener("pointermove", move);
    resizeHandle.removeEventListener("pointerup", up);
  };

  resizeHandle.addEventListener("pointermove", move);
  resizeHandle.addEventListener("pointerup", up);
}

function initEditor() {
  if (!window.require) {
    schemaEditorEl.textContent = "Monaco Editor를 불러오지 못했습니다.";
    statusText.textContent = "에디터 로드 실패";
    return;
  }

  window.require.config({
    paths: {
      vs: "vendor/monaco-editor/vs",
    },
  });

  window.require(["vs/editor/editor.main"], () => {
    monaco.languages.register({ id: "dbml" });
    monaco.languages.setMonarchTokensProvider("dbml", {
      tokenizer: {
        root: [
          [/\b(Table|Ref)\b/, "keyword"],
          [/\b(pk|unique|not null)\b/, "type.identifier"],
          [/[{}[\]:.><-]/, "delimiter"],
          [/\/\/.*$/, "comment"],
          [/\b(int|varchar|text|timestamp|boolean|decimal|date|datetime)\b/, "type"],
        ],
      },
    });

    editor = monaco.editor.create(schemaEditorEl, {
      value: sampleSchema,
      language: "dbml",
      theme: "vs-dark",
      automaticLayout: true,
      fontFamily: "Consolas, 'Courier New', monospace",
      fontSize: 14,
      lineHeight: 22,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      wordWrap: "on",
      tabSize: 2,
      overviewRulerBorder: false,
      renderLineHighlight: "line",
    });

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => render());
    editor.onDidChangeModelContent(scheduleRender);
    render();
  });
}

function getEditorValue() {
  return editor ? editor.getValue() : "";
}

function setEditorValue(value) {
  if (editor) {
    editor.setValue(value);
  }
}
