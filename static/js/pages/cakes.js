import { api } from "../api.js";
import { brl, grams, num, parseNum, toInput, unitShort } from "../format.js";
import { el, icon, toast, confirmDialog, createAutocomplete, openModal, field } from "../ui.js";

const DIAMETERS = [10, 15, 20, 25];

export async function renderCakes(view) {
  view.innerHTML = "";

  let massaRecipes = [];
  let cremeRecipes = [];

  view.append(
    el("div", { class: "view-head" }, [
      el("h1", { text: "Montagem de Bolos" }),
      el(
        "p",
        {
          text:
            "Escolha a massa, o tamanho e as camadas de recheio. O sistema calcula o custo de produção e define o preço de venda.",
        },
      ),
    ]),
  );

  // ------------------------------- Montagem ---------------------------------
  const nameInput = el("input", { type: "text", placeholder: "Ex.: Bolo da Ana (opcional)", autocomplete: "off" });
  const massaInput = el("input", { type: "text", placeholder: "Buscar massa...", autocomplete: "off" });
  const diameterSelect = el(
    "select",
    {},
    [el("option", { value: "", text: "Selecione..." }), ...DIAMETERS.map((d) => el("option", { value: d, text: `${d} cm` }))],
  );
  const layersWrap = el("div", {});
  const layers = [];

  const miniInfoStyle = "font-size:12.5px;color:var(--muted);margin-top:-2px";
  const coberturaInput = el("input", { type: "text", placeholder: "Buscar cobertura...", autocomplete: "off" });
  const coberturaQty = el("input", { type: "text", inputmode: "decimal", placeholder: "Qtd (g)" });
  const coberturaInfo = el("div", { style: miniInfoStyle, text: "Opcional — busque uma receita para usar como cobertura." });
  const cobertura = { recipeId: null, costPerGram: 0 };

  const embalagemWrap = el("div", {});
  const embalagemItems = [];
  const decoracaoWrap = el("div", {});
  const decoracaoItems = [];

  const addLayerBtn = el("button", {
    class: "btn btn-soft btn-sm",
    html: `${icon("plus", 16)}<span>Adicionar recheio</span>`,
    onClick: () => addLayer(),
  });

  const addEmbalagemBtn = el("button", {
    class: "btn btn-soft btn-sm",
    html: `${icon("plus", 16)}<span>Adicionar embalagem</span>`,
    onClick: () => addExtra(embalagemItems, embalagemWrap, "embalagem"),
  });

  const addDecoracaoBtn = el("button", {
    class: "btn btn-soft btn-sm",
    html: `${icon("plus", 16)}<span>Adicionar decoração</span>`,
    onClick: () => addExtra(decoracaoItems, decoracaoWrap, "decoracao"),
  });

  const summaryBtn = el("button", {
    class: "btn btn-primary",
    html: `${icon("file", 18)}<span>Ver resumo e calcular</span>`,
    onClick: () => openSummary(),
  });

  const formCard = el("div", { class: "card" }, [
    el("div", { class: "card-head" }, [
      el("h2", { text: "Nova montagem" }),
      el("span", { class: "hint", text: "Cada linha de recheio é uma camada do bolo." }),
    ]),
    el("div", { class: "grid cols-2 keep-2" }, [
      field("Identificação do bolo", nameInput, "Opcional — ajuda a identificar o pedido."),
      field("Tamanho do bolo", diameterSelect),
    ]),
    field("Tipo de massa", massaInput, "As massas são filtradas pelo diâmetro escolhido."),
    el("div", { class: "section-title", text: "Camadas de recheio" }),
    layersWrap,
    addLayerBtn,
    el("div", { class: "section-title", text: "Cobertura" }),
    el("div", { class: "grid cols-2 keep-2" }, [
      field("Cobertura (receita)", coberturaInput),
      field("Quantidade", coberturaQty),
    ]),
    coberturaInfo,
    el("div", { class: "section-title", text: "Embalagem" }),
    embalagemWrap,
    addEmbalagemBtn,
    el("div", { class: "section-title", text: "Decoração" }),
    decoracaoWrap,
    addDecoracaoBtn,
    el("div", { class: "row-actions", style: "margin-top:18px" }, [summaryBtn]),
  ]);
  view.append(formCard);

  // ------------------------------- Historico --------------------------------
  const historyWrap = el("div", { class: "item-list" });
  const historyCard = el("div", { class: "card" }, [
    el("div", { class: "card-head" }, [el("h2", { text: "Bolos montados" })]),
    historyWrap,
  ]);
  view.append(historyCard);

  // ------------------------------ Autocomplete ------------------------------
  const massaAc = createAutocomplete({
    input: massaInput,
    getItems: () => {
      const d = parseFloat(diameterSelect.value);
      return d ? massaRecipes.filter((r) => r.diameter === d) : massaRecipes;
    },
    searchText: (r) => r.name,
    renderItem: (r) => ({ label: `${r.name} (${num(r.diameter, 0)} cm)`, sub: `Custo da receita: ${brl(r.total_cost)}` }),
    onSelect: (r) => {
      massaInput.dataset.id = r.id;
    },
    onInput: () => {
      delete massaInput.dataset.id;
    },
    emptyText: () =>
      massaRecipes.length
        ? "Nenhuma massa para este diâmetro."
        : "Nenhuma massa cadastrada. Cadastre em Receitas.",
  });

  diameterSelect.addEventListener("change", () => {
    massaAc.invalidate();
    const d = parseFloat(diameterSelect.value);
    if (massaInput.dataset.id) {
      const selected = massaRecipes.find((r) => String(r.id) === massaInput.dataset.id);
      if (selected && d && selected.diameter !== d) {
        massaInput.value = "";
        delete massaInput.dataset.id;
      }
    }
    layers.forEach((line) => refreshSuggestion(line));
  });

  // ------------------------------ Cobertura ---------------------------------
  createAutocomplete({
    input: coberturaInput,
    getItems: () => cremeRecipes,
    searchText: (r) => r.name,
    renderItem: (r) => ({ label: r.name, sub: `Custo da receita: ${brl(r.total_cost)} • ${grams(r.effective_weight)}` }),
    onSelect: (r) => {
      cobertura.recipeId = r.id;
      cobertura.costPerGram = r.cost_per_gram;
      coberturaInput.value = r.name;
      if (!(parseNum(coberturaQty.value) > 0)) {
        coberturaQty.value = toInput(Math.round(r.effective_weight));
      }
      updateCoberturaInfo();
    },
    onInput: () => {
      cobertura.recipeId = null;
      updateCoberturaInfo();
    },
    emptyText: "Nenhuma receita de recheio/cobertura. Cadastre em Receitas.",
  });

  coberturaQty.addEventListener("input", updateCoberturaInfo);

  function updateCoberturaInfo() {
    const qty = parseNum(coberturaQty.value);
    if (cobertura.recipeId == null) {
      coberturaInfo.textContent = "Opcional — busque uma receita para usar como cobertura.";
      return;
    }
    coberturaInfo.textContent =
      qty > 0
        ? `Cobertura: ${brl(qty * cobertura.costPerGram)} (${grams(qty)})`
        : "Informe a quantidade em gramas.";
  }

  // -------------------- Itens de embalagem / decoração ----------------------
  function addExtra(list, wrap, category) {
    const ingInput = el("input", { type: "text", placeholder: "Buscar item...", autocomplete: "off" });
    const ingCell = el("div", {}, [ingInput]);
    const qtyInput = el("input", { type: "text", inputmode: "decimal", placeholder: "Qtd" });
    const removeBtn = el("button", { class: "line-remove", html: icon("close", 18), title: "Remover" });
    const infoEl = el("div", { class: "line-cost", text: "Selecione um item." });
    const row = el("div", { class: "line-row" }, [ingCell, qtyInput, removeBtn, infoEl]);

    const line = { row, ingInput, qtyInput, infoEl, ingredientId: null, unit: null, unitPrice: 0 };

    createAutocomplete({
      input: ingInput,
      getItems: async () =>
        (await api.ingredients.list()).filter((i) => i.category === category),
      searchText: (i) => i.name,
      renderItem: (i) => ({ label: i.name, sub: `${brl(i.unit_price)} por ${unitShort(i.unit)}` }),
      onSelect: (i) => {
        line.ingredientId = i.id;
        line.unit = i.unit;
        line.unitPrice = i.unit_price;
        ingInput.value = i.name;
        qtyInput.placeholder = `Qtd em ${unitShort(i.unit)}`;
        updateExtraInfo(line);
      },
      onInput: () => {
        line.ingredientId = null;
        updateExtraInfo(line);
      },
      emptyText:
        category === "decoracao"
          ? "Nenhum item de decoração. Cadastre na página Ingredientes."
          : "Nenhum item de embalagem. Cadastre na página Ingredientes.",
    });

    qtyInput.addEventListener("input", () => updateExtraInfo(line));
    removeBtn.addEventListener("click", () => {
      const idx = list.indexOf(line);
      if (idx >= 0) list.splice(idx, 1);
      row.remove();
    });

    list.push(line);
    wrap.appendChild(row);
  }

  function updateExtraInfo(line) {
    const qty = parseNum(line.qtyInput.value);
    if (line.ingredientId == null) {
      line.infoEl.textContent = "Selecione um item.";
      return;
    }
    line.infoEl.textContent =
      qty > 0
        ? `Custo: ${brl(qty * line.unitPrice)} (${num(qty, 2)} ${unitShort(line.unit)})`
        : `Informe a quantidade em ${unitShort(line.unit)}.`;
  }

  function fmtQty(c) {
    if (c.unit) return `${num(c.quantity, Number.isInteger(c.quantity) ? 0 : 2)} ${unitShort(c.unit)}`;
    return grams(c.quantity);
  }

  function addLayer(initial = {}) {
    const recInput = el("input", { type: "text", placeholder: "Buscar recheio...", autocomplete: "off", value: initial.name || "" });
    const recCell = el("div", {}, [recInput]);
    const qtyInput = el("input", { type: "text", inputmode: "decimal", placeholder: "Qtd (g)", value: initial.quantity != null ? toInput(initial.quantity) : "" });
    const removeBtn = el("button", { class: "line-remove", html: icon("close", 18), title: "Remover" });
    const infoEl = el("div", { class: "line-cost", text: "Selecione um recheio." });
    const row = el("div", { class: "line-row" }, [recCell, qtyInput, removeBtn, infoEl]);

    const line = { row, recInput, qtyInput, infoEl, recipeId: initial.recipe_id ?? null, unitPrice: 0, costPerGram: 0 };

    createAutocomplete({
      input: recInput,
      getItems: () => cremeRecipes,
      searchText: (r) => r.name,
      renderItem: (r) => ({ label: r.name, sub: `${brl(r.cost_per_gram)} por g` }),
      onSelect: (r) => {
        line.recipeId = r.id;
        line.costPerGram = r.cost_per_gram;
        recInput.value = r.name;
        updateLayerInfo(line);
        refreshSuggestion(line);
      },
      onInput: () => {
        line.recipeId = null;
        updateLayerInfo(line);
      },
      emptyText: "Nenhum recheio encontrado. Cadastre em Receitas.",
    });

    qtyInput.addEventListener("input", () => {
      line.suggested = false;
      updateLayerInfo(line);
    });
    removeBtn.addEventListener("click", () => {
      const idx = layers.indexOf(line);
      if (idx >= 0) layers.splice(idx, 1);
      row.remove();
    });

    layers.push(line);
    layersWrap.appendChild(row);
    if (line.recipeId != null) {
      updateLayerInfo(line);
      refreshSuggestion(line);
    }
  }

  function updateLayerInfo(line) {
    const qty = parseNum(line.qtyInput.value);
    if (line.recipeId == null) {
      line.infoEl.textContent = "Selecione um recheio.";
      return;
    }
    const parts = [];
    if (qty > 0) parts.push(`Custo da camada: ${brl(qty * line.costPerGram)}`);
    if (line.suggested) parts.push("quantidade sugerida automaticamente (editável)");
    line.infoEl.textContent = parts.length ? parts.join(" • ") : "Informe a quantidade em gramas.";
  }

  async function refreshSuggestion(line) {
    const d = parseFloat(diameterSelect.value);
    if (!d || line.recipeId == null) return;
    const hasQty = parseNum(line.qtyInput.value) > 0;
    if (hasQty) return;
    try {
      const res = await api.cakes.suggestion(d, line.recipeId);
      if (res.quantity != null && line.recipeId != null && !(parseNum(line.qtyInput.value) > 0)) {
        line.qtyInput.value = toInput(Math.round(res.quantity));
        line.suggested = true;
        updateLayerInfo(line);
      }
    } catch {
      /* silencioso */
    }
  }

  // ------------------------------ Resumo ------------------------------------
  async function openSummary() {
    const massaId = massaInput.dataset.id ? Number(massaInput.dataset.id) : null;
    const diameter = parseFloat(diameterSelect.value);
    if (!massaId) return toast("Selecione o tipo de massa.", "error");
    if (!diameter) return toast("Selecione o tamanho do bolo.", "error");

    const validLayers = layers.filter((l) => l.recipeId != null && parseNum(l.qtyInput.value) > 0);

    const validEmbalagem = embalagemItems.filter((l) => l.ingredientId != null && parseNum(l.qtyInput.value) > 0);
    if (embalagemItems.some((l) => l.ingredientId != null && !(parseNum(l.qtyInput.value) > 0))) {
      return toast("Informe a quantidade de todos os itens de embalagem.", "error");
    }

    const validDecoracao = decoracaoItems.filter((l) => l.ingredientId != null && parseNum(l.qtyInput.value) > 0);
    if (decoracaoItems.some((l) => l.ingredientId != null && !(parseNum(l.qtyInput.value) > 0))) {
      return toast("Informe a quantidade de todos os itens de decoração.", "error");
    }

    if (cobertura.recipeId != null && !(parseNum(coberturaQty.value) > 0)) {
      return toast("Informe a quantidade da cobertura.", "error");
    }

    summaryBtn.disabled = true;
    let massaFull;
    let coberturaFull = null;
    const recheiosFull = {};
    try {
      massaFull = await api.recipes.get(massaId);
      for (const l of validLayers) {
        if (!recheiosFull[l.recipeId]) recheiosFull[l.recipeId] = await api.recipes.get(l.recipeId);
      }
      if (cobertura.recipeId != null) coberturaFull = await api.recipes.get(cobertura.recipeId);
    } catch (err) {
      toast(err.message, "error");
      summaryBtn.disabled = false;
      return;
    }
    summaryBtn.disabled = false;

    // Composicao de custos
    const components = [];
    const massaCost = massaFull.total_cost;
    const massaWeight = massaFull.effective_weight;
    components.push({ label: `Massa — ${massaFull.name}`, quantity: massaWeight, cost: massaCost });

    let layersCost = 0;
    let layersWeight = 0;
    validLayers.forEach((l, idx) => {
      const rec = recheiosFull[l.recipeId];
      const qty = parseNum(l.qtyInput.value);
      const cost = qty * rec.cost_per_gram;
      layersCost += cost;
      layersWeight += qty;
      components.push({ label: `Recheio ${idx + 1} — ${rec.name}`, quantity: qty, cost });
    });

    let coberturaCost = 0;
    let coberturaWeight = 0;
    if (coberturaFull) {
      coberturaWeight = parseNum(coberturaQty.value);
      coberturaCost = coberturaWeight * coberturaFull.cost_per_gram;
      components.push({ label: `Cobertura — ${coberturaFull.name}`, quantity: coberturaWeight, cost: coberturaCost });
    }

    let extrasCost = 0;
    validEmbalagem.forEach((l) => {
      const qty = parseNum(l.qtyInput.value);
      const cost = qty * l.unitPrice;
      extrasCost += cost;
      components.push({ label: `Embalagem — ${l.ingInput.value}`, quantity: qty, unit: l.unit, cost });
    });
    validDecoracao.forEach((l) => {
      const qty = parseNum(l.qtyInput.value);
      const cost = qty * l.unitPrice;
      extrasCost += cost;
      components.push({ label: `Decoração — ${l.ingInput.value}`, quantity: qty, unit: l.unit, cost });
    });

    const totalCost = massaCost + layersCost + coberturaCost + extrasCost;
    const totalWeight = massaWeight + layersWeight + coberturaWeight;

    // -------------------- Elementos do modal --------------------
    const summaryBody = el("div", {}, [
      el("div", { class: "summary-grid" }, [
        el("div", { class: "summary-box" }, [el("span", { text: "Massa" }), el("b", { text: massaFull.name })]),
        el("div", { class: "summary-box" }, [el("span", { text: "Diâmetro" }), el("b", { text: `${num(diameter, 0)} cm` })]),
        el("div", { class: "summary-box" }, [el("span", { text: "Peso total estimado" }), el("b", { text: grams(totalWeight) })]),
        el("div", { class: "summary-box" }, [el("span", { text: "Custo de produção" }), el("b", { text: brl(totalCost) })]),
      ]),
      el("div", { class: "section-title", text: "Composição de custos" }),
      el("table", { class: "data" }, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "Componente" }),
            el("th", { class: "num", text: "Quantidade" }),
            el("th", { class: "num", text: "Custo" }),
          ]),
        ]),
        el("tbody", {}, [
          ...components.map((c) =>
            el("tr", {}, [
              el("td", { text: c.label }),
              el("td", { class: "num", text: fmtQty(c) }),
              el("td", { class: "num", text: brl(c.cost) }),
            ]),
          ),
          el("tr", { class: "total" }, [
            el("td", { text: "Total" }),
            el("td", { class: "num", text: grams(totalWeight) }),
            el("td", { class: "num", text: brl(totalCost) }),
          ]),
        ]),
      ]),
    ]);

    // -------------------- Precificacao --------------------
    const saleInput = el("input", { type: "text", inputmode: "decimal", placeholder: "Ex.: 320,00" });
    const profitInput = el("input", { type: "text", inputmode: "decimal", placeholder: "Ex.: 150" });
    const profitValue = el("b", { text: "—" });
    const markupBox = el("div", { class: "inline-total" }, [
      el("div", { class: "stat" }, [el("span", { text: "Lucro sobre o custo" }), profitValue]),
    ]);

    function applyFromSale() {
      const sale = parseNum(saleInput.value);
      if (Number.isNaN(sale) || totalCost <= 0) {
        profitInput.value = "";
        profitValue.textContent = "—";
        return;
      }
      const p = ((sale - totalCost) / totalCost) * 100;
      profitInput.value = toInput(Math.round(p * 100) / 100);
      profitValue.textContent = `${num(p, 2)} %`;
    }
    function applyFromProfit() {
      const p = parseNum(profitInput.value);
      if (Number.isNaN(p)) {
        saleInput.value = "";
        profitValue.textContent = "—";
        return;
      }
      const sale = totalCost * (1 + p / 100);
      saleInput.value = toInput(Math.round(sale * 100) / 100);
      profitValue.textContent = `${num(p, 2)} %`;
    }
    saleInput.addEventListener("input", applyFromSale);
    profitInput.addEventListener("input", applyFromProfit);

    const pricingBody = el("div", { style: "margin-top:22px" }, [
      el("div", { class: "section-title", text: "Precificação" }),
      el("div", { class: "two-col" }, [
        field("Valor de venda (R$)", saleInput, "Preencha para calcular o lucro."),
        field("Lucro (%)", profitInput, "Preencha para calcular o valor de venda."),
      ]),
      markupBox,
    ]);

    const confirmBtn = el("button", {
      class: "btn btn-primary",
      html: `${icon("check", 18)}<span>Confirmar pedido</span>`,
    });
    const backBtn = el("button", { class: "btn btn-ghost", text: "Voltar" });

    const handle = openModal({
      title: "Resumo e precificação",
      subtitle: nameInput.value.trim() ? `Pedido: ${nameInput.value.trim()}` : "Confira os valores antes de confirmar.",
      body: el("div", {}, [summaryBody, pricingBody]),
      footer: [backBtn, confirmBtn],
      wide: true,
      onClose: () => {
        /* nada */
      },
    });
    backBtn.addEventListener("click", () => handle.close());

    confirmBtn.addEventListener("click", async () => {
      const sale = parseNum(saleInput.value);
      const profit = parseNum(profitInput.value);
      if (Number.isNaN(sale) && Number.isNaN(profit)) {
        return toast("Informe o valor de venda ou o percentual de lucro.", "error");
      }
      const payload = {
        name: nameInput.value.trim() || null,
        diameter,
        massa_recipe_id: massaId,
        cobertura_recipe_id: cobertura.recipeId,
        cobertura_quantity: cobertura.recipeId != null ? parseNum(coberturaQty.value) : null,
        embalagem: validEmbalagem.map((l) => ({ ingredient_id: l.ingredientId, quantity: parseNum(l.qtyInput.value) })),
        decoracao: validDecoracao.map((l) => ({ ingredient_id: l.ingredientId, quantity: parseNum(l.qtyInput.value) })),
        layers: validLayers.map((l) => ({ recipe_id: l.recipeId, quantity: parseNum(l.qtyInput.value) })),
        sale_price: Number.isNaN(sale) ? null : sale,
        profit_percent: Number.isNaN(profit) ? null : profit,
      };
      confirmBtn.disabled = true;
      try {
        const cake = await api.cakes.save(payload);
        toast("Pedido confirmado e salvo.", "success");
        handle.close();
        await loadHistory();
        window.open(`/report.html?id=${cake.id}`, "_blank");
      } catch (err) {
        toast(err.message, "error");
      } finally {
        confirmBtn.disabled = false;
      }
    });
  }

  // ------------------------------ Historico ---------------------------------
  function renderHistory(cakes) {
    historyWrap.innerHTML = "";
    if (!cakes.length) {
      historyWrap.append(
        el("div", { class: "empty" }, [
          el("div", { class: "big", text: "Nenhum bolo montado ainda" }),
          el("div", { text: "Monte o primeiro bolo no formulário acima." }),
        ]),
      );
      return;
    }
    cakes.forEach((c) => {
      const title = c.name || `Bolo ${num(c.diameter, 0)} cm`;
      historyWrap.append(
        el("div", { class: "item" }, [
          el("div", { class: "item-main" }, [
            el("div", { class: "t" }, [title, el("span", { class: "badge nude", text: `${num(c.diameter, 0)} cm` })]),
            el("div", {
              class: "s",
              text: `${c.layers.length} ${c.layers.length === 1 ? "recheio" : "recheios"} • peso ${grams(c.total_weight)} • ${c.sale_price != null ? `venda ${brl(c.sale_price)}` : ""}`,
            }),
          ]),
          el("div", { class: "item-side" }, [
            el("b", { text: brl(c.total_cost) }),
            el("div", { class: "s", text: c.profit_percent != null ? `lucro ${num(c.profit_percent, 1)}%` : "custo" }),
          ]),
          el("div", { class: "item-actions" }, [
            el("button", {
              class: "btn btn-ghost btn-sm",
              html: icon("print", 16),
              title: "Relatório",
              onClick: () => window.open(`/report.html?id=${c.id}`, "_blank"),
            }),
            el("button", {
              class: "btn btn-ghost btn-sm",
              html: icon("cart", 16),
              title: "Lista de compras",
              onClick: () => window.open(`/shopping.html?id=${c.id}`, "_blank"),
            }),
            el("button", {
              class: "btn btn-danger btn-sm",
              html: icon("trash", 16),
              title: "Excluir",
              onClick: () => removeCake(c),
            }),
          ]),
        ]),
      );
    });
  }

  async function removeCake(c) {
    const ok = await confirmDialog({
      title: "Excluir bolo",
      message: "Tem certeza que deseja excluir este bolo montado? Esta ação não pode ser desfeita.",
      confirmText: "Excluir",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.cakes.remove(c.id);
      toast("Bolo excluído.", "success");
      await loadHistory();
    } catch (err) {
      toast(err.message, "error");
    }
  }

  async function loadHistory() {
    const cakes = await api.cakes.list();
    renderHistory(cakes);
  }

  // --------------------------------- Init -----------------------------------
  const all = await api.recipes.list();
  massaRecipes = all.filter((r) => r.kind === "massa");
  cremeRecipes = all.filter((r) => r.kind === "recheio" || r.kind === "cobertura");

  addLayer();
  await loadHistory();
}
