"""Endpoints de ingredientes e precos."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app import models, schemas
from app.calculations import compute_unit_price
from app.database import get_db
from app.services import ingredient_to_dict

router = APIRouter(prefix="/api/ingredients", tags=["ingredientes"])


def _find_by_name(db: Session, name: str):
    return (
        db.query(models.Ingredient)
        .filter(func.lower(models.Ingredient.name) == name.strip().lower())
        .first()
    )


@router.get("")
def list_ingredients(search: str | None = None, db: Session = Depends(get_db)):
    query = db.query(models.Ingredient)
    if search:
        query = query.filter(func.lower(models.Ingredient.name).contains(search.strip().lower()))
    ingredients = query.order_by(func.lower(models.Ingredient.name)).all()
    return [ingredient_to_dict(ing) for ing in ingredients]


@router.post("")
def create_or_update_ingredient(payload: schemas.IngredientIn, db: Session = Depends(get_db)):
    """Cria um ingrediente novo ou atualiza o preco de um existente (mesmo nome)."""
    name = payload.name.strip()
    unit_price = compute_unit_price(payload.package_price, payload.package_quantity)
    existing = _find_by_name(db, name)

    if existing:
        existing.category = payload.category
        existing.unit = payload.unit
        existing.package_quantity = payload.package_quantity
        existing.package_price = payload.package_price
        existing.unit_price = unit_price
        db.commit()
        db.refresh(existing)
        return {"created": False, **ingredient_to_dict(existing)}

    ingredient = models.Ingredient(
        name=name,
        category=payload.category,
        unit=payload.unit,
        package_quantity=payload.package_quantity,
        package_price=payload.package_price,
        unit_price=unit_price,
    )
    db.add(ingredient)
    db.commit()
    db.refresh(ingredient)
    return {"created": True, **ingredient_to_dict(ingredient)}


@router.put("/{ingredient_id}")
def update_ingredient(
    ingredient_id: int, payload: schemas.IngredientIn, db: Session = Depends(get_db)
):
    ingredient = db.get(models.Ingredient, ingredient_id)
    if not ingredient:
        raise HTTPException(status_code=404, detail="Ingrediente nao encontrado.")

    name = payload.name.strip()
    duplicate = _find_by_name(db, name)
    if duplicate and duplicate.id != ingredient_id:
        raise HTTPException(status_code=409, detail="Ja existe um ingrediente com esse nome.")

    ingredient.name = name
    ingredient.category = payload.category
    ingredient.unit = payload.unit
    ingredient.package_quantity = payload.package_quantity
    ingredient.package_price = payload.package_price
    ingredient.unit_price = compute_unit_price(payload.package_price, payload.package_quantity)
    db.commit()
    db.refresh(ingredient)
    return ingredient_to_dict(ingredient)


@router.delete("/{ingredient_id}")
def delete_ingredient(ingredient_id: int, db: Session = Depends(get_db)):
    ingredient = db.get(models.Ingredient, ingredient_id)
    if not ingredient:
        raise HTTPException(status_code=404, detail="Ingrediente nao encontrado.")

    used = (
        db.query(models.RecipeItem)
        .filter(models.RecipeItem.ingredient_id == ingredient_id)
        .count()
    )
    used_extras = (
        db.query(models.CakeExtra)
        .filter(models.CakeExtra.ingredient_id == ingredient_id)
        .count()
    )
    if used or used_extras:
        raise HTTPException(
            status_code=409,
            detail="Este ingrediente esta sendo usado em receitas ou bolos e nao pode ser excluido.",
        )

    db.delete(ingredient)
    db.commit()
    return {"ok": True}
