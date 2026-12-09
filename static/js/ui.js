// Componentes de interface reutilizaveis: elementos, icones, toasts, modais,
// confirmacao e campo de busca com autocomplete.

export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "html") node.innerHTML = value;
    else if (key === "text") node.textContent = value;
    else if (key === "dataset") Object.assign(node.dataset, value);
    else if (key.startsWith("on") && typeof value === "function")
      node.addEventListener(key.slice(2).toLowerCase(), value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function normalize(str) {
  return String(str ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function field(label, control, help) {
  return el("div", { class: "field" }, [
    el("label", { text: label }),
    control,
    help ? el("span", { class: "help", text: help }) : null,
  ]);
}


// ---------------------------------- Icones ---------------------------------
const ICONS = {
  jar: '<path d="M8 2h8"/><path d="M9 2v2.2a4 4 0 0 0-2.2 3.5v10.8A3.5 3.5 0 0 0 10.3 22h3.4a3.5 3.5 0 0 0 3.5-3.5V7.7A4 4 0 0 0 15 4.2V2"/><path d="M6.8 11h10.4"/>',
  book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v18H6.5A2.5 2.5 0 0 0 4 22z"/><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20"/>',
  cake: '<path d="M12 3v3"/><circle cx="12" cy="2.4" r="1.1"/><path d="M5 12h14a2 2 0 0 1 2 2v6H3v-6a2 2 0 0 1 2-2z"/><path d="M3 16h18"/><path d="M7 12v4M12 12v4M17 12v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>',
  print: '<path d="M6 9V3h12v6"/><path d="M6 18H4v-6h16v6h-2"/><path d="M8 14h8v7H8z"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.4 12.3a2 2 0 0 0 2 1.7h8.4a2 2 0 0 0 2-1.6L21 7H6"/>',
  cocoa: '<path d="M12 3c-3.5 1.7-5.5 5.1-5.5 9.1 0 4.8 2.6 8.6 5.5 10.4 2.9-1.8 5.5-5.6 5.5-10.4C17.5 8.1 15.5 4.7 12 3z"/><path d="M12 4.2v17.5"/><path d="M12 9.2c-1.4.3-2.5 1.1-3.1 2.2M12 9.2c1.4.3 2.5 1.1 3.1 2.2"/><path d="M12 14.2c-1.4.3-2.5 1.1-3.1 2.2M12 14.2c1.4.3 2.5 1.1 3.1 2.2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/>',
};

export function icon(name, size = 20) {
  const path = ICONS[name] || "";
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
}

// ---------------------------------- Toast ----------------------------------
export function toast(message, type = "") {
  const root = document.getElementById("toast-root");
  const node = el("div", { class: `toast ${type}`, text: message });
  root.appendChild(node);
  setTimeout(() => {
    node.style.transition = "opacity .3s ease, transform .3s ease";
    node.style.opacity = "0";
    node.style.transform = "translateY(10px)";
    setTimeout(() => node.remove(), 320);
  }, 2800);
}

// ---------------------------------- Modal ----------------------------------
export function openModal({ title, subtitle, body, footer, wide = false, onClose }) {
  const root = document.getElementById("modal-root");
  const overlay = el("div", { class: "overlay" });
  const modal = el("div", { class: "modal" + (wide ? " wide" : "") });

  const closeBtn = el("button", {
    class: "modal-close",
    html: icon("close", 22),
    "aria-label": "Fechar",
  });

  let closed = false;
  const escHandler = (e) => {
    if (e.key === "Escape") close();
  };
  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener("keydown", escHandler);
    overlay.remove();
    document.body.style.overflow = "";
    if (onClose) onClose();
  }

  closeBtn.addEventListener("click", close);
  overlay.addEventListener("mousedown", (e) => {
    if (e.target === overlay) close();
  });
  document.addEventListener("keydown", escHandler);

  const head = el("div", { class: "modal-head" }, [
    el("div", {}, [el("h2", { text: title }), subtitle ? el("p", { text: subtitle }) : null]),
    closeBtn,
  ]);

  modal.appendChild(head);
  if (body) modal.appendChild(el("div", { class: "modal-body" }, [body]));
  if (footer) modal.appendChild(el("div", { class: "modal-foot" }, footer));
  overlay.appendChild(modal);
  root.appendChild(overlay);

  document.body.style.overflow = "hidden";

  return { close };
}

export function confirmDialog({ title = "Confirmar", message, confirmText = "Confirmar", danger = false }) {
  return new Promise((resolve) => {
    let decided = false;
    const footer = [
      el("button", {
        class: "btn btn-ghost",
        text: "Cancelar",
        onClick: () => {
          decided = true;
          handle.close();
          resolve(false);
        },
      }),
      el("button", {
        class: `btn ${danger ? "btn-danger" : "btn-primary"}`,
        text: confirmText,
        onClick: () => {
          decided = true;
          handle.close();
          resolve(true);
        },
      }),
    ];
    const handle = openModal({
      title,
      body: el("p", { text: message, style: "margin:0;color:var(--ink-soft)" }),
      footer,
      onClose: () => {
        if (!decided) resolve(false);
      },
    });
  });
}

// ------------------------------ Autocomplete -------------------------------
export function createAutocomplete({
  input,
  getItems,
  searchText,
  renderItem,
  onSelect,
  onInput,
  max = 8,
  emptyText = "Nenhum resultado",
}) {
  const wrap = input.parentElement;
  wrap.classList.add("ac");
  const list = el("div", { class: "ac-list" });
  wrap.appendChild(list);

  let cache = null;
  let results = [];
  let active = -1;

  function invalidate() {
    cache = null;
  }

  async function ensureItems() {
    if (cache === null) cache = await getItems();
    return cache;
  }

  function paint() {
    list.innerHTML = "";
    if (!results.length) {
      const txt = typeof emptyText === "function" ? emptyText(input.value) : emptyText;
      list.appendChild(el("div", { class: "ac-empty", text: txt }));
      list.classList.add("open");
      return;
    }
    results.forEach((item, i) => {
      const info = renderItem(item) || {};
      const row = el("button", {
        type: "button",
        class: "ac-item" + (i === active ? " active" : ""),
      });
      row.appendChild(el("span", { class: "ac-label", text: info.label || "" }));
      if (info.sub) row.appendChild(el("span", { class: "ac-sub", text: info.sub }));
      row.addEventListener("mousedown", (e) => {
        e.preventDefault();
        choose(item);
      });
      list.appendChild(row);
    });
    list.classList.add("open");
  }

  function choose(item) {
    input.value = (renderItem(item) || {}).label || "";
    close();
    onSelect?.(item);
  }

  function close() {
    list.classList.remove("open");
    active = -1;
  }

  async function openList(term) {
    const items = await ensureItems();
    const t = normalize(term);
    const filtered = t ? items.filter((it) => normalize(searchText(it)).includes(t)) : items;
    results = filtered.slice(0, max);
    active = results.length ? 0 : -1;
    paint();
  }

  input.addEventListener("focus", () => openList(input.value));
  input.addEventListener("input", () => {
    onInput?.(input.value);
    openList(input.value);
  });
  input.addEventListener("keydown", (e) => {
    if (!list.classList.contains("open")) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      active = Math.min(active + 1, results.length - 1);
      paint();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      active = Math.max(active - 1, 0);
      paint();
    } else if (e.key === "Enter") {
      if (active >= 0 && results[active]) {
        e.preventDefault();
        choose(results[active]);
      }
    } else if (e.key === "Escape") {
      close();
    }
  });
  input.addEventListener("blur", () => setTimeout(close, 130));

  return { invalidate, close };
}
