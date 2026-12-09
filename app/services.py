"""Serializacao e regras de negocio compartilhadas entre os routers."""

from __future__ import annotations

from app import models
from app.calculations import compute_unit_price, to_grams


def ingredient_to_dict(ing: models.Ingredient) -> dict:
    return {
        "id": ing.id,
        "name": ing.name,
        "category": ing.category,
        "unit": ing.unit,
        "package_quantity": ing.package_quantity,
        "package_price": ing.package_price,
        "unit_price": ing.unit_price,
        "updated_at": ing.updated_at.isoformat() if ing.updated_at else None,
    }


def recipe_cost_info(recipe: models.Recipe) -> dict:
    """Custo total, peso calculado e custo por grama de uma receita."""
    total_cost = 0.0
    computed_weight = 0.0
    for item in recipe.items:
        unit_price = item.ingredient.unit_price if item.ingredient else 0.0
        total_cost += item.quantity * unit_price
        if item.ingredient:
            computed_weight += to_grams(item.quantity, item.ingredient.unit)

    final_weight = recipe.final_weight if recipe.final_weight else computed_weight
    cost_per_gram = (total_cost / final_weight) if final_weight else 0.0

    return {
        "total_cost": total_cost,
        "computed_weight": computed_weight,
        "final_weight": final_weight,
        "cost_per_gram": cost_per_gram,
    }


def recipe_to_dict(recipe: models.Recipe) -> dict:
    info = recipe_cost_info(recipe)
    items = []
    for item in recipe.items:
        unit_price = item.ingredient.unit_price if item.ingredient else 0.0
        items.append(
            {
                "id": item.id,
                "ingredient_id": item.ingredient_id,
                "ingredient_name": item.ingredient.name if item.ingredient else "",
                "unit": item.ingredient.unit if item.ingredient else "g",
                "quantity": item.quantity,
                "unit_price": unit_price,
                "cost": item.quantity * unit_price,
            }
        )

    return {
        "id": recipe.id,
        "name": recipe.name,
        "kind": recipe.kind,
        "diameter": recipe.diameter,
        "final_weight": recipe.final_weight,
        "computed_weight": info["computed_weight"],
        "effective_weight": info["final_weight"],
        "total_cost": info["total_cost"],
        "cost_per_gram": info["cost_per_gram"],
        "items": items,
    }


def _accumulate_recipe(acc: dict, recipe: models.Recipe, used_grams: float | None = None) -> None:
    """Soma os ingredientes de uma receita, escalando pela quantidade usada."""
    info = recipe_cost_info(recipe)
    scale = 1.0
    if used_grams is not None and info["final_weight"]:
        scale = used_grams / info["final_weight"]

    for item in recipe.items:
        ing = item.ingredient
        if not ing:
            continue
        entry = acc.get(ing.id)
        if entry is None:
            entry = {
                "ingredient_id": ing.id,
                "name": ing.name,
                "unit": ing.unit,
                "category": ing.category,
                "quantity": 0.0,
            }
            acc[ing.id] = entry
        entry["quantity"] += item.quantity * scale


def cake_shopping_list(cake: models.Cake) -> dict:
    """Lista de compras agregada por ingrediente (comida, embalagem, decoracao)."""
    acc: dict[int, dict] = {}

    if cake.massa:
        _accumulate_recipe(acc, cake.massa)

    for layer in cake.layers:
        if layer.recipe:
            _accumulate_recipe(acc, layer.recipe, layer.quantity)

    if cake.cobertura:
        info = recipe_cost_info(cake.cobertura)
        used = cake.cobertura_quantity or info["final_weight"]
        _accumulate_recipe(acc, cake.cobertura, used)

    for extra in cake.extras:
        ing = extra.ingredient
        if not ing:
            continue
        entry = acc.get(ing.id)
        if entry is None:
            entry = {
                "ingredient_id": ing.id,
                "name": ing.name,
                "unit": ing.unit,
                "category": ing.category,
                "quantity": 0.0,
            }
            acc[ing.id] = entry
        entry["quantity"] += extra.quantity

    groups: dict[str, list] = {"ingrediente": [], "embalagem": [], "decoracao": [], "outros": []}
    for entry in acc.values():
        key = entry["category"] if entry["category"] in groups else "outros"
        groups[key].append(entry)
    for items in groups.values():
        items.sort(key=lambda e: e["name"].lower())

    return {
        "id": cake.id,
        "name": cake.name,
        "diameter": cake.diameter,
        "created_at": cake.created_at.isoformat() if cake.created_at else None,
        **groups,
    }


