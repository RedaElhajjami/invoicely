from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import CurrentUser, get_current_user
from app.schemas.profile import ProfileOut, ProfileUpdate
from app.services.profiles import ProfileRepository, get_profile_repo

router = APIRouter(prefix="/profile", tags=["profile"])


@router.get("", response_model=ProfileOut)
def get_profile(
    user: CurrentUser = Depends(get_current_user),
    repo: ProfileRepository = Depends(get_profile_repo),
):
    profile = repo.get(user.id)
    if profile is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profil introuvable")
    return profile


@router.patch("", response_model=ProfileOut)
def update_profile(
    payload: ProfileUpdate,
    user: CurrentUser = Depends(get_current_user),
    repo: ProfileRepository = Depends(get_profile_repo),
):
    profile = repo.update(user.id, payload.model_dump(exclude_unset=True))
    if profile is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profil introuvable")
    return profile
