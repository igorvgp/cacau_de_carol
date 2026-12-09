"""Endpoints de receitas (massas, recheios e outras preparacoes)."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.services import recipe_to_dict

router = APIRouter(prefix="/api/recipes", tags=["receitas"])


def _build_items(db: Session, items_in):
    items = []
    seen_ids = set()
    for item in items_in:
        ingredient = db.get(models.Ingredient, item.ingredient_id)
        if not ingredient:
            raise HTTPException(
                status_code=400,
                detail="Ingrediente invalido. Cadastre o ingrediente antes de usar na receita.",
            )
        if ingredient.id in seen_ids:
            raise HTTPException(
                status_code=400,
                detail=f"O ingrediente '{ingredient.name}' aparece mais de uma vez na receita.",
            )
        seen_ids.add(ingredient.id)
        items.append(models.RecipeItem(ingredient_id=ingredient.id, quantity=item.quantity))
    return items


@router.get("")
def list_recipes(
    kind: str | None = None,
    search: str | None = None,
    diameter: float | None = None,
    db: Session = Depends(get_db),
):
    query = db.query(models.Recipe)
    if kind:
        query = query.filter(models.Recipe.kind == kind)
    if search:
        query = query.filter(func.lower(models.Recipe.name).contains(search.strip().lower()))
    if diameter is not None:
        query = query.filter(models.Recipe.diameter == diameter)
    recipes = query.order_by(func.lower(models.Recipe.name)).all()
    # Na listagem nao precisamos dos itens detalhados.
    result = []
    for recipe in recipes:
        data = recipe_to_dict(recipe)
        result.append(data)
    return result


@router.get("/{recipe_id}")
def get_recipe(recipe_id: int, db: Session = Depends(get_db)):
    recipe = db.get(models.Recipe, recipe_id)
    if not recipe:
        raise HTTPException(status_code=404, detail="Receita nao encontrada.")
    return recipe_to_dict(recipe)


@router.post("")
def create_recipe(payload: schemas.RecipeIn, db: Session = Depends(get_db)):
    if payload.kind == "massa" and not payload.diameter:
        raise HTTPException(status_code=400, detail="Informe o diametro da receita de massa.")
    if not payload.items:
        raise HTTPException(status_code=400, detail="Adicione pelo menos um ingrediente.")

    recipe = models.Recipe(
        name=payload.name.strip(),
        kind=payload.kind,
        diameter=payload.diameter,
        final_weight=payload.final_weight,
        items=_build_items(db, payload.items),
    )
    db.add(recipe)
    db.commit()
    db.refresh(recipe)
    return recipe_to_dict(recipe)


@router.put("/{recipe_id}")
def update_recipe(recipe_id: int, payload: schemas.RecipeIn, db: Session = Depends(get_db)):
    recipe = db.get(models.Recipe, recipe_id)
    if not recipe:
        raise HTTPException(status_code=404, detail="Receita nao encontrada.")
    if payload.kind == "massa" and not payload.diameter:
        raise HTTPException(status_code=400, detail="Informe o diametro da receita de massa.")
    if not payload.items:
        raise HTTPException(status_code=400, detail="Adicione pelo menos um ingrediente.")

    recipe.name = payload.name.strip()
    recipe.kind = payload.kind
    recipe.diameter = payload.diameter
    recipe.final_weight = payload.final_weight
    recipe.items = _build_items(db, payload.items)
    db.commit()
    db.refresh(recipe)
    return recipe_to_dict(recipe)


@router.delete("/{recipe_id}")
def delete_recipe(recipe_id: int, db: Session = Depends(get_db)):
    recipe = db.get(models.Recipe, recipe_id)
    if not recipe:
        raise HTTPException(status_code=404, detail="Receita nao encontrada.")

    used_layers = db.query(models.CakeLayer).filter(models.CakeLayer.recipe_id == recipe_id).count()
    used_massa = db.query(models.Cake).filter(models.Cake.massa_recipe_id == recipe_id).count()
    if used_layers or used_massa:
        raise HTTPException(
            status_code=409,
            detail="Esta receita ja foi usada em bolos montados e nao pode ser excluida.",
        )

    db.delete(recipe)
    db.commit()
    return {"ok": True}
