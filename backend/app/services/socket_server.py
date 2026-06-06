import socketio
from typing import Dict
from backend.app.core.security import decode_access_token
from backend.app.core.database import AsyncSessionLocal
from backend.app.models.models import User

# Configure socket.io AsyncServer with absolute CORS authorization
sio = socketio.AsyncServer(async_mode='asgi', cors_allowed_origins='*')
socket_app = socketio.ASGIApp(sio, socketio_path="/socket.io")

# Active connection maps
# sid -> user_id
sid_to_user: Dict[str, int] = {}
# user_id -> sid
user_to_sid: Dict[int, str] = {}


@sio.event
async def connect(sid, environ, auth=None):
    """
    Called upon client socket establishment.
    Authenticates user session using JWT token sent inside auth handshake.
    """
    token = None
    if auth and isinstance(auth, dict):
        token = auth.get("token")
    
    # Fallback to query parameters in environment headers
    if not token and "HTTP_SEC_WEBSOCKET_PROTOCOL" in environ:
        token = environ.get("HTTP_SEC_WEBSOCKET_PROTOCOL")
    
    # Check query string for token parameter
    if not token and "QUERY_STRING" in environ:
        from urllib.parse import parse_qs
        qs = parse_qs(environ["QUERY_STRING"])
        if "token" in qs:
            token = qs["token"][0]

    if not token:
        print(f"WS Connection rejected: Missing token. (sid: {sid})")
        return False

    user_id_str = decode_access_token(token)
    if not user_id_str:
        print(f"WS Connection rejected: Invalid JWT token. (sid: {sid})")
        return False

    user_id = int(user_id_str)
    
    # Register session
    sid_to_user[sid] = user_id
    user_to_sid[user_id] = sid
    
    # Join personal notification room
    await sio.enter_room(sid, f"user_{user_id}")
    
    # Update status to online in database
    async with AsyncSessionLocal() as db:
        user = await db.get(User, user_id)
        if user:
            user.status = "online"
            await db.commit()
            
    # Broadcast presence
    await sio.emit("user:status_change", {"userId": user_id, "status": "online"})
    print(f"WS Client authenticated: User {user_id} connected via Socket ID {sid}")
    return True


@sio.event
async def disconnect(sid):
    """
    Fired when a user leaves the socket session.
    """
    user_id = sid_to_user.get(sid)
    if user_id:
        # Deregister session
        sid_to_user.pop(sid, None)
        user_to_sid.pop(user_id, None)
        
        # Update user status to offline
        async with AsyncSessionLocal() as db:
            user = await db.get(User, user_id)
            if user:
                user.status = "offline"
                await db.commit()
                
        # Broadcast offline state
        await sio.emit("user:status_change", {"userId": user_id, "status": "offline"})
        print(f"WS Client disconnected: User {user_id} (sid: {sid})")


@sio.on("chat:join")
async def handle_chat_join(sid, data):
    """
    Binds a socket client to a conversational room.
    """
    chat_id = data.get("chatId")
    if chat_id:
        room_name = f"chat_{chat_id}"
        await sio.enter_room(sid, room_name)
        print(f"WS Client {sid} joined chat room {room_name}")


@sio.on("chat:typing")
async def handle_chat_typing(sid, data):
    """
    Broadcasts typing indicator feedback.
    """
    user_id = sid_to_user.get(sid)
    chat_id = data.get("chatId")
    is_typing = data.get("isTyping", False)
    
    if user_id and chat_id:
        await sio.emit(
            "chat:typing:state",
            {"chatId": chat_id, "userId": user_id, "isTyping": is_typing},
            room=f"chat_{chat_id}",
            skip_sid=sid
        )


@sio.on("chat:receipt")
async def handle_chat_receipt(sid, data):
    """
    Fired when recipient reads or delivers a message.
    """
    chat_id = data.get("chatId")
    message_id = data.get("messageId")
    status = data.get("status") # delivered, read
    
    if chat_id and message_id:
        await sio.emit(
            "chat:receipt:update",
            {"chatId": chat_id, "messageId": message_id, "status": status},
            room=f"chat_{chat_id}"
        )


