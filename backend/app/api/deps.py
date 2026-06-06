from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.core.database import get_db
from backend.app.core.security import decode_access_token
from backend.app.models.models import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/auth/login", auto_error=False)

async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db)
) -> User:
    """
    FastAPI dependency yielding the standard authenticated user context.
    Raises 401 Unauthorized exceptions if the token is invalid or expired.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    if not token:
        raise credentials_exception

    user_id_str = decode_access_token(token)
    if not user_id_str:
        raise credentials_exception
        
    try:
        user_id = int(user_id_str)
        user = await db.get(User, user_id)
        if not user:
            raise credentials_exception
        return user
    except ValueError:
        raise credentials_exception

async def get_admin_user(
    current_user: User = Depends(get_current_user)
) -> User:
    """
    FastAPI dependency checking that current user has administrative rights.
    """
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrative privileges required"
        )
    return current_user
