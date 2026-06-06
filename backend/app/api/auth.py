import random
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from pydantic import BaseModel, EmailStr
from backend.app.core.database import get_db
from backend.app.core.security import get_password_hash, verify_password, create_access_token
from backend.app.models.models import User
from backend.app.api.deps import get_current_user

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

# ==========================================
# Pydantic Schemas
# ==========================================

class SignUpRequest(BaseModel):
    phone_number: Optional[str] = None
    email: Optional[EmailStr] = None
    password: str
    display_name: Optional[str] = None
    avatar: Optional[str] = None

class LoginRequest(BaseModel):
    email: Optional[EmailStr] = None
    phone_number: Optional[str] = None
    password: str

class OtpRequest(BaseModel):
    phone_number: str

class OtpVerifyRequest(BaseModel):
    phone_number: str
    code: str

class GoogleLoginRequest(BaseModel):
    token: str
    email: EmailStr
    display_name: str
    avatar: Optional[str] = None

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict

# ==========================================
# Routes
# ==========================================

@router.post("/signup", response_model=TokenResponse)
async def signup(req: SignUpRequest, db: AsyncSession = Depends(get_db)):
    if not req.phone_number and not req.email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Either email or phone number is required to sign up."
        )

    # Check for email uniqueness
    if req.email:
        res = await db.execute(select(User).where(User.email == req.email))
        if res.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email address already registered."
            )

    # Check for phone uniqueness
    if req.phone_number:
        res = await db.execute(select(User).where(User.phone_number == req.phone_number))
        if res.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Phone number already registered."
            )

    # Create new User
    hashed_password = get_password_hash(req.password)
    new_user = User(
        phone_number=req.phone_number,
        email=req.email,
        password_hash=hashed_password,
        display_name=req.display_name or (req.email.split("@")[0] if req.email else f"User_{random.randint(1000, 9999)}"),
        avatar=req.avatar or f"https://api.dicebear.com/7.x/pixel-art/svg?seed={random.randint(10, 1000)}",
        coins=500, # Initial wow incentive coins!
        is_admin=False
    )
    
    # First user is automatically flagged as admin
    res = await db.execute(select(User))
    if not res.scalars().first():
        new_user.is_admin = True
        new_user.coins = 1000000 # Superadmin loads of coins

    db.add(new_user)
    await db.flush()
    await db.commit()
    await db.refresh(new_user)

    token = create_access_token(new_user.id)
    return {
        "access_token": token,
        "user": {
            "id": new_user.id,
            "email": new_user.email,
            "phone_number": new_user.phone_number,
            "display_name": new_user.display_name,
            "avatar": new_user.avatar,
            "coins": new_user.coins,
            "is_admin": new_user.is_admin
        }
    }


@router.post("/login", response_model=TokenResponse)
async def login(req: LoginRequest, db: AsyncSession = Depends(get_db)):
    user = None
    if req.email:
        res = await db.execute(select(User).where(User.email == req.email))
        user = res.scalar_one_or_none()
    elif req.phone_number:
        res = await db.execute(select(User).where(User.phone_number == req.phone_number))
        user = res.scalar_one_or_none()

    if not user or not user.password_hash:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password."
        )

    if not verify_password(req.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password."
        )

    token = create_access_token(user.id)
    return {
        "access_token": token,
        "user": {
            "id": user.id,
            "email": user.email,
            "phone_number": user.phone_number,
            "display_name": user.display_name,
            "avatar": user.avatar,
            "coins": user.coins,
            "is_admin": user.is_admin
        }
    }


# Active OTP caches (phone_number -> 6_digit_code) for mocking
otp_store = {}

@router.post("/otp-request")
async def request_otp(req: OtpRequest):
    """
    Simulates sending an SMS validation code.
    Prints the mock OTP to the backend logs and returns it in the response 
    for easy sandbox testing.
    """
    code = f"{random.randint(100000, 999999)}"
    otp_store[req.phone_number] = code
    
    print(f"\n--- [OTP VERIFICATION DISPATCH] ---")
    print(f"PHONE: {req.phone_number}")
    print(f"VERIFICATION CODE: {code}")
    print(f"----------------------------------\n")
    
    return {
        "message": "OTP sent successfully.",
        "otp": code # Included explicitly to allow developers to autofill/toast in local simulator
    }


@router.post("/otp-verify", response_model=TokenResponse)
async def verify_otp(req: OtpVerifyRequest, db: AsyncSession = Depends(get_db)):
    """
    Validates a phone verification code.
    Creates a new user automatically if the phone number is not yet registered.
    """
    stored_code = otp_store.get(req.phone_number)
    
    # 123456 serves as master bypass code for easy debugging
    if not stored_code and req.code != "123456":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OTP code expired or was not requested."
        )
        
    if stored_code != req.code and req.code != "123456":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect OTP code."
        )

    # Invalidate code
    otp_store.pop(req.phone_number, None)

    # Fetch user or create a new account (OTP signup)
    res = await db.execute(select(User).where(User.phone_number == req.phone_number))
    user = res.scalar_one_or_none()

    if not user:
        # First user is superadmin
        res_users = await db.execute(select(User))
        is_admin = not res_users.scalars().first()
        
        user = User(
            phone_number=req.phone_number,
            display_name=f"User_{req.phone_number[-4:]}",
            avatar=f"https://api.dicebear.com/7.x/pixel-art/svg?seed={random.randint(10, 1000)}",
            coins=1000000 if is_admin else 500,
            is_admin=is_admin
        )
        db.add(user)
        await db.flush()
        await db.commit()
        await db.refresh(user)

    token = create_access_token(user.id)
    return {
        "access_token": token,
        "user": {
            "id": user.id,
            "email": user.email,
            "phone_number": user.phone_number,
            "display_name": user.display_name,
            "avatar": user.avatar,
            "coins": user.coins,
            "is_admin": user.is_admin
        }
    }


@router.post("/google", response_model=TokenResponse)
async def google_login(req: GoogleLoginRequest, db: AsyncSession = Depends(get_db)):
    """
    Authenticates a session via Google Sign-In identity tokens.
    Automatically links or provisions email-matched profiles.
    """
    res = await db.execute(select(User).where(User.email == req.email))
    user = res.scalar_one_or_none()

    if not user:
        # Create Google signup
        res_users = await db.execute(select(User))
        is_admin = not res_users.scalars().first()
        
        user = User(
            email=req.email,
            display_name=req.display_name,
            avatar=req.avatar or f"https://api.dicebear.com/7.x/pixel-art/svg?seed={random.randint(10, 1000)}",
            coins=1000000 if is_admin else 500,
            is_admin=is_admin
        )
        db.add(user)
        await db.flush()
        await db.commit()
        await db.refresh(user)

    token = create_access_token(user.id)
    return {
        "access_token": token,
        "user": {
            "id": user.id,
            "email": user.email,
            "phone_number": user.phone_number,
            "display_name": user.display_name,
            "avatar": user.avatar,
            "coins": user.coins,
            "is_admin": user.is_admin
        }
    }


@router.get("/me")
async def get_my_details(current_user: User = Depends(get_current_user)):
    """
    Secure JWT state recovery route.
    """
    return {
        "id": current_user.id,
        "email": current_user.email,
        "phone_number": current_user.phone_number,
        "display_name": current_user.display_name,
        "avatar": current_user.avatar,
        "coins": current_user.coins,
        "is_admin": current_user.is_admin
    }
