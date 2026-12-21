from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.auth import CurrentUser, get_current_user
from app.schemas.project import ProjectIn, ProjectOut
from app.services.projects import ProjectRepository, get_project_repo

router = APIRouter(prefix="/projects", tags=["projects"])


@router.get("", response_model=list[ProjectOut])
def list_projects(
    _: CurrentUser = Depends(get_current_user),
    repo: ProjectRepository = Depends(get_project_repo),
):
    return repo.list()


@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectIn,
    user: CurrentUser = Depends(get_current_user),
    repo: ProjectRepository = Depends(get_project_repo),
):
    return repo.create(user.id, payload.name)


@router.patch("/{project_id}", response_model=ProjectOut)
def rename_project(
    project_id: UUID,
    payload: ProjectIn,
    _: CurrentUser = Depends(get_current_user),
    repo: ProjectRepository = Depends(get_project_repo),
):
    project = repo.rename(project_id, payload.name)
    if project is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Projet introuvable")
    return project


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: UUID,
    _: CurrentUser = Depends(get_current_user),
    repo: ProjectRepository = Depends(get_project_repo),
):
    if not repo.delete(project_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Projet introuvable")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
