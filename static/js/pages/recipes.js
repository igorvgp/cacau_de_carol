import { api } from "../api.js";
import { brl, grams, num, parseNum, toInput, unitShort, kindLabel } from "../format.js";
import { el, icon, toast, confirmDialog, createAutocomplete, openModal, field } from "../ui.js";

const DIAMETERS = [10, 15, 20, 25];
const KINDS = [
  { value: "massa", label: "Massa" },
  { value: "recheio", label: "Recheio" },
  { value: "cobertura", label: "Cobertura" },
  { value: "outro", label: "Outra preparação" },
];

export async function renderRecipes(view) {
  view.innerHTML = "";

  let allRecipes = [];
  let filterKind = "";
  let search = "";

  view.append(
    el("div", { class: "view-head" }, [
      el("h1", { text: "Receitas" }),
      el(
        "p",
        {
          text:
            "Cadastre massas, recheios e outras preparações. O custo é calculado automaticamente a partir do preço atualizado dos ingredientes.",
        },
      ),
    ]),
  );

  const searchInput = el("input", {
    type: "text",
    placeholder: "Buscar receita...",
    autocomplete: "off",
    onInput: () => {
      search = searchInput.value;
      paint();
    },
  });

  const chips = ["", "massa", "recheio", "cobertura", "outro"].map((kind, idx) =>
    el("button", {
      class: "chip" + (idx === 0 ? " active" : ""),
      dataset: { kind },
      text: idx === 0 ? "Todas" : kindLabel(kind),
      onClick: (e) => {
        filterKind = kind;
        chips.forEach((c) => c.classList.toggle("active", c.dataset.kind === kind));
        paint();
      },
    }),
  );

  const newBtn = el("button", {
    class: "btn btn-primary",
    html: `${icon("plus", 18)}<span>Nova receita</span>`,
    onClick: () => openRecipeForm(null),
  });

  const listWrap = el("div", { class: "item-list" });

  const card = el("div", { class: "card" }, [
    el("div", { class: "card-head" }, [
      el("h2", { text: "Receitas cadastradas" }),
      newBtn,
    ]),
    el("div", { class: "list-toolbar" }, [
      el("div", { class: "search" }, [el("span", { html: icon("search", 17) }), searchInput]),
      el("div", { class: "chips" }, chips),
    ]),
    listWrap,
  ]);
  view.append(card);

  function paint() {
    const t = search.trim().toLowerCase();
    const items = allRecipes.filter(
      (r) => (!filterKind || r.kind === filterKind) && (!t || r.name.toLowerCase().includes(t)),
    );
    listWrap.innerHTML = "";
    if (!items.length) {
      listWrap.append(
        el("div", { class: "empty" }, [
          el("div", { class: "big", text: allRecipes.length ? "Nada encontrado" : "Nenhuma receita ainda" }),
          el("div", {
            text: allRecipes.length
              ? "Ajuste a busca ou o filtro."
              : "Clique em “Nova receita” para começar. Cadastre os ingredientes antes.",
          }),
        ]),
      );
      return;
    }
    items.forEach((r) => listWrap.append(renderItem(r)));
  }

  function renderItem(r) {
    const badges = [el("span", { class: `badge ${r.kind === "massa" ? "gold" : r.kind === "recheio" ? "rose" : "nude"}`, text: kindLabel(r.kind) })];
    if (r.kind === "massa" && r.diameter) {
      badges.push(el("span", { class: "badge nude", text: `${num(r.diameter, 0)} cm` }));
    }

    return el("div", { class: "item" }, [
      el("div", { class: "item-main" }, [
        el("div", { class: "t" }, [r.name, ...badges]),
        el("div", {
          class: "s",
          text: `${r.items.length} ${r.items.length === 1 ? "ingrediente" : "ingredientes"} • peso final ${grams(r.effective_weight)} • ${brl(r.cost_per_gram)} / g`,
        }),
      ]),
      el("div", { class: "item-side" }, [el("b", { text: brl(r.total_cost) }), el("div", { class: "s", text: "custo total" })]),
      el("div", { class: "item-actions" }, [
        el("button", {
          class: "btn btn-ghost btn-sm",
          html: icon("edit", 16),
          title: "Editar",
          onClick: async () => {
            try {
              const full = await api.recipes.get(r.id);
              openRecipeForm(full);
            } catch (err) {
              toast(err.message, "error");
            }
          },
        }),
        el("button", {
          class: "btn btn-danger btn-sm",
          html: icon("trash", 16),
          title: "Excluir",
          onClick: () => removeRecipe(r),
        }),
      ]),
    ]);
  }

  async function removeRecipe(r) {
    const ok = await confirmDialog({
      title: "Excluir receita",
      message: `Tem certeza que deseja excluir "${r.name}"? Esta ação não pode ser desfeita.`,
      confirmText: "Excluir",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.recipes.remove(r.id);
      toast("Receita excluída.", "success");
      await load();
    } catch (err) {
      toast(err.message, "error");
    }
  }

  async function load() {
    allRecipes = await api.recipes.list();
    paint();
  }

  // ------------------------------ Formulario --------------------------------
  function openRecipeForm(recipe) {
    const isEdit = Boolean(recipe);
    const lines = [];
    let weightTouched = false;
    let currentTotal = 0;

    const nameInput = el("input", {
      type: "text",
      placeholder: "Ex.: Brigadeiro de chocolate amargo",
      autocomplete: "off",
      value: recipe?.name || "",
    });

    const kindSelect = el(
      "select",
      {},
      KINDS.map((k) => el("option", { value: k.value, text: k.label, selected: recipe?.kind === k.value })),
    );
    if (!recipe) kindSelect.value = "recheio";

    const diameterSelect = el(
      "select",
      {},
      [
        el("option", { value: "", text: "Selecione..." }),
        ...DIAMETERS.map((d) => el("option", { value: d, text: `${d} cm`, selected: recipe?.diameter === d })),
      ],
    );
    const diameterField = field("Diâmetro", diameterSelect, "Necessário para receitas de massa.");

    const linesWrap = el("div", {});
    const totalsCost = el("b", { text: "R$ 0,00" });
    const totalsWeight = el("b", { text: "0 g" });
    const costPerGram = el("b", { text: "—" });

    const finalWeightInput = el("input", {
      type: "text",
      inputmode: "decimal",
      placeholder: "Ex.: 595",
      value: recipe?.final_weight != null ? toInput(recipe.final_weight) : "",
    });
    finalWeightInput.addEventListener("input", () => {
      weightTouched = true;
      updateCostPerGram();
    });

    const addLineBtn = el("button", {
      class: "btn btn-soft btn-sm",
      html: `${icon("plus", 16)}<span>Adicionar ingrediente</span>`,
      onClick: () => addLine(),
    });

    const body = el("div", {}, [
      field("Nome da receita", nameInput),
      el("div", { class: "grid cols-2 keep-2" }, [field("Tipo", kindSelect), diameterField]),
      el("div", { class: "section-title", text: "Ingredientes" }),
      linesWrap,
      addLineBtn,
      el("div", { class: "inline-total", style: "margin-top:16px" }, [
        el("div", { class: "stat" }, [el("span", { text: "Custo total" }), totalsCost]),
        el("div", { class: "stat" }, [el("span", { text: "Peso calculado (estimado)" }), totalsWeight]),
      ]),
      el("div", { style: "margin-top:16px" }, [
        field("Peso final da receita (g)", finalWeightInput, "Estimativa — ajuste manualmente se a preparação perder peso no preparo."),
      ]),
      el("div", { class: "inline-total" }, [
        el("div", { class: "stat" }, [el("span", { text: "Custo por grama" }), costPerGram]),
      ]),
    ]);

    function syncDiameterVisibility() {
      diameterField.style.display = kindSelect.value === "massa" ? "" : "none";
    }
    kindSelect.addEventListener("change", syncDiameterVisibility);
    syncDiameterVisibility();

    const saveBtn = el("button", { class: "btn btn-primary", text: isEdit ? "Salvar alterações" : "Cadastrar receita" });
    const cancelBtn = el("button", { class: "btn btn-ghost", text: "Cancelar", onClick: () => handle.close() });

    saveBtn.addEventListener("click", async () => {
      const name = nameInput.value.trim();
      if (!name) return toast("Informe o nome da receita.", "error");

      const kind = kindSelect.value;
      const diameter = kind === "massa" ? parseFloat(diameterSelect.value) : null;
      if (kind === "massa" && !diameter) return toast("Selecione o diâmetro da massa.", "error");

      const valid = lines.filter((l) => l.ingredientId != null && parseNum(l.qtyInput.value) > 0);
      if (!valid.length) return toast("Adicione ao menos um ingrediente com quantidade.", "error");

      const ids = valid.map((l) => l.ingredientId);
      const dup = ids.find((id, i) => ids.indexOf(id) !== i);
      if (dup != null) return toast("Um mesmo ingrediente aparece mais de uma vez na receita.", "error");

      const fw = parseNum(finalWeightInput.value);
      const payload = {
        name,
        kind,
        diameter,
        final_weight: fw > 0 ? fw : null,
        items: valid.map((l) => ({ ingredient_id: l.ingredientId, quantity: parseNum(l.qtyInput.value) })),
      };

      saveBtn.disabled = true;
      try {
        if (isEdit) await api.recipes.update(recipe.id, payload);
        else await api.recipes.save(payload);
        toast(isEdit ? "Receita atualizada." : "Receita cadastrada.", "success");
        handle.close();
        await load();
      } catch (err) {
        toast(err.message, "error");
      } finally {
        saveBtn.disabled = false;
      }
    });

    const handle = openModal({
      title: isEdit ? "Editar receita" : "Nova receita",
      subtitle: "O custo é recalculado automaticamente conforme você monta a receita.",
      body,
      footer: [cancelBtn, saveBtn],
      wide: true,
    });

    function addLine(initial = {}) {
      const ingInput = el("input", {
        type: "text",
        placeholder: "Buscar ingrediente...",
        autocomplete: "off",
        value: initial.name || "",
      });
      const ingCell = el("div", {}, [ingInput]);
      const qtyInput = el("input", {
        type: "text",
        inputmode: "decimal",
        placeholder: "Qtd",
        value: initial.quantity != null ? toInput(initial.quantity) : "",
      });
      const removeBtn = el("button", { class: "line-remove", html: icon("close", 18), title: "Remover" });
      const costEl = el("div", { class: "line-cost", text: "Selecione um ingrediente." });
      const row = el("div", { class: "line-row" }, [ingCell, qtyInput, removeBtn, costEl]);

      const line = {
        row,
        ingInput,
        qtyInput,
        costEl,
        ingredientId: initial.ingredient_id ?? null,
        unit: initial.unit || null,
        unitPrice: initial.unit_price || 0,
      };

      if (line.ingredientId != null) qtyInput.placeholder = `Qtd em ${unitShort(line.unit)}`;

      createAutocomplete({
        input: ingInput,
        getItems: async () =>
          (await api.ingredients.list()).filter((i) => i.category === "ingrediente"),
        searchText: (i) => i.name,
        renderItem: (i) => ({ label: i.name, sub: `${unitLabelPrice(i)}` }),
        onSelect: (item) => {
          line.ingredientId = item.id;
          line.unit = item.unit;
          line.unitPrice = item.unit_price;
          ingInput.value = item.name;
          qtyInput.placeholder = `Qtd em ${unitShort(item.unit)}`;
          recalc();
        },
        onInput: () => {
          line.ingredientId = null;
          line.unit = null;
          line.unitPrice = 0;
          recalc();
        },
        emptyText: "Nenhum ingrediente encontrado. Cadastre na página Ingredientes.",
      });

      qtyInput.addEventListener("input", recalc);
      removeBtn.addEventListener("click", () => {
        const idx = lines.indexOf(line);
        if (idx >= 0) lines.splice(idx, 1);
        row.remove();
        recalc();
      });

      lines.push(line);
      linesWrap.appendChild(row);
      recalc();
    }

    function recalc() {
      let total = 0;
      let weight = 0;
      for (const line of lines) {
        const qty = parseNum(line.qtyInput.value);
        const validQty = !Number.isNaN(qty) ? qty : 0;
        if (line.ingredientId != null) {
          const cost = validQty > 0 ? validQty * line.unitPrice : 0;
          total += cost;
          weight += validQty > 0 ? validQty : 0;
          line.costEl.textContent =
            validQty > 0
              ? `Custo do item: ${brl(cost)} (${unitShort(line.unit)})`
              : `Informe a quantidade em ${unitShort(line.unit)}`;
        } else {
          line.costEl.textContent = "Selecione um ingrediente.";
        }
      }
      totalsCost.textContent = brl(total);
      totalsWeight.textContent = grams(weight);
      currentTotal = total;
      if (!weightTouched) {
        finalWeightInput.value = weight > 0 ? toInput(Math.round(weight * 1000) / 1000) : "";
      }
      updateCostPerGram();
    }

    function updateCostPerGram() {
      const fw = parseNum(finalWeightInput.value);
      costPerGram.textContent = fw > 0 ? `${brl(currentTotal / fw)} / g` : "—";
    }

    // Popula linhas iniciais
    if (recipe?.items?.length) {
      recipe.items.forEach((it) =>
        addLine({
          ingredient_id: it.ingredient_id,
          name: it.ingredient_name,
          unit: it.unit,
          unit_price: it.unit_price,
          quantity: it.quantity,
        }),
      );
    } else {
      addLine();
    }
  }

  function unitLabelPrice(i) {
    return `${brl(i.unit_price)} por ${unitShort(i.unit)}`;
  }

  await load();
}
