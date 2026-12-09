"""Aplicacao FastAPI do Cacau de Carol."""

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, text

from app.database import Base, engine
from app.routers import cakes, ingredients, recipes

Base.metadata.create_all(bind=engine)


def _migrate():
    """Adiciona colunas novas em bancos criados antes desta versao."""
    inspector = inspect(engine)
    tables = inspector.get_table_names()

    if "ingredients" in tables:
        existing = {col["name"] for col in inspector.get_columns("ingredients")}
        with engine.begin() as conn:
            if "category" not in existing:
                conn.execute(
                    text(
                        "ALTER TABLE ingredients ADD COLUMN category "
                        "VARCHAR(20) DEFAULT 'ingrediente'"
                    )
                )
            # Itens que claramente sao embalagem nos cadastros antigos.
            conn.execute(
                text(
                    "UPDATE ingredients SET category = 'embalagem' "
                    "WHERE lower(name) LIKE '%cake board%' OR lower(name) LIKE '%caixa%'"
                )
            )

    if "cakes" in tables:
        existing = {col["name"] for col in inspector.get_columns("cakes")}
        columns = {
            "cobertura_recipe_id": "INTEGER REFERENCES recipes(id)",
            "cobertura_quantity": "FLOAT",
        }
        with engine.begin() as conn:
            for name, ddl in columns.items():
                if name not in existing:
                    conn.execute(text(f"ALTER TABLE cakes ADD COLUMN {name} {ddl}"))


_migrate()

app = FastAPI(title="Cacau de Carol", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ingredients.router)
app.include_router(recipes.router)
app.include_router(cakes.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "app": "Cacau de Carol"}


STATIC_DIR = Path(__file__).resolve().parent.parent / "static"
app.mount("/", StaticFiles(directory=str(STATIC_DIR), html=True), name="static")
