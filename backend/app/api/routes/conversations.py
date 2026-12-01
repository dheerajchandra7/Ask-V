from fastapi import APIRouter, Depends, HTTPException, Request

from app.api.routes.chat import require_user

router = APIRouter()


@router.get("/conversations")
async def list_conversations(request: Request, user: dict = Depends(require_user)):
    return {"conversations": request.app.state.supabase.list_conversations(user["id"])}


@router.get("/conversations/{conversation_id}")
async def get_conversation(conversation_id: str, request: Request, user: dict = Depends(require_user)):
    conversation = request.app.state.supabase.get_conversation(conversation_id, user["id"])
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {
        "conversation": conversation,
        "messages": request.app.state.supabase.list_messages(conversation_id, user["id"]),
    }


@router.post("/conversations")
async def create_conversation(request: Request, user: dict = Depends(require_user)):
    conversation = request.app.state.supabase.create_conversation(user["id"])
    return {"conversation": conversation}


@router.delete("/conversations/{conversation_id}")
async def delete_conversation(conversation_id: str, request: Request, user: dict = Depends(require_user)):
    conversation = request.app.state.supabase.get_conversation(conversation_id, user["id"])
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")
    request.app.state.supabase.delete_conversation(conversation_id, user["id"])
    return {"deleted": True}
