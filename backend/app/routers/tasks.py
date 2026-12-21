from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from app.auth import CurrentUser, get_current_user
from app.schemas.task import TaskCreate, TaskMove, TaskOut, TaskUpdate
from app.services.tasks import (
    TaskRepository,
    UnknownClientError,
    board_of,
    get_task_repo,
    move_task,
)

router = APIRouter(prefix="/tasks", tags=["tasks"])


def _found(task: dict | None) -> dict:
    if task is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Tâche introuvable")
    return task


@router.get("", response_model=list[TaskOut])
def list_tasks(
    client_id: UUID | None = Query(default=None),
    project_id: UUID | None = Query(default=None),
    repo: TaskRepository = Depends(get_task_repo),
):
    if client_id is not None and project_id is not None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "client_id ou project_id, pas les deux")
    if client_id is not None:
        return repo.list(("client_id", str(client_id)))
    if project_id is not None:
        return repo.list(("project_id", str(project_id)))
    return repo.list()


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    user: CurrentUser = Depends(get_current_user),
    repo: TaskRepository = Depends(get_task_repo),
):
    try:
        return repo.create(user.id, payload.model_dump(mode="json"))
    except UnknownClientError:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Client ou projet inconnu") from None


@router.patch("/{task_id}", response_model=TaskOut)
def update_task(
    task_id: UUID,
    payload: TaskUpdate,
    repo: TaskRepository = Depends(get_task_repo),
):
    data = payload.model_dump(mode="json", exclude_unset=True)
    if not data:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Aucun champ à modifier")
    return _found(repo.update(task_id, data))


@router.post("/{task_id}/move", response_model=list[TaskOut])
def move(
    task_id: UUID,
    payload: TaskMove,
    repo: TaskRepository = Depends(get_task_repo),
):
    """Change la tâche de colonne et/ou de place. Renvoie tout le tableau à jour."""
    task = _found(repo.get(task_id))
    move_task(repo, task, payload.status, payload.index)
    return repo.list(board_of(task))


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: UUID, repo: TaskRepository = Depends(get_task_repo)):
    if not repo.delete(task_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Tâche introuvable")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
