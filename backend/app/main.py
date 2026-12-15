from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi import Depends
from app.auth import CurrentUser, get_current_user

from app.config import settings

app = FastAPI(title="Invoicely API", version="0.1.0")

# Autorise le front (Next.js) à appeler l'API depuis le navigateur
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
@app.get("/me")
def me(user: CurrentUser = Depends(get_current_user)) -> dict[str, str | None]:
    return {"id": str(user.id), "email": user.email}