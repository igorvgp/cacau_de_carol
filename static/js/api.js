// Cliente HTTP da API do Cacau de Carol.
const BASE = "/api";

async function request(path, { method = "GET", body } = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new Error("Nao foi possivel conectar ao servidor. Verifique se ele esta rodando.");
  }

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    let message = "Ocorreu um erro. Tente novamente.";
    if (data && data.detail) {
      message = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
    }
    throw new Error(message);
  }
  return data;
}

function qs(params = {}) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
  );
  const str = new URLSearchParams(clean).toString();
  return str ? `?${str}` : "";
}

export const api = {
  ingredients: {
    list: (search) => request("/ingredients" + qs({ search })),
    save: (payload) => request("/ingredients", { method: "POST", body: payload }),
    update: (id, payload) => request(`/ingredients/${id}`, { method: "PUT", body: payload }),
    remove: (id) => request(`/ingredients/${id}`, { method: "DELETE" }),
  },
  recipes: {
    list: (params) => request("/recipes" + qs(params)),
    get: (id) => request(`/recipes/${id}`),
    save: (payload) => request("/recipes", { method: "POST", body: payload }),
    update: (id, payload) => request(`/recipes/${id}`, { method: "PUT", body: payload }),
    remove: (id) => request(`/recipes/${id}`, { method: "DELETE" }),
  },
  cakes: {
    list: () => request("/cakes"),
    get: (id) => request(`/cakes/${id}`),
    shoppingList: (id) => request(`/cakes/${id}/shopping-list`),
    save: (payload) => request("/cakes", { method: "POST", body: payload }),
    remove: (id) => request(`/cakes/${id}`, { method: "DELETE" }),
    suggestion: (diameter, recipeId) =>
      request(`/cakes/suggestion${qs({ diameter, recipe_id: recipeId })}`),
  },
};