# ==========================================
# WebRTC Call Signaling Section
# ==========================================

@sio.on("call:request")
async def handle_call_request(sid, data):
    """
    Relays a WebRTC calling request from Caller to Callee.
    Payload: { calleeId, callerName, callType }
    """
    caller_id = sid_to_user.get(sid)
    callee_id = int(data.get("calleeId"))
    call_type = data.get("callType", "video") # voice or video
    
    if not caller_id or not callee_id:
        return
        
    print(f"WS Signal: Call Request from User {caller_id} to User {callee_id} ({call_type})")
    
    # Establish Agora/WebRTC unique channel room key
    channel_name = f"call_room_{min(caller_id, callee_id)}_{max(caller_id, callee_id)}"
    
    # Target callee socket id
    callee_sid = user_to_sid.get(callee_id)
    if callee_sid:
        await sio.emit(
            "call:incoming",
            {
                "callerId": caller_id,
                "callerName": data.get("callerName", f"User {caller_id}"),
                "callerAvatar": data.get("callerAvatar"),
                "callType": call_type,
                "channelName": channel_name
            },
            room=callee_sid
        )
    else:
        # Fallback event: Peer offline
        await sio.emit("call:rejected", {"reason": "offline"}, room=sid)


@sio.on("call:accept")
async def handle_call_accept(sid, data):
    """
    Relays call acceptance feedback back to Caller.
    Payload: { callerId, channelName }
    """
    callee_id = sid_to_user.get(sid)
    caller_id = int(data.get("callerId"))
    channel_name = data.get("channelName")
    
    caller_sid = user_to_sid.get(caller_id)
    if caller_sid:
        await sio.emit(
            "call:accepted",
            {
                "calleeId": callee_id,
                "channelName": channel_name
            },
            room=caller_sid
        )


@sio.on("call:reject")
async def handle_call_reject(sid, data):
    """
    Relays call rejection feedback to Caller.
    Payload: { callerId }
    """
    caller_id = int(data.get("callerId"))
    caller_sid = user_to_sid.get(caller_id)
    if caller_sid:
        await sio.emit("call:rejected", {"reason": "declined"}, room=caller_sid)


@sio.on("call:hangup")
async def handle_call_hangup(sid, data):
    """
    Tears down calling sessions.
    Payload: { peerId }
    """
    peer_id = int(data.get("peerId"))
    peer_sid = user_to_sid.get(peer_id)
    if peer_sid:
        await sio.emit("call:hungup", {}, room=peer_sid)


# WebRTC P2P ICE SDP Handshaking relays
@sio.on("webrtc:offer")
async def handle_webrtc_offer(sid, data):
    """
    Relays WebRTC session description offer to target peer.
    """
    peer_id = int(data.get("peerId"))
    sdp = data.get("sdp")
    peer_sid = user_to_sid.get(peer_id)
    if peer_sid:
        await sio.emit("webrtc:offer", {"sdp": sdp, "senderId": sid_to_user.get(sid)}, room=peer_sid)


@sio.on("webrtc:answer")
async def handle_webrtc_answer(sid, data):
    """
    Relays WebRTC session description answer to target peer.
    """
    peer_id = int(data.get("peerId"))
    sdp = data.get("sdp")
    peer_sid = user_to_sid.get(peer_id)
    if peer_sid:
        await sio.emit("webrtc:answer", {"sdp": sdp, "senderId": sid_to_user.get(sid)}, room=peer_sid)


@sio.on("webrtc:ice-candidate")
async def handle_webrtc_ice(sid, data):
    """
    Relays network ICE routing candidates to peer.
    """
    peer_id = int(data.get("peerId"))
    candidate = data.get("candidate")
    peer_sid = user_to_sid.get(peer_id)
    if peer_sid:
        await sio.emit("webrtc:ice-candidate", {"candidate": candidate, "senderId": sid_to_user.get(sid)}, room=peer_sid)
