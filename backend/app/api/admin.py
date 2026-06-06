from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func, desc, and_
from pydantic import BaseModel
from backend.app.core.database import get_db
from backend.app.models.models import User, SMSHistory, Transaction, VirtualNumber
from backend.app.api.deps import get_admin_user

router = APIRouter(prefix="/api/admin", tags=["Backoffice Web Admin API"])

# ==========================================
# Pydantic Schemas
# ==========================================

class AdjustCreditsRequest(BaseModel):
    coins: int

class ModifyUserRequest(BaseModel):
    display_name: Optional[str] = None
    is_admin: Optional[bool] = None

class CreatePoolNumberRequest(BaseModel):
    phone_numbers: List[str]
    country: str = "US"

# ==========================================
# Routes
# ==========================================

@router.get("/metrics")
async def get_dashboard_metrics(
    admin: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Returns platform-wide analytical metrics for dashboard KPI charts.
    """
    # 1. Total User Count
    user_count_res = await db.execute(select(func.count(User.id)))
    total_users = user_count_res.scalar() or 0

    # 2. Total SMS Logs
    sms_count_res = await db.execute(select(func.count(SMSHistory.id)))
    total_sms = sms_count_res.scalar() or 0

    # 3. Platform Revenue (completed transactions)
    revenue_res = await db.execute(
        select(func.sum(Transaction.amount_usd)).where(Transaction.status == "completed")
    )
    total_revenue = float(revenue_res.scalar() or 0.0)

    # 4. Provisioned Numbers
    numbers_res = await db.execute(
        select(func.count(VirtualNumber.id)).where(VirtualNumber.status == "active")
    )
    active_numbers = numbers_res.scalar() or 0

    # 5. Recent completed Stripe transaction ledger records
    trans_stmt = select(Transaction).order_by(desc(Transaction.created_at)).limit(5)
    trans_res = await db.execute(trans_stmt)
    recent_transactions = []
    for t in trans_res.scalars().all():
        u = await db.get(User, t.user_id)
        recent_transactions.append({
            "id": t.id,
            "display_name": u.display_name if u else "Deleted User",
            "coins_added": t.coins_added,
            "amount_usd": t.amount_usd,
            "payment_method": t.payment_method,
            "created_at": t.created_at.isoformat()
        })

    # 6. Global SMS traffic feed
    sms_stmt = select(SMSHistory).order_by(desc(SMSHistory.created_at)).limit(5)
    sms_res = await db.execute(sms_stmt)
    recent_sms = []
    for s in sms_res.scalars().all():
        u = await db.get(User, s.user_id)
        recent_sms.append({
            "id": s.id,
            "display_name": u.display_name if u else "Deleted User",
            "sender": s.sender,
            "recipient": s.recipient,
            "message_text": s.message_text[:40] + ("..." if len(s.message_text) > 40 else ""),
            "direction": s.direction,
            "created_at": s.created_at.isoformat()
        })

    return {
        "kpis": {
            "total_users": total_users,
            "total_sms": total_sms,
            "total_revenue": round(total_revenue, 2),
            "active_numbers": active_numbers
        },
        "recent_transactions": recent_transactions,
        "recent_sms": recent_sms
    }


@router.get("/users")
async def list_users(
    search: Optional[str] = None,
    admin: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Lists user details with query searching filters.
    """
    stmt = select(User).order_by(User.id)
    if search:
        stmt = stmt.where(
            (User.display_name.ilike(f"%{search}%")) |
            (User.email.ilike(f"%{search}%")) |
            (User.phone_number.ilike(f"%{search}%"))
        )
    res = await db.execute(stmt)
    users = res.scalars().all()
    
    return [{
        "id": u.id,
        "display_name": u.display_name,
        "email": u.email,
        "phone_number": u.phone_number,
        "coins": u.coins,
        "is_admin": u.is_admin,
        "created_at": u.created_at.isoformat()
    } for u in users]


@router.post("/users/{user_id}/credits")
async def adjust_user_credits(
    user_id: int,
    req: AdjustCreditsRequest,
    admin: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Allows a platform manager to adjust coin allocations for manual user balancing.
    """
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Target user not found."
        )

    user.coins = max(0, user.coins + req.coins) # Prevent negative credits
    await db.commit()
    await db.refresh(user)

    return {
        "message": f"Successfully updated user balance to {user.coins} coins.",
        "user_id": user.id,
        "coins": user.coins
    }


@router.put("/users/{user_id}/modify")
async def modify_user_profile(
    user_id: int,
    req: ModifyUserRequest,
    admin: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Change user roles or customize parameters.
    """
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Target user not found."
        )

    if req.display_name:
        user.display_name = req.display_name
    if req.is_admin is not None:
        user.is_admin = req.is_admin
        
    await db.commit()
    await db.refresh(user)

    return {
        "message": "User properties updated successfully.",
        "user": {
            "id": user.id,
            "display_name": user.display_name,
            "is_admin": user.is_admin
        }
    }


@router.get("/numbers")
async def get_allocated_numbers(
    admin: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Retrieves global overview records of active virtual phone numbers.
    """
    stmt = select(VirtualNumber).order_by(VirtualNumber.allocated_at.desc())
    res = await db.execute(stmt)
    numbers = res.scalars().all()

    response = []
    for n in numbers:
        user = await db.get(User, n.user_id) if n.user_id else None
        response.append({
            "id": n.id,
            "phone_number": n.phone_number,
            "country": n.country,
            "allocated_at": n.allocated_at.isoformat() if n.allocated_at else None,
            "expires_at": n.expires_at.isoformat() if n.expires_at else None,
            "status": n.status,
            "owner": user.display_name if user else "Unassigned / Pooled"
        })
    return response
