import json
from datetime import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Float, ForeignKey, Text, Table
from sqlalchemy.orm import relationship, Mapped, mapped_column
from backend.app.core.database import Base

# Many-to-many link table for chats and users
chat_members = Table(
    "chat_members",
    Base.metadata,
    Column("chat_id", Integer, ForeignKey("chats.id", ondelete="CASCADE"), primary_key=True),
    Column("user_id", Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("joined_at", DateTime, default=datetime.utcnow)
)

class User(Base):
    __tablename__ = "users"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    phone_number: Mapped[str] = mapped_column(String, unique=True, index=True, nullable=True)
    email: Mapped[str] = mapped_column(String, unique=True, index=True, nullable=True)
    password_hash: Mapped[str] = mapped_column(String, nullable=True)
    display_name: Mapped[str] = mapped_column(String, nullable=True)
    avatar: Mapped[str] = mapped_column(String, nullable=True)
    coins: Mapped[int] = mapped_column(Integer, default=500) # Give free trial credits!
    status: Mapped[str] = mapped_column(String, default="offline") # online, offline, typing
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    sessions = relationship("DeviceSession", back_populates="user", cascade="all, delete-orphan")
    virtual_numbers = relationship("VirtualNumber", back_populates="user")
    sms_logs = relationship("SMSHistory", back_populates="user")
    transactions = relationship("Transaction", back_populates="user")
    chats = relationship("Chat", secondary=chat_members, back_populates="members")
    messages = relationship("Message", back_populates="sender")

class DeviceSession(Base):
    __tablename__ = "device_sessions"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"))
    device_token: Mapped[str] = mapped_column(String, unique=True, index=True) # FCM push token
    device_type: Mapped[str] = mapped_column(String, default="android") # android, ios, web
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    last_active: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    user = relationship("User", back_populates="sessions")

class VirtualNumber(Base):
    __tablename__ = "virtual_numbers"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    phone_number: Mapped[str] = mapped_column(String, unique=True, index=True) # e.g. +12025550199
    country: Mapped[str] = mapped_column(String, default="US")
    provider: Mapped[str] = mapped_column(String, default="mock") # twilio, vonage, telnyx, mock
    allocated_at: Mapped[datetime] = mapped_column(DateTime, nullable=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=True)
    status: Mapped[str] = mapped_column(String, default="active") # active, expired, pooled
    
    user = relationship("User", back_populates="virtual_numbers")

class SMSHistory(Base):
    __tablename__ = "sms_history"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True)
    virtual_number: Mapped[str] = mapped_column(String, index=True) # The number owned by user
    sender: Mapped[str] = mapped_column(String, index=True) # Incoming: their number, Outgoing: virtual_number
    recipient: Mapped[str] = mapped_column(String, index=True) # Incoming: virtual_number, Outgoing: international num
    message_text: Mapped[str] = mapped_column(Text)
    direction: Mapped[str] = mapped_column(String) # inbound, outbound
    cost: Mapped[int] = mapped_column(Integer, default=0) # coin costs
    status: Mapped[str] = mapped_column(String, default="delivered") # sent, delivered, failed
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    user = relationship("User", back_populates="sms_logs")

class Chat(Base):
    __tablename__ = "chats"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String, nullable=True) # group name
    type: Mapped[str] = mapped_column(String, default="one_to_one") # one_to_one, group
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    members = relationship("User", secondary=chat_members, back_populates="chats")
    messages = relationship("Message", back_populates="chat", cascade="all, delete-orphan")

class Message(Base):
    __tablename__ = "messages"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    chat_id: Mapped[int] = mapped_column(Integer, ForeignKey("chats.id", ondelete="CASCADE"), index=True)
    sender_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True)
    message_text: Mapped[str] = mapped_column(Text, nullable=True)
    media_url: Mapped[str] = mapped_column(String, nullable=True)
    media_type: Mapped[str] = mapped_column(String, nullable=True) # image, video, voice_note, document, audio
    reactions: Mapped[str] = mapped_column(Text, default="{}") # JSON String: e.g. {"user_1": "❤️"}
    reply_to_id: Mapped[int] = mapped_column(Integer, ForeignKey("messages.id", ondelete="SET NULL"), nullable=True)
    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    chat = relationship("Chat", back_populates="messages")
    sender = relationship("User", back_populates="messages")
    replies = relationship("Message")

class Transaction(Base):
    __tablename__ = "transactions"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True)
    package_id: Mapped[str] = mapped_column(String) # coins_100, coins_500, etc.
    coins_added: Mapped[int] = mapped_column(Integer)
    amount_usd: Mapped[float] = mapped_column(Float)
    payment_method: Mapped[str] = mapped_column(String, default="card") # card, upi
    transaction_id: Mapped[str] = mapped_column(String, unique=True) # stripe transaction id
    status: Mapped[str] = mapped_column(String, default="completed") # pending, completed, failed
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    user = relationship("User", back_populates="transactions")

class CallLog(Base):
    __tablename__ = "call_logs"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    caller_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"))
    callee_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"))
    direction: Mapped[str] = mapped_column(String) # incoming, outgoing, missed
    call_type: Mapped[str] = mapped_column(String, default="voice") # voice, video
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
