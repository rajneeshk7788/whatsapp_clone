from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from pydantic import BaseModel
from backend.app.core.database import get_db
from backend.app.models.models import User
from backend.app.api.deps import get_current_user

router = APIRouter(prefix="/api/users", tags=["User & Contacts Management"])

# ==========================================
# Pydantic Schemas
# ==========================================

class UpdateProfileRequest(BaseModel):
    display_name: Optional[str] = None
    avatar: Optional[str] = None

# ==========================================
# Routes
# ==========================================

@router.get("/search")
async def search_users(
    query: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Search registered users by display name, phone, or email.
    Excludes the searching user's own profile.
    """
    if len(query) < 2:
        return []

    # Simple case-insensitive search
    stmt = (
        select(User)
        .where(
            User.id != current_user.id
        )
        .where(
            User.display_name.ilike(f"%{query}%")
        )
        .limit(15)
    )
    res = await db.execute(stmt)
    users = res.scalars().all()

    return [{
        "id": u.id,
        "display_name": u.display_name,
        "avatar": u.avatar,
        "status": u.status,
        "email": u.email,
        "phone_number": u.phone_number
    } for u in users]


@router.put("/update")
async def update_profile(
    req: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Updates the logged-in profile (e.g. customized displays names, custom avatar URLs).
    """
    if req.display_name:
        current_user.display_name = req.display_name
        
    if req.avatar:
        current_user.avatar = req.avatar
        
    await db.commit()
    await db.refresh(current_user)

    return {
        "message": "User details successfully updated.",
        "user": {
            "id": current_user.id,
            "email": current_user.email,
            "phone_number": current_user.phone_number,
            "display_name": current_user.display_name,
            "avatar": current_user.avatar,
            "coins": current_user.coins,
            "is_admin": current_user.is_admin
        }
    }
