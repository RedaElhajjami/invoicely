from fastapi import APIRouter, Depends

from app.schemas.invoice import DashboardStats
from app.services.dashboard import compute_stats
from app.services.invoices import InvoiceRepository, get_invoice_repo

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/stats", response_model=DashboardStats)
def stats(repo: InvoiceRepository = Depends(get_invoice_repo)):
    return compute_stats(repo.list())
