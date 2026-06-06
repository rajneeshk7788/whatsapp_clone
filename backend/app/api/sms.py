import random
from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import or_, and_, desc
from pydantic import BaseModel
from backend.app.core.database import get_db
from backend.app.models.models import User, VirtualNumber, SMSHistory
from backend.app.api.deps import get_current_user
from backend.app.services.sms_provider import get_sms_provider
from backend.app.services.socket_server import sio, user_to_sid

router = APIRouter(prefix="/api/sms", tags=["SMS & Virtual Numbers"])

# ==========================================
# Pydantic Schemas
# ==========================================

class BuyNumberRequest(BaseModel):
    country: str = "US"

class SendSMSRequest(BaseModel):
    virtual_number: str
    recipient: str
    message_text: str

class MockReceiveSMSRequest(BaseModel):
    sender: str
    recipient_virtual_number: str
    message_text: str

# ==========================================
# Routes
# ==========================================

@router.get("/numbers/available")
async def get_available_numbers(country: str = "US"):
    """
    Generates 5 highly premium-looking mock virtual phone numbers for the chosen country 
    that the user can instantly purchase for 100 coins.
    """
    prefixes = {"US": "+1", "IN": "+91", "GB": "+44", "CA": "+1"}
    prefix = prefixes.get(country.upper(), "+1")
    
    mock_numbers = []
    for _ in range(5):
        if prefix == "+1":
            num = f"+1202555{random.randint(1000, 9999)}"
        elif prefix == "+91":
            num = f"+9198765{random.randint(10000, 99999)}"
        else:
            num = f"{prefix}77009{random.randint(10000, 99999)}"
        
        mock_numbers.append({
            "phone_number": num,
            "country": country.upper(),
            "cost_coins": 100,
            "display_cost": "100 Coins / Month"
        })
        
    return mock_numbers


