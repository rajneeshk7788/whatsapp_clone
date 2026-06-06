import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from pydantic import BaseModel
from backend.app.core.database import get_db
from backend.app.models.models import User, Transaction
from backend.app.api.deps import get_current_user

router = APIRouter(prefix="/api/payments", tags=["Credit Wallet & Payments"])

# ==========================================
# Pydantic Schemas
# ==========================================

class PurchaseRequest(BaseModel):
    package_id: str
    payment_method: str = "card" # card or upi

# ==========================================
# Standard Packages Definitions
# ==========================================

PACKAGES = {
    "coins_100": {"name": "Starter Package", "coins": 100, "price": 0.99},
    "coins_500": {"name": "Popular Package", "coins": 500, "price": 3.99},
    "coins_1200": {"name": "Pro Texter Package", "coins": 1200, "price": 7.99},
    "coins_3000": {"name": "Business Package", "coins": 3000, "price": 14.99}
}

# ==========================================
# Routes
# ==========================================

@router.get("/packages")
async def get_packages():
    """
    Returns available coin packages with pricing tokens.
    """
    return [
        {
            "package_id": k,
            "name": v["name"],
            "coins": v["coins"],
            "price": v["price"],
            "display_price": f"${v['price']}"
        }
        for k, v in PACKAGES.items()
    ]


@router.post("/purchase")
async def purchase_credits(
    req: PurchaseRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Processes simulated Stripe checkout purchases.
    Updates the wallet balance and records logs in the transactions ledger.
    """
    package = PACKAGES.get(req.package_id)
    if not package:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Target coin package not found."
        )

    # Simulate Stripe transaction hash creation
    transaction_uuid = f"ch_mock_stripe_{uuid.uuid4().hex[:12]}"
    
    # Update coin levels
    current_user.coins += package["coins"]
    
    # Save transaction history
    trans = Transaction(
        user_id=current_user.id,
        package_id=req.package_id,
        coins_added=package["coins"],
        amount_usd=package["price"],
        payment_method=req.payment_method,
        transaction_id=transaction_uuid,
        status="completed"
    )
    
    db.add(trans)
    await db.commit()
    await db.refresh(trans)

    return {
        "message": "Payment secure authorization completed! Coins added to wallet.",
        "coins": current_user.coins,
        "transaction": {
            "id": trans.id,
            "transaction_id": trans.transaction_id,
            "coins_added": trans.coins_added,
            "amount_usd": trans.amount_usd,
            "payment_method": trans.payment_method,
            "created_at": trans.created_at.isoformat()
        }
    }


@router.get("/history")
async def get_purchase_history(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Retrieves transaction histories for credit purchase ledgers.
    """
    res = await db.execute(
        select(Transaction)
        .where(Transaction.user_id == current_user.id)
        .order_by(Transaction.created_at.desc())
    )
    transactions = res.scalars().all()
    
    return [{
        "id": t.id,
        "package_id": t.package_id,
        "coins_added": t.coins_added,
        "amount_usd": t.amount_usd,
        "payment_method": t.payment_method,
        "transaction_id": t.transaction_id,
        "status": t.status,
        "created_at": t.created_at.isoformat()
    } for t in transactions]
