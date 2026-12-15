from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.auth import CurrentUser, get_current_user
from app.schemas.client import ClientCreate, ClientOut, ClientUpdate
from app.services.clients import ClientHasInvoicesError, ClientRepository, get_client_repo

router = APIRouter(prefix="/clients", tags=["clients"])


@router.get("", response_model=list[ClientOut])
def list_clients(repo: ClientRepository = Depends(get_client_repo)):
    return repo.list()


@router.post("", response_model=ClientOut, status_code=status.HTTP_201_CREATED)
def create_client(
    payload: ClientCreate,
    user: CurrentUser = Depends(get_current_user),
    repo: ClientRepository = Depends(get_client_repo),
):
    return repo.create(user.id, payload.model_dump(mode="json"))


@router.get("/{client_id}", response_model=ClientOut)
def get_client(client_id: UUID, repo: ClientRepository = Depends(get_client_repo)):
    client = repo.get(client_id)
    if client is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Client introuvable")
    return client


@router.patch("/{client_id}", response_model=ClientOut)
def update_client(
    client_id: UUID,
    payload: ClientUpdate,
    repo: ClientRepository = Depends(get_client_repo),
):
    data = payload.model_dump(mode="json", exclude_unset=True)
    if not data:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Aucun champ à modifier")
    client = repo.update(client_id, data)
    if client is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Client introuvable")
    return client


@router.delete("/{client_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_client(client_id: UUID, repo: ClientRepository = Depends(get_client_repo)):
    try:
        deleted = repo.delete(client_id)
    except ClientHasInvoicesError:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Ce client a des factures, il ne peut pas être supprimé"
        ) from None
    if not deleted:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Client introuvable")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
