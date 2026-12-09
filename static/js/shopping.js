import { api } from "./api.js";
import { dateBR, num } from "./format.js";
import { escapeHtml, icon } from "./ui.js";

const KEY = "rc_confeitaria";
const params = new URLSearchParams(location.search);
const id = params.get("id");
const root = document.getElementById("shopping");
const confInput = document.getElementById("conf");
const printBtn = document.getElementById("print-btn");
const reportLink = document.getElementById("report-link");

confInput.value = localStorage.getItem(KEY) || "";
confInput.addEventListener("input", () => localStorage.setItem(KEY, confInput.value.trim()));
printBtn.addEventListener("click", () => window.print());

function confName() {
  return (localStorage.getItem(KEY) || "").trim() || "Minha Confeitaria";
}

function unitText(unit) {
  return unit === "un" ? "un" : unit || "g";
}

function qtyText(item) {
  const decimals = item.unit === "un" && Number.isInteger(item.quantity) ? 0 : 1;
  return `${num(item.quantity, decimals)} ${unitText(item.unit)}`;
}

const SECTIONS = [
  { key: "ingrediente", title: "Ingredientes" },
  { key: "embalagem", title: "Embalagem" },
  { key: "decoracao", title: "Decoração" },
  { key: "outros", title: "Outros" },
];

function sectionHtml(title, items) {
  if (!items || !items.length) return "";
  const rows = items
    .map(
      (it) => `<tr>
        <td class="check"><input type="checkbox" /></td>
        <td>${escapeHtml(it.name)}</td>
        <td class="num">${qtyText(it)}</td>
      </tr>`
    )
    .join("");
  return `<h2>${title}</h2>
    <table>
      <thead><tr><th class="check"></th><th>Item</th><th class="num">Quantidade</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

async function main() {
  if (!id) {
    root.innerHTML =
      '<div class="msg">Nenhum bolo informado. Abra a lista pela tela de Montagem de Bolos.</div>';
    return;
  }
  reportLink.href = `/report.html?id=${encodeURIComponent(id)}`;

  let data;
  try {
    data = await api.cakes.shoppingList(id);
  } catch (err) {
    root.innerHTML = `<div class="msg">${escapeHtml(err.message)}</div>`;
    return;
  }

  const body = SECTIONS.map((s) => sectionHtml(s.title, data[s.key])).join("");
  const title = data.name || `Bolo ${num(data.diameter, 0)} cm`;
  const total = SECTIONS.reduce((sum, s) => sum + (data[s.key]?.length || 0), 0);

  root.innerHTML = `
    <div class="sheet">
      <header class="rep-head">
        <div class="rep-brand">
          <div class="mark">${icon("cocoa", 26)}</div>
          <div>
            <b>${escapeHtml(confName())}</b>
            <span>Lista de compras</span>
          </div>
        </div>
        <div class="rep-date">
          Emitido em<br /><b>${dateBR(new Date().toISOString())}</b>
        </div>
      </header>

      <div class="rep-title">
        <h1>${escapeHtml(title)}</h1>
        <div class="meta">
          Diâmetro ${num(data.diameter, 0)} cm • ${total} ${total === 1 ? "item" : "itens"} para comprar
        </div>
      </div>

      ${body || '<div class="rep-note">Nenhum item para comprar neste bolo.</div>'}

      <div class="rep-note">
        Quantidades estimadas com base nas receitas e no tamanho do bolo. Ajuste conforme a perda no preparo.
      </div>

      <div class="rep-foot">
        ${escapeHtml(confName())} • Documento gerado pelo Cacau de Carol
      </div>
    </div>
  `;
}

main();
