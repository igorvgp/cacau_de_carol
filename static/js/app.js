import { el, icon } from "./ui.js";
import { renderIngredients } from "./pages/ingredients.js";
import { renderRecipes } from "./pages/recipes.js";
import { renderCakes } from "./pages/cakes.js";

const ROUTES = [
  { path: "ingredientes", label: "Ingredientes", full: "Ingredientes e Preços", icon: "jar", render: renderIngredients },
  { path: "receitas", label: "Receitas", full: "Receitas", icon: "book", render: renderRecipes },
  { path: "bolos", label: "Bolos", full: "Montagem de Bolos", icon: "cake", render: renderCakes },
];

const app = document.getElementById("app");
let view;

function buildShell() {
  const brandMark = el("div", { class: "brand-mark", html: icon("cocoa", 26) });
  const brandText = el("div", { class: "brand-text" }, [
    el("b", { html: 'Cacau <span class="brand-de">de</span> Carol' }),
    el("span", { class: "brand-tag", text: "Confeitaria Autoral" }),
  ]);

  const navLinks = ROUTES.map((r) =>
    el(
      "button",
      {
        class: "nav-link",
        dataset: { path: r.path },
        onClick: () => navigate(r.path),
      },
      [el("span", { class: "nav-ico", html: icon(r.icon, 20) }), r.label]
    )
  );

  const sidebar = el("aside", { class: "sidebar" }, [
    el("div", { class: "brand" }, [brandMark, brandText]),
    el("div", { class: "brand-sub", text: "Custos, receitas e precificação dos seus bolos em um só lugar." }),
    el("nav", { class: "nav" }, navLinks),
    el("div", { class: "sidebar-foot", text: "Cacau de Carol • Confeitaria Autoral" }),
  ]);

  const topbar = el("header", { class: "topbar" }, [
    el("div", { class: "brand-mark", html: icon("cocoa", 22) }),
    el("b", { html: 'Cacau <span class="brand-de">de</span> Carol' }),
  ]);

  view = el("main", { class: "view", id: "view" });
  const content = el("section", { class: "content" }, [view]);

  const bottomNav = el(
    "nav",
    { class: "bottom-nav" },
    ROUTES.map((r) =>
      el(
        "button",
        {
          dataset: { path: r.path },
          onClick: () => navigate(r.path),
        },
        [el("span", { html: icon(r.icon, 22) }), r.label]
      )
    )
  );

  app.innerHTML = "";
  app.append(topbar, el("div", { class: "app-shell" }, [sidebar, content]), bottomNav);
}

function setActive(path) {
  document.querySelectorAll("[data-path]").forEach((node) => {
    node.classList.toggle("active", node.dataset.path === path);
  });
}

function currentPath() {
  const hash = location.hash.replace(/^#\/?/, "");
  return ROUTES.some((r) => r.path === hash) ? hash : ROUTES[0].path;
}

function navigate(path) {
  const target = `#/${path}`;
  if (location.hash === target) render();
  else location.hash = target;
}

async function render() {
  const path = currentPath();
  const route = ROUTES.find((r) => r.path === path);
  setActive(path);
  document.title = `Cacau de Carol — ${route.full}`;
  view.scrollTop = 0;
  window.scrollTo({ top: 0 });
  view.innerHTML = '<div class="spinner"></div>';
  try {
    await route.render(view);
  } catch (err) {
    view.innerHTML = "";
    view.append(
      el("div", { class: "card" }, [
        el("div", { class: "empty" }, [
          el("div", { class: "big", text: "Algo deu errado" }),
          el("div", { text: err.message || "Tente novamente em instantes." }),
        ]),
      ])
    );
  }
}

window.addEventListener("hashchange", render);

buildShell();
render();
