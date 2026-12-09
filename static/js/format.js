// Formatacao de numeros no padrao brasileiro.

export function brl(value) {
  const n = Number(value || 0);
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function num(value, decimals = 2) {
  const n = Number(value || 0);
  return n.toLocaleString("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function grams(value) {
  return `${num(value, 0)} g`;
}

// Aceita "7,50", "7.50", "1.234,56" etc.
export function parseNum(input) {
  if (input === null || input === undefined || input === "") return NaN;
  if (typeof input === "number") return input;
  let s = String(input).trim().replace(/\s/g, "").replace(/[R$]/gi, "");
  if (s.includes(",")) {
    s = s.replace(/\./g, "").replace(",", ".");
  }
  return parseFloat(s);
}

export function unitLabel(unit) {
  if (unit === "g") return "Gramas";
  if (unit === "ml") return "Mililitros";
  if (unit === "un") return "Unidades";
  return unit || "";
}

export function unitShort(unit) {
  if (unit === "un") return "un";
  return unit || "g";
}

export function kindLabel(kind) {
  if (kind === "massa") return "Massa";
  if (kind === "recheio") return "Recheio";
  if (kind === "cobertura") return "Cobertura";
  return "Outra preparacao";
}

export function categoryLabel(category) {
  if (category === "embalagem") return "Embalagem";
  if (category === "decoracao") return "Decoração";
  if (category === "outros") return "Outros";
  return "Ingrediente";
}

export function dateBR(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function dateTimeBR(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Numero -> texto de input com virgula decimal (sem separador de milhar).
export function toInput(value) {
  if (value === null || value === undefined || value === "") return "";
  return String(value).replace(".", ",");
}

