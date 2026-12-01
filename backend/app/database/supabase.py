from typing import Any

import httpx
from supabase import create_client


class SupabaseService:
    def __init__(self, url: str, anon_key: str, service_role_key: str):
        self.url = url.rstrip("/")
        self.anon_key = anon_key
        self.client = create_client(url, service_role_key or anon_key) if url and (service_role_key or anon_key) else None

    async def get_user(self, access_token: str) -> dict[str, Any] | None:
        if not self.url or not self.anon_key:
            return None
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(
                f"{self.url}/auth/v1/user",
                headers={"Authorization": f"Bearer {access_token}", "apikey": self.anon_key},
            )
        if response.status_code != 200:
            return None
        return response.json()

    def ensure_profile(self, user: dict[str, Any]) -> None:
        if not self.client:
            return
        metadata = user.get("user_metadata") or {}
        self.client.table("profiles").upsert({
            "id": user["id"],
            "full_name": metadata.get("full_name"),
            "email": user.get("email"),
        }).execute()

    def list_conversations(self, user_id: str) -> list[dict]:
        if not self.client:
            return []
        response = self.client.table("conversations").select("*").eq("user_id", user_id).order("updated_at", desc=True).execute()
        return response.data or []

    def get_conversation(self, conversation_id: str, user_id: str) -> dict:
        if not self.client:
            return {}
        response = self.client.table("conversations").select("*").eq("id", conversation_id).eq("user_id", user_id).limit(1).execute()
        return response.data[0] if response.data else {}

    def list_messages(self, conversation_id: str, user_id: str) -> list[dict]:
        if not self.client:
            return []
        response = (
            self.client.table("messages")
            .select("*")
            .eq("conversation_id", conversation_id)
            .eq("user_id", user_id)
            .order("created_at")
            .execute()
        )
        return response.data or []

    def create_conversation(self, user_id: str, title: str = "New conversation") -> dict:
        if not self.client:
            raise RuntimeError("Supabase is not configured")
        response = self.client.table("conversations").insert({"user_id": user_id, "title": title[:120]}).execute()
        return response.data[0]

    def delete_conversation(self, conversation_id: str, user_id: str) -> None:
        if not self.client:
            return
        self.client.table("conversations").delete().eq("id", conversation_id).eq("user_id", user_id).execute()

    def add_message(self, conversation_id: str, user_id: str, role: str, content: str) -> dict:
        if not self.client:
            raise RuntimeError("Supabase is not configured")
        response = self.client.table("messages").insert({
            "conversation_id": conversation_id,
            "user_id": user_id,
            "role": role,
            "content": content,
        }).execute()
        self.client.table("conversations").update({"updated_at": "now()"}).eq("id", conversation_id).eq("user_id", user_id).execute()
        return response.data[0]