def _pricing(total_cost: float, sale_price, profit_percent) -> dict:
    """Completa o campo que nao foi informado (venda ou lucro)."""
    sale = sale_price
    profit = profit_percent

    if sale is not None and profit is None:
        profit = ((sale - total_cost) / total_cost * 100) if total_cost else 0.0
    elif profit is not None and sale is None:
        sale = total_cost * (1 + profit / 100.0)

    return {"sale_price": sale, "profit_percent": profit}


def cake_to_dict(cake: models.Cake) -> dict:
    components = []

    massa_cost = 0.0
    massa_weight = 0.0
    if cake.massa:
        massa_info = recipe_cost_info(cake.massa)
        massa_cost = massa_info["total_cost"]
        massa_weight = massa_info["final_weight"]
        components.append(
            {
                "type": "massa",
                "recipe_id": cake.massa.id,
                "name": cake.massa.name,
                "quantity": massa_weight,
                "cost": massa_cost,
            }
        )

    layers = []
    layers_cost = 0.0
    layers_weight = 0.0
    for layer in cake.layers:
        info = recipe_cost_info(layer.recipe)
        cost = layer.quantity * info["cost_per_gram"]
        layers_cost += cost
        layers_weight += layer.quantity
        layers.append(
            {
                "id": layer.id,
                "recipe_id": layer.recipe_id,
                "name": layer.recipe.name if layer.recipe else "",
                "quantity": layer.quantity,
                "cost": cost,
                "cost_per_gram": info["cost_per_gram"],
            }
        )
        components.append(
            {
                "type": "recheio",
                "recipe_id": layer.recipe_id,
                "name": layer.recipe.name if layer.recipe else "",
                "quantity": layer.quantity,
                "cost": cost,
            }
        )

    cobertura_cost = 0.0
    cobertura_weight = 0.0
    if cake.cobertura:
        cob_info = recipe_cost_info(cake.cobertura)
        cobertura_weight = cake.cobertura_quantity or cob_info["final_weight"]
        cobertura_cost = cobertura_weight * cob_info["cost_per_gram"]
        components.append(
            {
                "type": "cobertura",
                "recipe_id": cake.cobertura.id,
                "name": cake.cobertura.name,
                "quantity": cobertura_weight,
                "cost": cobertura_cost,
            }
        )

    embalagem = []
    decoracao = []
    extras_cost = 0.0
    for extra in cake.extras:
        ingredient = extra.ingredient
        unit_price = ingredient.unit_price if ingredient else 0.0
        cost = extra.quantity * unit_price
        extras_cost += cost
        item = {
            "ingredient_id": extra.ingredient_id,
            "name": ingredient.name if ingredient else "",
            "unit": ingredient.unit if ingredient else "un",
            "quantity": extra.quantity,
            "cost": cost,
        }
        if extra.category == "decoracao":
            decoracao.append(item)
        else:
            embalagem.append(item)
        components.append(
            {
                "type": extra.category,
                "ingredient_id": extra.ingredient_id,
                "name": item["name"],
                "quantity": extra.quantity,
                "unit": item["unit"],
                "cost": cost,
            }
        )

    total_cost = massa_cost + layers_cost + cobertura_cost + extras_cost
    total_weight = massa_weight + layers_weight + cobertura_weight
    pricing = _pricing(total_cost, cake.sale_price, cake.profit_percent)

    return {
        "id": cake.id,
        "name": cake.name,
        "diameter": cake.diameter,
        "created_at": cake.created_at.isoformat() if cake.created_at else None,
        "massa": {
            "recipe_id": cake.massa.id,
            "name": cake.massa.name,
            "weight": massa_weight,
            "cost": massa_cost,
        }
        if cake.massa
        else None,
        "cobertura": {
            "recipe_id": cake.cobertura.id,
            "name": cake.cobertura.name,
            "weight": cobertura_weight,
            "cost": cobertura_cost,
        }
        if cake.cobertura
        else None,
        "embalagem": embalagem,
        "decoracao": decoracao,
        "layers": layers,
        "components": components,
        "total_cost": total_cost,
        "total_weight": total_weight,
        "sale_price": pricing["sale_price"],
        "profit_percent": pricing["profit_percent"],
    }
