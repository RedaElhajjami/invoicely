from fastapi import APIRouter, Depends, Header, HTTPException, Request, status

from app.services.payments import (
    InvalidWebhookError,
    PaymentRepository,
    StripeGateway,
    get_payment_repo,
    get_stripe,
    handle_stripe_event,
)

router = APIRouter(prefix="/webhooks", tags=["webhooks"])


@router.post("/stripe")
async def stripe_webhook(
    request: Request,
    stripe_signature: str | None = Header(default=None),
    gateway: StripeGateway = Depends(get_stripe),
    repo: PaymentRepository = Depends(get_payment_repo),
) -> dict[str, str]:
    payload = await request.body()  # le corps BRUT est nécessaire pour vérifier la signature
    try:
        event = gateway.parse_event(payload, stripe_signature)
    except InvalidWebhookError:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Signature invalide") from None
    result = handle_stripe_event(event, repo)
    print(f"[stripe] {event.get('type')} -> {result}", flush=True)
    return {"result": result}
