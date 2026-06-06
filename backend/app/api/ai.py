from fastapi import APIRouter, Depends
from pydantic import BaseModel
from backend.app.services.ai_companion import generate_ai_response
from backend.app.api.deps import get_current_user
from backend.app.models.models import User

router = APIRouter(prefix="/api/ai", tags=["AI Chatbot Companion"])

class AIRequest(BaseModel):
    prompt: str

@router.post("/respond")
async def ask_ai_companion(
    req: AIRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Exposes conversational prompts endpoint for the mobile AI Companion.
    """
    response_text = await generate_ai_response(req.prompt)
    return {
        "reply": response_text,
        "avatar": "https://api.dicebear.com/7.x/bottts/svg?seed=CompanionAI"
    }
