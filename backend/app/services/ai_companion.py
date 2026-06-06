import os
import random
from backend.app.core.config import settings

# Initialize Google Gemini Generative AI library if key is available
gemini_active = False
if settings.GEMINI_API_KEY:
    try:
        import google.generativeai as genai
        genai.configure(api_key=settings.GEMINI_API_KEY)
        gemini_active = True
    except Exception as e:
        print(f"Failed to load Gemini AI modules: {str(e)}")

SIMULATED_RESPONSES = [
    "Hi there! I am your AI Chatbot Assistant. How can I help you customize your TextPlus experience today?",
    "You can purchase virtual phone numbers for standard texting and calling in the Wallet screen!",
    "All real-time messages are synchronized in real-time across WebSockets for maximum performance.",
    "Did you know? Sending international texts costs 5 credits, while leasing numbers costs 100 credits/month.",
    "Need assistance? I can guide you on purchasing coin credits, making voice/video calls, and routing numbers.",
    "WebRTC calls require stun/turn signals to establish media paths across firewalls.",
    "I am currently running in local Sandbox Simulation. To enable standard AI generation, configure the GEMINI_API_KEY key."
]

async def generate_ai_response(prompt: str) -> str:
    """
    Communicates with Gemini AI to generate answers.
    Falls back gracefully to standard rules-based interactive responses in local testing.
    """
    if not prompt or not prompt.strip():
        return "I didn't receive any message. How can I assist you?"

    if gemini_active:
        try:
            # Load Gemini 1.5 Pro/Flash model
            model = genai.GenerativeModel('gemini-1.5-flash')
            response = model.generate_content(
                f"You are the AI Chatbot Assistant for RewaTalk/TextPlus messaging app. "
                f"Be helpful, premium, minimal, and professional. Respond to: {prompt}"
            )
            if response and response.text:
                return response.text.strip()
        except Exception as e:
            print(f"Gemini generation exception: {str(e)}")
            # Graceful fallback below
            
    # Premium Rules-based local simulated companion
    prompt_lower = prompt.lower()
    if "wallet" in prompt_lower or "coin" in prompt_lower or "credit" in prompt_lower:
        return "🪙 You can add coins to your wallet in the Wallet tab! We support standard card checkout simulation (Visa/Mastercard) and instant UPI routing."
    elif "call" in prompt_lower or "video" in prompt_lower or "webrtc" in prompt_lower:
        return "📞 Voice and video calling is powered by WebRTC. Click the phone or video icon in any direct chat to trigger a real-time call!"
    elif "number" in prompt_lower or "sms" in prompt_lower or "text" in prompt_lower:
        return "💬 Purchase virtual numbers in the SMS panel or Wallet. Sending an outbound text costs 5 coins, and incoming texts are 100% free!"
    elif "hello" in prompt_lower or "hi" in prompt_lower or "hey" in prompt_lower:
        return "👋 Hello! I am your TextPlus AI companion. Ask me anything about calls, virtual numbers, SMS, or wallet credit balances!"
    
    return random.choice(SIMULATED_RESPONSES)
