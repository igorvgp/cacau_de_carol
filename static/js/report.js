import { api } from "./api.js";
import { brl, dateBR, grams, num } from "./format.js";
import { escapeHtml, icon } from "./ui.js";

const KEY = "rc_confeitaria";
const params = new URLSearchParams(location.search);
const id = params.get("id");
const root = document.getElementById("report");
const confInput = document.getElementById("conf");
const printBtn = document.getElementById("print-btn");
const shoppingBtn = document.getElementById("shopping-btn");
if (id) shoppingBtn.href = `/shopping.html?id=${encodeURIComponent(id)}`;

confInput.value = localStorage.getItem(KEY) || "";
confInput.addEventListener("input", () => localStorage.setItem(KEY, confInput.value.trim()));
printBtn.addEventListener("click", () => window.print());

function confName() {
  return (localStorage.getItem(KEY) || "").trim() || "Minha Confeitaria";
}

function unitText(unit) {
  if (unit === "un") return "un";
  return unit || "g";
}

function ingredientsTable(recipe) {
  if (!recipe.items.length) return '<div class="rep-note">Sem ingredientes cadastrados.</div>';
  const rows = recipe.items
    .map(
      (it) => `<tr>
        <td>${escapeHtml(it.ingredient_name)}</td>
        <td class="num">${num(it.quantity, 0)} ${unitText(it.unit)}</td>
        <td class="num">${brl(it.cost)}</td>
      </tr>`
    )
    .join("");
  return `<table>
      <thead><tr><th>Ingrediente</th><th class="num">Quantidade</th><th class="num">Custo</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function componentRows(components) {
  return components
    .map(
      (c) => `<tr>
        <td>${escapeHtml(c.label)}</td>
        <td class="num">${qtyCell(c)}</td>
        <td class="num">${brl(c.cost)}</td>
      </tr>`
    )
    .join("");
}

function qtyCell(c) {
  if (c.unit) return `${num(c.quantity, Number.isInteger(c.quantity) ? 0 : 2)} ${unitText(c.unit)}`;
  return grams(c.quantity);
}

function extrasHtml(title, list) {
  if (!list || !list.length) return "";
  const rows = list
    .map(
      (e) => `<tr>
        <td>${escapeHtml(e.name)}</td>
        <td class="num">${qtyCell({ quantity: e.quantity, unit: e.unit })}</td>
        <td class="num">${brl(e.cost)}</td>
      </tr>`
    )
    .join("");
  return `<h2>${title}</h2>
    <table>
      <thead><tr><th>Item</th><th class="num">Quantidade</th><th class="num">Custo</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

async function main() {
  if (!id) {
    root.innerHTML = '<div class="msg">Nenhum bolo informado. Abra o relatório pela tela de Montagem de Bolos.</div>';
    return;
  }

  let cake;
  try {
    cake = await api.cakes.get(id);
  } catch (err) {
    root.innerHTML = `<div class="msg">${escapeHtml(err.message)}</div>`;
    return;
  }

  const massa = cake.massa ? await api.recipes.get(cake.massa.recipe_id) : null;
  const cobertura = cake.cobertura ? await api.recipes.get(cake.cobertura.recipe_id) : null;
  const layers = [];
  for (const layer of cake.layers) {
    layers.push({ ...layer, recipe: await api.recipes.get(layer.recipe_id) });
  }

  const components = [
    ...(massa ? [{ label: `Massa — ${massa.name}`, quantity: massa.effective_weight, cost: massa.total_cost }] : []),
    ...layers.map((l, i) => ({ label: `Recheio ${i + 1} — ${l.name}`, quantity: l.quantity, cost: l.cost })),
    ...(cobertura ? [{ label: `Cobertura — ${cobertura.name}`, quantity: cake.cobertura.weight, cost: cake.cobertura.cost }] : []),
    ...(cake.embalagem || []).map((e) => ({ label: `Embalagem — ${e.name}`, quantity: e.quantity, unit: e.unit, cost: e.cost })),
    ...(cake.decoracao || []).map((e) => ({ label: `Decoração — ${e.name}`, quantity: e.quantity, unit: e.unit, cost: e.cost })),
  ];

  const recheiosHtml = layers
    .map(
      (l, i) => `
      <h2>Recheio ${i + 1} — ${escapeHtml(l.name)}
        <span class="tag">camada de ${grams(l.quantity)} • custo ${brl(l.cost)}</span>
      </h2>
      ${ingredientsTable(l.recipe)}`
    )
    .join("");

  const coberturaHtml = cobertura
    ? `<h2>Cobertura — ${escapeHtml(cobertura.name)}
        <span class="tag">usado ${grams(cake.cobertura.weight)} • custo ${brl(cake.cobertura.cost)}</span>
      </h2>
      ${ingredientsTable(cobertura)}`
    : "";

  const embalagemHtml = extrasHtml("Embalagem", cake.embalagem);
  const decoracaoHtml = extrasHtml("Decoração", cake.decoracao);

  const profit = cake.profit_percent;
  const sale = cake.sale_price;
  const title = cake.name || `Bolo ${num(cake.diameter, 0)} cm`;

  root.innerHTML = `
    <div class="sheet">
      <header class="rep-head">
        <div class="rep-brand">
          <div class="mark">${icon("cocoa", 26)}</div>
          <div>
            <b>${escapeHtml(confName())}</b>
            <span>Relatório de produção</span>
          </div>
        </div>
        <div class="rep-date">
          Emitido em<br /><b>${dateBR(new Date().toISOString())}</b>
        </div>
      </header>

      <div class="rep-title">
        <h1>${escapeHtml(title)}</h1>
        <div class="meta">
          Diâmetro ${num(cake.diameter, 0)} cm • ${layers.length} ${layers.length === 1 ? "camada de recheio" : "camadas de recheio"} • Peso estimado ${grams(cake.total_weight)}
        </div>
      </div>

      <div class="summary-boxes">
        <div class="box"><span>Custo de produção</span><b>${brl(cake.total_cost)}</b></div>
        <div class="box"><span>Valor de venda</span><b>${sale != null ? brl(sale) : "—"}</b></div>
        <div class="box"><span>Lucro</span><b>${profit != null ? `${num(profit, 1)} %` : "—"}</b></div>
        <div class="box"><span>Peso total</span><b>${grams(cake.total_weight)}</b></div>
      </div>

      ${
        massa
          ? `<h2>Massa — ${escapeHtml(massa.name)}
              <span class="tag">receita completa • ${grams(massa.effective_weight)} • custo ${brl(massa.total_cost)}</span>
            </h2>
            ${ingredientsTable(massa)}`
          : ""
      }

      ${recheiosHtml}

      ${coberturaHtml}

      ${embalagemHtml}

      ${decoracaoHtml}

      <h2>Composição de custos</h2>
      <table>
        <thead><tr><th>Componente</th><th class="num">Quantidade</th><th class="num">Custo</th></tr></thead>
        <tbody>
          ${componentRows(components)}
          <tr class="total">
            <td>Total</td>
            <td class="num">${grams(cake.total_weight)}</td>
            <td class="num">${brl(cake.total_cost)}</td>
          </tr>
        </tbody>
      </table>

      <div class="rep-note">
        O peso informado é uma estimativa — ajuste o peso final das receitas quando houver perda durante o preparo.
      </div>

      <div class="rep-foot">
        ${escapeHtml(confName())} • Documento gerado pelo Cacau de Carol
      </div>
    </div>
  `;
}

main();
