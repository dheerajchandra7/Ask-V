from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.embeddings.embedding_model import create_embedding_model
from app.retriever.qdrant_retriever import QdrantRetriever
from app.retriever.tavily_retriever import TavilyRetriever
from app.retriever.hybrid_retriever import HybridRetriever
from app.chains.rag_chain import RagChain
from app.database.supabase import SupabaseService
from app.api.routes import chat, conversations, health


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    embeddings = create_embedding_model(
        settings.embedding_model,
        settings.embedding_batch_size,
        settings.embedding_device,
        settings.embedding_dimension,
    )
    qdrant = QdrantRetriever(
        settings.qdrant_url,
        settings.qdrant_api_key,
        settings.qdrant_collection_name,
        embeddings,
    )
    tavily = TavilyRetriever(settings.tavily_api_key)
    app.state.hybrid = HybridRetriever(
        qdrant,
        tavily,
        settings.qdrant_weight,
        settings.tavily_weight,
    )
    app.state.rag = RagChain(
        settings.groq_api_key,
        settings.llm_model,
        settings.llm_base_url,
    )
    app.state.supabase = SupabaseService(
        settings.supabase_url,
        settings.supabase_anon_key,
        settings.supabase_service_role_key,
    )
    yield


app = FastAPI(title="College RAG Assistant", lifespan=lifespan)
settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(chat.router, prefix="/api/v1")
app.include_router(conversations.router, prefix="/api/v1")
