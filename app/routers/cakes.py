"""Endpoints de montagem de bolos e sugestoes de recheio."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.services import cake_shopping_list, cake_to_dict

router = APIRouter(prefix="/api/cakes", tags=["bolos"])


def _build_extras(db: Session, items, category: str) -> list[models.CakeExtra]:
    result = []
    for item in items:
        ingredient = db.get(models.Ingredient, item.ingredient_id)
        if not ingredient:
            raise HTTPException(
                status_code=400, detail="Selecione um item de embalagem ou decoracao valido."
            )
        result.append(
            models.CakeExtra(
                ingredient_id=ingredient.id, category=category, quantity=item.quantity
            )
        )
    return result


@router.get("")
def list_cakes(db: Session = Depends(get_db)):
    cakes = db.query(models.Cake).order_by(models.Cake.created_at.desc()).all()
    return [cake_to_dict(cake) for cake in cakes]


@router.get("/suggestion")
def recheio_suggestion(
    diameter: float, recipe_id: int, db: Session = Depends(get_db)
):
    """Sugere a quantidade de recheio (media das montagens anteriores)."""
    rows = (
        db.query(models.CakeLayer.quantity)
        .join(models.Cake, models.CakeLayer.cake_id == models.Cake.id)
        .filter(
            models.Cake.diameter == diameter,
            models.CakeLayer.recipe_id == recipe_id,
        )
        .all()
    )
    quantities = [row[0] for row in rows]
    if not quantities:
        return {"quantity": None, "count": 0}
    return {"quantity": sum(quantities) / len(quantities), "count": len(quantities)}


@router.get("/{cake_id}")
def get_cake(cake_id: int, db: Session = Depends(get_db)):
    cake = db.get(models.Cake, cake_id)
    if not cake:
        raise HTTPException(status_code=404, detail="Bolo nao encontrado.")
    return cake_to_dict(cake)


@router.get("/{cake_id}/shopping-list")
def get_shopping_list(cake_id: int, db: Session = Depends(get_db)):
    cake = db.get(models.Cake, cake_id)
    if not cake:
        raise HTTPException(status_code=404, detail="Bolo nao encontrado.")
    return cake_shopping_list(cake)


@router.post("")
def create_cake(payload: schemas.CakeIn, db: Session = Depends(get_db)):
    massa = db.get(models.Recipe, payload.massa_recipe_id)
    if not massa:
        raise HTTPException(status_code=400, detail="Selecione uma massa valida.")

    if payload.sale_price is None and payload.profit_percent is None:
        raise HTTPException(
            status_code=400,
            detail="Informe o valor de venda ou o percentual de lucro.",
        )

    layers = []
    for layer in payload.layers:
        recipe = db.get(models.Recipe, layer.recipe_id)
        if not recipe:
            raise HTTPException(status_code=400, detail="Selecione um recheio valido.")
        layers.append(models.CakeLayer(recipe_id=recipe.id, quantity=layer.quantity))

    cobertura = None
    cobertura_quantity = None
    if payload.cobertura_recipe_id:
        cobertura = db.get(models.Recipe, payload.cobertura_recipe_id)
        if not cobertura:
            raise HTTPException(status_code=400, detail="Selecione uma cobertura valida.")
        if not payload.cobertura_quantity or payload.cobertura_quantity <= 0:
            raise HTTPException(
                status_code=400, detail="Informe a quantidade da cobertura."
            )
        cobertura_quantity = payload.cobertura_quantity

    extras = _build_extras(db, payload.embalagem, "embalagem") + _build_extras(
        db, payload.decoracao, "decoracao"
    )

    cake = models.Cake(
        name=(payload.name or "").strip() or None,
        diameter=payload.diameter,
        massa_recipe_id=massa.id,
        cobertura_recipe_id=cobertura.id if cobertura else None,
        cobertura_quantity=cobertura_quantity,
        sale_price=payload.sale_price,
        profit_percent=payload.profit_percent,
        layers=layers,
        extras=extras,
    )
    db.add(cake)
    db.commit()
    db.refresh(cake)
    return cake_to_dict(cake)


@router.delete("/{cake_id}")
def delete_cake(cake_id: int, db: Session = Depends(get_db)):
    cake = db.get(models.Cake, cake_id)
    if not cake:
        raise HTTPException(status_code=404, detail="Bolo nao encontrado.")
    db.delete(cake)
    db.commit()
    return {"ok": True}
