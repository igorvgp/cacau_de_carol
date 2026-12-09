"""Schemas (contratos) da API."""

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

Unit = Literal["g", "ml", "un"]
RecipeKind = Literal["massa", "recheio", "cobertura", "outro"]
IngredientCategory = Literal["ingrediente", "embalagem", "decoracao", "outros"]


# ----------------------------- Ingredientes -----------------------------
class IngredientIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    category: IngredientCategory = "ingrediente"
    unit: Unit
    package_quantity: float = Field(gt=0)
    package_price: float = Field(ge=0)


class IngredientOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    category: str
    unit: str
    package_quantity: float
    package_price: float
    unit_price: float
    updated_at: datetime


# ------------------------------- Receitas -------------------------------
class RecipeItemIn(BaseModel):
    ingredient_id: int
    quantity: float = Field(gt=0)


class RecipeIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    kind: RecipeKind
    diameter: Optional[float] = Field(default=None, gt=0)
    final_weight: Optional[float] = Field(default=None, gt=0)
    items: list[RecipeItemIn] = Field(default_factory=list)


# -------------------------------- Bolos ---------------------------------
class CakeLayerIn(BaseModel):
    recipe_id: int
    quantity: float = Field(gt=0)


class CakeExtraIn(BaseModel):
    ingredient_id: int
    quantity: float = Field(gt=0)


class CakeIn(BaseModel):
    name: Optional[str] = Field(default=None, max_length=200)
    diameter: float = Field(gt=0)
    massa_recipe_id: int
    cobertura_recipe_id: Optional[int] = None
    cobertura_quantity: Optional[float] = Field(default=None, gt=0)
    embalagem: list[CakeExtraIn] = Field(default_factory=list)
    decoracao: list[CakeExtraIn] = Field(default_factory=list)
    layers: list[CakeLayerIn] = Field(default_factory=list)
    sale_price: Optional[float] = Field(default=None, ge=0)
    profit_percent: Optional[float] = None
