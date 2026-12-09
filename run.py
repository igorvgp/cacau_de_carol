"""Sobe o servidor local do Cacau de Carol.

Uso:
    python run.py

Depois abra http://127.0.0.1:8000 no navegador.
"""

import uvicorn

if __name__ == "__main__":
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
