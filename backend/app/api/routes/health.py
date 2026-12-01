from fastapi import APIRouter

from app.config import get_settings

router = APIRouter()


@router.get("/health")
async def health():
    settings = get_settings()
    return {
        "status": "ok",
        "dependency_check": "configuration_only",
        "dependencies": {
            "qdrant": (
                "configured"
                if settings.qdrant_url and settings.qdrant_api_key and settings.qdrant_collection_name
                else "not_configured"
            ),
            "groq": (
                "configured"
                if settings.groq_api_key and settings.llm_model and settings.llm_base_url
                else "not_configured"
            ),
            "supabase": (
                "configured"
                if settings.supabase_url
                and settings.supabase_anon_key
                and settings.supabase_service_role_key
                else "not_configured"
            ),
            "tavily": "configured" if settings.tavily_api_key else "not_configured",
        },
    }
