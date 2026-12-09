import { api } from "../api.js";
import { brl, num, parseNum, unitLabel, unitShort, dateBR, categoryLabel } from "../format.js";
import { el, icon, toast, confirmDialog, createAutocomplete } from "../ui.js";

const UNITS = [
  { value: "g", label: "Gramas" },
  { value: "ml", label: "Mililitros" },
  { value: "un", label: "Unidades" },
];

const CATEGORIES = [
  { value: "ingrediente", label: "Ingrediente" },
  { value: "embalagem", label: "Embalagem" },
  { value: "decoracao", label: "Decoração" },
  { value: "outros", label: "Outros" },
];

// Converte um numero para texto de input usando virgula decimal, sem separador de milhar.
function toInput(value) {
  if (value === null || value === undefined || value === "") return "";
  return String(value).replace(".", ",");
}

export async function renderIngredients(view) {
  view.innerHTML = "";

  view.append(
    el("div", { class: "view-head" }, [
      el("h1", { text: "Ingredientes e Preços" }),
      el(
        "p",
        {
          text:
            "Cadastre os ingredientes e mantenha o preço unitário sempre atualizado. Não há controle de estoque — apenas o preço de referência usado nos cálculos das receitas.",
        },
      ),
    ]),
  );

  let selectedId = null;
  let allItems = [];

  // ------------------------------- Formulario -------------------------------
  const nameInput = el("input", {
    type: "text",
    placeholder: "Ex.: Leite condensado",
    autocomplete: "off",
  });
  const unitSelect = el(
    "select",
    {},
    UNITS.map((u) => el("option", { value: u.value, text: u.label })),
  );
  const categorySelect = el(
    "select",
    {},
    CATEGORIES.map((c) => el("option", { value: c.value, text: c.label })),
  );
  const qtyInput = el("input", { type: "text", inputmode: "decimal", placeholder: "Ex.: 395" });
  const priceInput = el("input", { type: "text", inputmode: "decimal", placeholder: "Ex.: 7,50" });

  const previewValue = el("b", { text: "R$ 0,00" });
  const previewUnit = el("span", { text: "por unidade" });
  const preview = el("div", { class: "inline-total" }, [
    el("div", { class: "stat" }, [el("span", { text: "Preço unitário calculado" }), previewValue]),
    el("div", { class: "stat" }, [el("span", { text: "Referência" }), previewUnit]),
  ]);

  const submitBtn = el("button", { class: "btn btn-primary", text: "Salvar ingrediente", onClick: submit });
  const cancelBtn = el("button", {
    class: "btn btn-ghost",
    text: "Limpar",
    onClick: () => resetForm(),
    style: "display:none",
  });

  const formCard = el("div", { class: "card" }, [
    el("div", { class: "card-head" }, [
      el("h2", { text: "Cadastrar / atualizar ingrediente" }),
      el("span", { class: "hint", text: "Se o produto já existir, o preço será atualizado." }),
    ]),
    el("div", { class: "grid cols-2 keep-2" }, [
      field("Produto", nameInput, "Digite para buscar um ingrediente existente."),
      field("Categoria", categorySelect, "Define em qual lista suspensa o item aparece."),
      field("Unidade de medida", unitSelect),
      field("Quantidade da embalagem", qtyInput),
      field("Valor pago na embalagem (R$)", priceInput),
    ]),
    preview,
    el("div", { class: "row-actions", style: "margin-top:18px" }, [submitBtn, cancelBtn]),
  ]);

  view.append(formCard);

  // ------------------------------- Listagem ---------------------------------
  const searchInput = el("input", {
    type: "text",
    placeholder: "Buscar ingrediente...",
    autocomplete: "off",
    onInput: () => paintList(searchInput.value),
  });
  const listWrap = el("div", { class: "item-list" });

  const listCard = el("div", { class: "card" }, [
    el("div", { class: "card-head" }, [
      el("h2", { text: "Ingredientes cadastrados" }),
      el("span", { class: "hint count", text: "" }),
    ]),
    el("div", { class: "list-toolbar" }, [
      el("div", { class: "search" }, [el("span", { html: icon("search", 17) }), searchInput]),
    ]),
    listWrap,
  ]);
  view.append(listCard);

  const countLabel = listCard.querySelector(".count");

  // ------------------------------ Autocomplete ------------------------------
  const ac = createAutocomplete({
    input: nameInput,
    getItems: () => api.ingredients.list(),
    searchText: (i) => i.name,
    renderItem: (i) => ({
      label: i.name,
      sub: `${unitLabel(i.unit)} • ${brl(i.unit_price)} por ${unitShort(i.unit)}`,
    }),
    onSelect: (item) => {
      selectedId = item.id;
      categorySelect.value = item.category || "ingrediente";
      unitSelect.value = item.unit;
      qtyInput.value = toInput(item.package_quantity);
      priceInput.value = toInput(item.package_price);
      submitBtn.textContent = "Atualizar ingrediente";
      cancelBtn.style.display = "";
      updatePreview();
    },
    onInput: () => {
      if (selectedId !== null) {
        selectedId = null;
        submitBtn.textContent = "Salvar ingrediente";
        cancelBtn.style.display = "none";
      }
    },
    emptyText: "Nenhum ingrediente encontrado",
  });

  // ------------------------------- Funcoes ----------------------------------
  function field(label, control, help) {
    return el("div", { class: "field" }, [
      el("label", { text: label }),
      control,
      help ? el("span", { class: "help", text: help }) : null,
    ]);
  }

  function badgeClass(category) {
    if (category === "embalagem") return "gold";
    if (category === "decoracao") return "rose";
    return "nude";
  }

  function updatePreview() {
    const qty = parseNum(qtyInput.value);
    const price = parseNum(priceInput.value);
    if (qty > 0 && !Number.isNaN(price)) {
      previewValue.textContent = brl(price / qty);
      previewUnit.textContent = `por ${unitShort(unitSelect.value)}`;
    } else {
      previewValue.textContent = "R$ 0,00";
      previewUnit.textContent = `por ${unitShort(unitSelect.value)}`;
    }
  }

  qtyInput.addEventListener("input", updatePreview);
  priceInput.addEventListener("input", updatePreview);
  unitSelect.addEventListener("change", updatePreview);

  function resetForm() {
    selectedId = null;
    nameInput.value = "";
    categorySelect.value = "ingrediente";
    unitSelect.value = "g";
    qtyInput.value = "";
    priceInput.value = "";
    submitBtn.textContent = "Salvar ingrediente";
    cancelBtn.style.display = "none";
    updatePreview();
  }

  async function submit() {
    const name = nameInput.value.trim();
    const qty = parseNum(qtyInput.value);
    const price = parseNum(priceInput.value);

    if (!name) return toast("Informe o nome do produto.", "error");
    if (!(qty > 0)) return toast("Informe uma quantidade maior que zero.", "error");
    if (Number.isNaN(price) || price < 0) return toast("Informe um valor válido.", "error");

    const payload = { name, category: categorySelect.value, unit: unitSelect.value, package_quantity: qty, package_price: price };
    try {
      if (selectedId !== null) {
        await api.ingredients.update(selectedId, payload);
        toast("Ingrediente atualizado.", "success");
      } else {
        const res = await api.ingredients.save(payload);
        toast(res.created ? "Ingrediente cadastrado." : "Preço do ingrediente atualizado.", "success");
      }
      resetForm();
      ac.invalidate();
      await loadList();
    } catch (err) {
      toast(err.message, "error");
    }
  }

  function paintList(term = "") {
    const t = term.trim().toLowerCase();
    const items = t ? allItems.filter((i) => i.name.toLowerCase().includes(t)) : allItems;
    countLabel.textContent = `${allItems.length} ${allItems.length === 1 ? "item" : "itens"}`;
    listWrap.innerHTML = "";

    if (!items.length) {
      listWrap.append(
        el("div", { class: "empty" }, [
          el("div", { class: "big", text: allItems.length ? "Nada encontrado" : "Nenhum ingrediente ainda" }),
          el(
            "div",
            {
              text: allItems.length
                ? "Tente outro termo de busca."
                : "Cadastre o primeiro ingrediente usando o formulário acima.",
            },
          ),
        ]),
      );
      return;
    }

    items.forEach((ing) => listWrap.append(renderItem(ing)));
  }

  function renderItem(ing) {
    const editBtn = el("button", {
      class: "btn btn-ghost btn-sm",
      html: icon("edit", 16),
      title: "Editar",
      onClick: () => startEdit(ing),
    });
    const delBtn = el("button", {
      class: "btn btn-danger btn-sm",
      html: icon("trash", 16),
      title: "Excluir",
      onClick: () => remove(ing),
    });

    return el("div", { class: "item" }, [
      el("div", { class: "item-main" }, [
        el("div", { class: "t" }, [
          ing.name,
          el("span", { class: `badge ${badgeClass(ing.category)}`, text: categoryLabel(ing.category) }),
        ]),
        el("div", {
          class: "s",
          text: `${unitLabel(ing.unit)} • última atualização em ${dateBR(ing.updated_at)}`,
        }),
      ]),
      el("div", { class: "item-side" }, [
        el("b", { text: brl(ing.unit_price) }),
        el("div", { class: "s", text: `por ${unitShort(ing.unit)}` }),
      ]),
      el("div", { class: "item-actions" }, [editBtn, delBtn]),
    ]);
  }

  function startEdit(ing) {
    selectedId = ing.id;
    nameInput.value = ing.name;
    categorySelect.value = ing.category || "ingrediente";
    unitSelect.value = ing.unit;
    qtyInput.value = toInput(ing.package_quantity);
    priceInput.value = toInput(ing.package_price);
    submitBtn.textContent = "Atualizar ingrediente";
    cancelBtn.style.display = "";
    updatePreview();
    window.scrollTo({ top: 0, behavior: "smooth" });
    nameInput.focus();
  }

  async function remove(ing) {
    const ok = await confirmDialog({
      title: "Excluir ingrediente",
      message: `Tem certeza que deseja excluir "${ing.name}"? Esta ação não pode ser desfeita.`,
      confirmText: "Excluir",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.ingredients.remove(ing.id);
      toast("Ingrediente excluído.", "success");
      ac.invalidate();
      await loadList();
    } catch (err) {
      toast(err.message, "error");
    }
  }

  async function loadList() {
    allItems = await api.ingredients.list();
    paintList(searchInput.value);
  }

  updatePreview();
  await loadList();
}
