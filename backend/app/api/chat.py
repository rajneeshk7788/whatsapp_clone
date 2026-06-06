import json
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import and_, or_
from pydantic import BaseModel
from backend.app.core.database import get_db
from backend.app.models.models import User, Chat, Message, chat_members
from backend.app.api.deps import get_current_user
from backend.app.services.socket_server import sio

router = APIRouter(prefix="/api/chats", tags=["Real-time Messaging"])

# ==========================================
# Pydantic Schemas
# ==========================================

class CreateChatRequest(BaseModel):
    recipient_id: Optional[int] = None # One-to-one recipient
    name: Optional[str] = None # Group name
    members_ids: Optional[List[int]] = None # Group members list
    type: str = "one_to_one" # one_to_one, group

class SendMessageRequest(BaseModel):
    message_text: Optional[str] = None
    media_url: Optional[str] = None
    media_type: Optional[str] = None
    reply_to_id: Optional[int] = None

class ReactionRequest(BaseModel):
    emoji: str

# ==========================================
# Routes
# ==========================================

@router.post("/create")
async def create_chat(
    req: CreateChatRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Creates or returns an active conversation room.
    For one-to-one discussions, checks if a room already exists to prevent duplicates.
    """
    if req.type == "one_to_one":
        if not req.recipient_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Recipient user ID is required for one-to-one chats."
            )
            
        recipient = await db.get(User, req.recipient_id)
        if not recipient:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Recipient user not found."
            )

        # Check if conversation already exists
        query = (
            select(Chat)
            .join(Chat.members)
            .where(Chat.type == "one_to_one")
            .where(User.id.in_([current_user.id, req.recipient_id]))
            .group_by(Chat.id)
            # Having exactly 2 members matching current and recipient
        )
        res = await db.execute(query)
        existing_chats = res.scalars().all()
        
        # Manually verify that both members are indeed in this specific chat
        for chat in existing_chats:
            members_query = select(User).join(Chat.members).where(Chat.id == chat.id)
            m_res = await db.execute(members_query)
            m_list = m_res.scalars().all()
            m_ids = [u.id for u in m_list]
            if current_user.id in m_ids and req.recipient_id in m_ids:
                return {
                    "chat_id": chat.id,
                    "name": recipient.display_name,
                    "type": "one_to_one",
                    "avatar": recipient.avatar,
                    "status": recipient.status,
                    "recipient_id": recipient.id
                }

        # Create new one-to-one chat
        new_chat = Chat(type="one_to_one")
        new_chat.members.append(current_user)
        new_chat.members.append(recipient)
        db.add(new_chat)
        await db.commit()
        await db.refresh(new_chat)

        return {
            "chat_id": new_chat.id,
            "name": recipient.display_name,
            "type": "one_to_one",
            "avatar": recipient.avatar,
            "status": recipient.status,
            "recipient_id": recipient.id
        }

    else:
        # Group chats
        if not req.name:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Group chat requires a name."
            )
        
        if not req.members_ids:
            req.members_ids = []

        new_chat = Chat(type="group", name=req.name)
        new_chat.members.append(current_user)
        
        for m_id in req.members_ids:
            member = await db.get(User, m_id)
            if member:
                new_chat.members.append(member)

        db.add(new_chat)
        await db.commit()
        await db.refresh(new_chat)

        return {
            "chat_id": new_chat.id,
            "name": new_chat.name,
            "type": "group",
            "avatar": f"https://api.dicebear.com/7.x/initials/svg?seed={new_chat.name}",
            "members_count": len(new_chat.members)
        }


@router.get("/my")
async def get_my_chats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Returns a unified listing of all active chat threads for the logged-in profile.
    """
    query = select(Chat).join(Chat.members).where(User.id == current_user.id)
    res = await db.execute(query)
    chats = res.scalars().all()

    chat_list = []
    for chat in chats:
        # Fetch other members for meta rendering
        members_query = select(User).join(Chat.members).where(Chat.id == chat.id)
        m_res = await db.execute(members_query)
        members = m_res.scalars().all()
        
        # Last message preview
        msg_query = select(Message).where(Message.chat_id == chat.id).order_by(Message.created_at.desc()).limit(1)
        msg_res = await db.execute(msg_query)
        last_msg = msg_res.scalar_one_or_none()

        preview_text = ""
        last_time = chat.created_at.isoformat()
        if last_msg:
            preview_text = "📷 Photo" if last_msg.media_type == "image" else (last_msg.message_text or "📎 File Attachment")
            last_time = last_msg.created_at.isoformat()

        if chat.type == "one_to_one":
            peer = next((u for u in members if u.id != current_user.id), None)
            if peer:
                chat_list.append({
                    "chat_id": chat.id,
                    "name": peer.display_name,
                    "avatar": peer.avatar,
                    "type": "one_to_one",
                    "status": peer.status,
                    "last_message": preview_text,
                    "updated_at": last_time,
                    "recipient_id": peer.id
                })
        else:
            chat_list.append({
                "chat_id": chat.id,
                "name": chat.name,
                "avatar": f"https://api.dicebear.com/7.x/initials/svg?seed={chat.name}",
                "type": "group",
                "last_message": preview_text,
                "updated_at": last_time,
                "members_count": len(members)
            })

    # Sort by last updated
    chat_list.sort(key=lambda x: x["updated_at"], reverse=True)
    return chat_list


@router.get("/messages/{chat_id}")
async def get_messages(
    chat_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Returns message logs chronological history inside a conversation.
    """
    # Verify membership
    query = select(Chat).join(Chat.members).where(and_(Chat.id == chat_id, User.id == current_user.id))
    res = await db.execute(query)
    chat = res.scalar_one_or_none()
    if not chat:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a member of this chat room."
        )

    msg_query = select(Message).where(Message.chat_id == chat_id).order_by(Message.created_at)
    msg_res = await db.execute(msg_query)
    messages = msg_res.scalars().all()

    response = []
    for msg in messages:
        # Load user model
        sender = await db.get(User, msg.sender_id)
        
        # Safe JSON parse for emoji reactions
        reactions_dict = {}
        if msg.reactions:
            try:
                reactions_dict = json.loads(msg.reactions)
            except Exception:
                reactions_dict = {}

        response.append({
            "id": msg.id,
            "chat_id": msg.chat_id,
            "sender_id": msg.sender_id,
            "sender_name": sender.display_name if sender else "Unknown",
            "message_text": "This message was deleted." if msg.is_deleted else msg.message_text,
            "media_url": msg.media_url,
            "media_type": msg.media_type,
            "reactions": reactions_dict,
            "reply_to_id": msg.reply_to_id,
            "is_deleted": msg.is_deleted,
            "created_at": msg.created_at.isoformat()
        })

    return response


@router.post("/messages/{chat_id}/send")
async def send_message(
    chat_id: int,
    req: SendMessageRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Saves a text/media message to the database and dispatches it in real-time to the socket room.
    """
    # Verify membership
    query = select(Chat).join(Chat.members).where(and_(Chat.id == chat_id, User.id == current_user.id))
    res = await db.execute(query)
    chat = res.scalar_one_or_none()
    if not chat:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a member of this chat room."
        )

    # Validate content
    if not req.message_text and not req.media_url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message content or media link is required."
        )

    # Save to database
    msg = Message(
        chat_id=chat_id,
        sender_id=current_user.id,
        message_text=req.message_text,
        media_url=req.media_url,
        media_type=req.media_type,
        reply_to_id=req.reply_to_id,
        reactions="{}",
        created_at=datetime.utcnow()
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)

    # Emit socket.io real-time event to room members
    payload = {
        "id": msg.id,
        "chat_id": chat_id,
        "sender_id": msg.sender_id,
        "sender_name": current_user.display_name,
        "message_text": msg.message_text,
        "media_url": msg.media_url,
        "media_type": msg.media_type,
        "reactions": {},
        "reply_to_id": msg.reply_to_id,
        "is_deleted": False,
        "created_at": msg.created_at.isoformat()
    }
    
    await sio.emit("chat:message:receive", payload, room=f"chat_{chat_id}")

    return payload


