import json
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse

from app.database.supabase import SupabaseService
from app.schemas.chat import ChatRequest

router = APIRouter()


def sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


async def require_user(request: Request) -> dict:
    authorization = request.headers.get("Authorization", "")
    token = authorization.removeprefix("Bearer ").strip()
    if not token:
        raise HTTPException(status_code=401, detail="Missing bearer token")
    supabase: SupabaseService = request.app.state.supabase
    user = await supabase.get_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired access token")
    supabase.ensure_profile(user)
    return user


@router.post("/chat/stream")
async def stream_chat(payload: ChatRequest, request: Request, user: dict = Depends(require_user)):
    supabase: SupabaseService = request.app.state.supabase
    conversation_id = payload.conversation_id

    if conversation_id:
        conversation = supabase.get_conversation(conversation_id, user["id"])
        if not conversation:
            raise HTTPException(status_code=404, detail="Conversation not found")
        history = supabase.list_messages(conversation_id, user["id"])
    else:
        title = payload.message[:50].rstrip()
        conversation = supabase.create_conversation(user["id"], title)
        conversation_id = conversation["id"]
        history = []

    supabase.add_message(conversation_id, user["id"], "user", payload.message)
    request_id = str(uuid.uuid4())

    async def event_stream():
        yield sse("meta", {"request_id": request_id, "conversation_id": conversation_id})
        answer_parts: list[str] = []
        try:
            results = await request.app.state.hybrid.retrieve(payload.message, payload.search_mode)
            sources = [
                {
                    "source": item["source"],
                    "metadata": item["metadata"],
                    "content": item["content"][:700],
                    "score": item.get("_rrf"),
                }
                for item in results
            ]
            yield sse("sources", {"sources": sources})

            async for token in request.app.state.rag.stream(payload.message, history, results):
                if token:
                    answer_parts.append(token)
                    yield sse("token", {"text": token})
            answer = "".join(answer_parts)
            supabase.add_message(conversation_id, user["id"], "assistant", answer)
            yield sse("done", {"conversation_id": conversation_id})
        except Exception as exc:
            yield sse("error", {"message": "The assistant could not complete the response.", "request_id": request_id})
            print(f"sse_error request_id={request_id} error={exc}")

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
