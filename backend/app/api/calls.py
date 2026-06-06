from datetime import datetime
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import or_, and_, desc
from pydantic import BaseModel
from backend.app.core.database import get_db
from backend.app.models.models import User, CallLog
from backend.app.api.deps import get_current_user

router = APIRouter(prefix="/api/calls", tags=["WebRTC Calling logs"])

# ==========================================
# Pydantic Schemas
# ==========================================

class CreateCallLogRequest(BaseModel):
    peer_id: int
    direction: str # incoming, outgoing, missed
    call_type: str = "voice" # voice, video
    duration_seconds: int = 0

# ==========================================
# Routes
# ==========================================

@router.get("/logs")
async def get_call_logs(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Retrieves chronological call logs history involving the logged-in profile.
    """
    query = (
        select(CallLog)
        .where(
            or_(
                CallLog.caller_id == current_user.id,
                CallLog.callee_id == current_user.id
            )
        )
        .order_by(desc(CallLog.created_at))
    )
    res = await db.execute(query)
    logs = res.scalars().all()

    response = []
    for log in logs:
        # Resolve peer user profile details
        peer_id = log.callee_id if log.caller_id == current_user.id else log.caller_id
        peer = await db.get(User, peer_id)
        
        response.append({
            "id": log.id,
            "peer_id": peer_id,
            "peer_name": peer.display_name if peer else f"User {peer_id}",
            "peer_avatar": peer.avatar if peer else None,
            # Adjust logical direction indicators from perspective of current user
            "direction": log.direction if log.caller_id == current_user.id else ("incoming" if log.direction == "outgoing" else "missed"),
            "call_type": log.call_type,
            "duration_seconds": log.duration_seconds,
            "created_at": log.created_at.isoformat()
        })

    return response


@router.post("/logs/create")
async def create_call_log(
    req: CreateCallLogRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Saves an execution log at the close of a WebRTC dial.
    """
    peer = await db.get(User, req.peer_id)
    if not peer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Calling peer user not found."
        )

    # Establish caller/callee relation mapping based on direction
    if req.direction == "outgoing":
        caller_id = current_user.id
        callee_id = req.peer_id
    else:
        caller_id = req.peer_id
        callee_id = current_user.id

    log = CallLog(
        caller_id=caller_id,
        callee_id=callee_id,
        direction=req.direction,
        call_type=req.call_type,
        duration_seconds=req.duration_seconds,
        created_at=datetime.utcnow()
    )
    
    db.add(log)
    await db.commit()
    await db.refresh(log)

    return {
        "message": "Call log saved successfully.",
        "log_id": log.id
    }
