"""Modelos de dados do Cacau de Carol."""

from datetime import datetime
from typing import Optional

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Ingredient(Base):
    """Ingrediente com seu preco de referencia (sem controle de estoque)."""

    __tablename__ = "ingredients"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    category: Mapped[str] = mapped_column(
        String(20), default="ingrediente"
    )  # ingrediente, embalagem, decoracao, outros
    unit: Mapped[str] = mapped_column(String(10))  # g, ml, un
    package_quantity: Mapped[float] = mapped_column(Float)
    package_price: Mapped[float] = mapped_column(Float)
    unit_price: Mapped[float] = mapped_column(Float)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )


class Recipe(Base):
    """Receita (massa, recheio ou outra preparacao)."""

    __tablename__ = "recipes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(200), index=True)
    kind: Mapped[str] = mapped_column(String(20))  # massa, recheio, outro
    diameter: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    final_weight: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    items: Mapped[list["RecipeItem"]] = relationship(
        back_populates="recipe",
        cascade="all, delete-orphan",
        order_by="RecipeItem.id",
    )


class RecipeItem(Base):
    __tablename__ = "recipe_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    recipe_id: Mapped[int] = mapped_column(ForeignKey("recipes.id", ondelete="CASCADE"))
    ingredient_id: Mapped[int] = mapped_column(ForeignKey("ingredients.id"))
    quantity: Mapped[float] = mapped_column(Float)

    recipe: Mapped["Recipe"] = relationship(back_populates="items")
    ingredient: Mapped["Ingredient"] = relationship()


class Cake(Base):
    """Bolo montado (pedido)."""

    __tablename__ = "cakes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    diameter: Mapped[float] = mapped_column(Float)
    massa_recipe_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("recipes.id"), nullable=True
    )
    cobertura_recipe_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("recipes.id"), nullable=True
    )
    cobertura_quantity: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    sale_price: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    profit_percent: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    massa: Mapped[Optional["Recipe"]] = relationship(foreign_keys=[massa_recipe_id])
    cobertura: Mapped[Optional["Recipe"]] = relationship(
        foreign_keys=[cobertura_recipe_id]
    )
    layers: Mapped[list["CakeLayer"]] = relationship(
        back_populates="cake",
        cascade="all, delete-orphan",
        order_by="CakeLayer.id",
    )
    extras: Mapped[list["CakeExtra"]] = relationship(
        back_populates="cake",
        cascade="all, delete-orphan",
        order_by="CakeExtra.id",
    )


class CakeExtra(Base):
    """Item de embalagem ou decoracao usado em um bolo montado."""

    __tablename__ = "cake_extras"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    cake_id: Mapped[int] = mapped_column(ForeignKey("cakes.id", ondelete="CASCADE"))
    ingredient_id: Mapped[int] = mapped_column(ForeignKey("ingredients.id"))
    category: Mapped[str] = mapped_column(String(20))  # embalagem, decoracao
    quantity: Mapped[float] = mapped_column(Float)

    cake: Mapped["Cake"] = relationship(back_populates="extras")
    ingredient: Mapped["Ingredient"] = relationship()


class CakeLayer(Base):
    __tablename__ = "cake_layers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    cake_id: Mapped[int] = mapped_column(ForeignKey("cakes.id", ondelete="CASCADE"))
    recipe_id: Mapped[int] = mapped_column(ForeignKey("recipes.id"))
    quantity: Mapped[float] = mapped_column(Float)

    cake: Mapped["Cake"] = relationship(back_populates="layers")
    recipe: Mapped["Recipe"] = relationship()