@router.post("/messages/{message_id}/react")
async def react_to_message(
    message_id: int,
    req: ReactionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Attaches or updates an emoji reaction on a message thread.
    Broadcasts the reaction real-time state.
    """
    msg = await db.get(Message, message_id)
    if not msg:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Target message not found."
        )

    reactions = {}
    if msg.reactions:
        try:
            reactions = json.loads(msg.reactions)
        except Exception:
            reactions = {}

    # Set or toggle emoji reaction
    key = str(current_user.id)
    if reactions.get(key) == req.emoji:
        reactions.pop(key, None) # Remove if double-clicked
    else:
        reactions[key] = req.emoji

    msg.reactions = json.dumps(reactions)
    await db.commit()
    await db.refresh(msg)

    payload = {
        "messageId": message_id,
        "chatId": msg.chat_id,
        "reactions": reactions
    }
    
    # Broadcast to room
    await sio.emit("chat:reaction:update", payload, room=f"chat_{msg.chat_id}")
    return payload


@router.delete("/messages/{message_id}/delete")
async def delete_message(
    message_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Triggers a delete-for-everyone action.
    Updates the is_deleted flag and notifies room members immediately.
    """
    msg = await db.get(Message, message_id)
    if not msg:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message not found."
        )

    if msg.sender_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own sent messages."
        )

    msg.is_deleted = True
    msg.message_text = None
    msg.media_url = None
    msg.media_type = None
    
    await db.commit()
    await db.refresh(msg)

    payload = {
        "messageId": message_id,
        "chatId": msg.chat_id,
        "isDeleted": True
    }
    
    await sio.emit("chat:message:delete", payload, room=f"chat_{msg.chat_id}")
    return {"message": "Message successfully deleted for everyone."}
