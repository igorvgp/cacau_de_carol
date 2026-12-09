"""Configuracao de banco de dados.

Por padrao usa SQLite local (receitinhas.db). Em producao (Vercel) defina a
variavel de ambiente DATABASE_URL apontando para o Postgres do Supabase.

Recomenda-se a URL do pooler (Supavisor, porta 6543), ideal para serverless:

    DATABASE_URL=postgresql://postgres.<ref>:<senha>@aws-0-<regiao>.pooler.supabase.com:6543/postgres
"""

import os

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

# Carrega um arquivo .env local, se existir (util para testar o Supabase
# antes do deploy). No Vercel as variaveis vem das configuracoes do projeto.
try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    pass

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./receitinhas.db")

# O Supabase costuma entregar a URL no formato "postgres://".
# O SQLAlchemy exige o dialeto "postgresql://".
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

# O SQLAlchemy 2.1 passou a preferir o driver psycopg (v3) por padrao.
# O projeto usa psycopg2-binary, entao fixamos o driver na URL quando ele
# nao foi informado explicitamente.
if DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = "postgresql+psycopg2://" + DATABASE_URL[len("postgresql://") :]

is_sqlite = DATABASE_URL.startswith("sqlite")

connect_args = {}
if is_sqlite:
    connect_args = {"check_same_thread": False}

engine_kwargs = {"pool_pre_ping": True, "future": True}
if not is_sqlite:
    # O Postgres do Supabase exige conexao criptografada.
    if "sslmode=" not in DATABASE_URL:
        connect_args["sslmode"] = "require"
    # Ambiente serverless: recicla conexoes para nao acumular sessoes no pooler.
    engine_kwargs["pool_recycle"] = 300

engine = create_engine(DATABASE_URL, connect_args=connect_args, **engine_kwargs)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)

Base = declarative_base()


def get_db():
    """Dependencia do FastAPI que fornece uma sessao por requisicao."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
