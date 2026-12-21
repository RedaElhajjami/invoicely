from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.auth import CurrentUser, get_current_user
from app.config import settings
from app.routers import (
    activity,
    clients,
    dashboard,
    deploys,
    github,
    invoices,
    jobs,
    monitors,
    profile,
    projects,
    public,
    tasks,
    webhooks,
)

app = FastAPI(title="Invoicely API", version="0.1.0")

# Autorise le front (Next.js) à appeler l'API depuis le navigateur
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(clients.router)
app.include_router(invoices.router)
app.include_router(public.router)
app.include_router(webhooks.router)
app.include_router(jobs.router)
app.include_router(dashboard.router)
app.include_router(profile.router)
app.include_router(github.router)
app.include_router(monitors.router)
app.include_router(tasks.router)
app.include_router(projects.router)
app.include_router(activity.router)
app.include_router(deploys.router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/me")
def me(user: CurrentUser = Depends(get_current_user)) -> dict[str, str | None]:
    return {"id": str(user.id), "email": user.email}