@router.post("/numbers/buy")
async def buy_virtual_number(
    req: BuyNumberRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Deducts 100 coins and provisions a virtual phone number.
    Uses the abstract SMS Provider service to allocate it.
    """
    if current_user.coins < 100:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Insufficient balance. You need 100 coins to lease a virtual number."
        )

    # Resolve SMS Provider dynamically
    provider = get_sms_provider()
    success, phone_number = await provider.provision_number(req.country)
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"SMS Gateway provision failure: {phone_number}"
        )

    # Confirm unique database status
    res = await db.execute(select(VirtualNumber).where(VirtualNumber.phone_number == phone_number))
    if res.scalar_one_or_none():
        # Regeneration retry fallback
        phone_number = f"+1202555{random.randint(1000, 9999)}"

    # Create assignment
    new_number = VirtualNumber(
        user_id=current_user.id,
        phone_number=phone_number,
        country=req.country.upper(),
        provider="mock" if provider.__class__.__name__ == "SandboxMockProvider" else "live",
        allocated_at=datetime.utcnow(),
        expires_at=datetime.utcnow() + timedelta(days=30),
        status="active"
    )
    
    # Deduct funds
    current_user.coins -= 100
    db.add(new_number)
    
    # Save change
    await db.commit()
    await db.refresh(new_number)

    return {
        "message": "Virtual phone number purchased successfully!",
        "coins_remaining": current_user.coins,
        "number": {
            "id": new_number.id,
            "phone_number": new_number.phone_number,
            "country": new_number.country,
            "expires_at": new_number.expires_at.isoformat()
        }
    }


@router.get("/numbers/my")
async def get_my_numbers(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Returns lists of all virtual numbers owned by the logged-in profile.
    """
    res = await db.execute(
        select(VirtualNumber)
        .where(and_(VirtualNumber.user_id == current_user.id, VirtualNumber.status == "active"))
    )
    numbers = res.scalars().all()
    return [{
        "id": n.id,
        "phone_number": n.phone_number,
        "country": n.country,
        "expires_at": n.expires_at.isoformat()
    } for n in numbers]


@router.post("/send")
async def send_outbound_sms(
    req: SendSMSRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Deducts 5 coins and dispatches an international SMS text.
    Validates virtual number ownership and credit limits.
    """
    # 1. Verify ownership
    res = await db.execute(
        select(VirtualNumber)
        .where(and_(VirtualNumber.phone_number == req.virtual_number, VirtualNumber.user_id == current_user.id))
    )
    num = res.scalar_one_or_none()
    if not num:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not own this virtual phone number."
        )

    # 2. Check balance
    if current_user.coins < 5:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Insufficient coin balance. Outbound texting costs 5 coins."
        )

    # 3. Call SMS Gateway service adapter
    provider = get_sms_provider()
    success, status_msg = await provider.send_sms(
        sender=req.virtual_number,
        recipient=req.recipient,
        text=req.message_text
    )

    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"SMS dispatch failed: {status_msg}"
        )

    # 4. Deduct credit & save SMS Log
    current_user.coins -= 5
    sms_log = SMSHistory(
        user_id=current_user.id,
        virtual_number=req.virtual_number,
        sender=req.virtual_number,
        recipient=req.recipient,
        message_text=req.message_text,
        direction="outbound",
        cost=5,
        status="delivered",
        created_at=datetime.utcnow()
    )
    db.add(sms_log)
    await db.commit()
    await db.refresh(sms_log)

    return {
        "message": "SMS text sent successfully!",
        "coins_remaining": current_user.coins,
        "log": {
            "id": sms_log.id,
            "sender": sms_log.sender,
            "recipient": sms_log.recipient,
            "message_text": sms_log.message_text,
            "cost": sms_log.cost,
            "created_at": sms_log.created_at.isoformat()
        }
    }


@router.get("/threads")
async def get_sms_threads(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Groups and returns SMS thread conversations (unique recipient/sender lines) 
    with their last message text and timestamp.
    """
    res = await db.execute(
        select(SMSHistory)
        .where(SMSHistory.user_id == current_user.id)
        .order_by(desc(SMSHistory.created_at))
    )
    all_sms = res.scalars().all()
    
    threads = {}
    for sms in all_sms:
        # Determine peer identifier (who the user is texting)
        peer = sms.recipient if sms.direction == "outbound" else sms.sender
        thread_key = f"{sms.virtual_number}:{peer}"
        
        if thread_key not in threads:
            threads[thread_key] = {
                "virtual_number": sms.virtual_number,
                "peer_number": peer,
                "last_message": sms.message_text,
                "direction": sms.direction,
                "created_at": sms.created_at.isoformat(),
                "status": sms.status
            }
            
    return list(threads.values())


@router.get("/threads/{peer_number}")
async def get_thread_details(
    peer_number: str,
    virtual_number: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Returns the complete list of text logs exchanged between a virtual number and a peer number.
    """
    res = await db.execute(
        select(SMSHistory)
        .where(
            and_(
                SMSHistory.user_id == current_user.id,
                SMSHistory.virtual_number == virtual_number,
                or_(
                    and_(SMSHistory.sender == virtual_number, SMSHistory.recipient == peer_number),
                    and_(SMSHistory.sender == peer_number, SMSHistory.recipient == virtual_number)
                )
            )
        )
        .order_by(SMSHistory.created_at)
    )
    logs = res.scalars().all()
    return [{
        "id": l.id,
        "sender": l.sender,
        "recipient": l.recipient,
        "message_text": l.message_text,
        "direction": l.direction,
        "created_at": l.created_at.isoformat(),
        "status": l.status
    } for l in logs]


# ==========================================
# DEVELOPMENT MOCK SIMULATOR ENDPOINT
# ==========================================

@router.post("/simulated-receive")
async def simulate_incoming_sms(
    req: MockReceiveSMSRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Simulates receiving an incoming SMS from the external gateway.
    Locates the user owning the virtual number, saves the SMS history, 
    and instantly pushes the text to the client UI using Socket.IO!
    """
    # Find the owner of the number
    res = await db.execute(
        select(VirtualNumber)
        .where(and_(VirtualNumber.phone_number == req.recipient_virtual_number, VirtualNumber.status == "active"))
    )
    v_num = res.scalar_one_or_none()
    
    if not v_num:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Virtual recipient number not found, pooled, or expired."
        )
        
    owner_id = v_num.user_id
    
    # Save incoming text log
    incoming_sms = SMSHistory(
        user_id=owner_id,
        virtual_number=req.recipient_virtual_number,
        sender=req.sender,
        recipient=req.recipient_virtual_number,
        message_text=req.message_text,
        direction="inbound",
        cost=0, # Incoming SMS is free!
        status="delivered",
        created_at=datetime.utcnow()
    )
    db.add(incoming_sms)
    await db.commit()
    await db.refresh(incoming_sms)
    
    # EMIT LIVE WebSocket notification using socketio room
    recipient_sid = user_to_sid.get(owner_id)
    payload = {
        "id": incoming_sms.id,
        "virtual_number": incoming_sms.virtual_number,
        "sender": incoming_sms.sender,
        "recipient": incoming_sms.recipient,
        "message_text": incoming_sms.message_text,
        "direction": "inbound",
        "created_at": incoming_sms.created_at.isoformat(),
        "status": "delivered"
    }
    
    # Broadcast to user room & general notification channels
    await sio.emit("sms:receive", payload, room=f"user_{owner_id}")
    
    return {
        "message": f"Successfully simulated incoming SMS and dispatched live WebSocket event to user_{owner_id}.",
        "sms_log": payload
    }
