import asyncio
import time
from typing import Any

from qdrant_client import QdrantClient
from langchain_qdrant import QdrantVectorStore


class QdrantRetriever:
    def __init__(self, url: str, api_key: str, collection_name: str, embeddings: Any):
        self.client = QdrantClient(url=url, api_key=api_key)
        self.vectorstore = QdrantVectorStore(
            client=self.client,
            collection_name=collection_name,
            embedding=embeddings,
            vector_name="dense",
        )

    async def search(self, query: str, k: int = 3) -> list[dict[str, Any]]:
        started = time.perf_counter()
        results = await asyncio.to_thread(
            self.vectorstore.similarity_search_with_score,
            query,
            k=k,
        )
        elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
        items = [
            {
                "content": document.page_content,
                "metadata": dict(document.metadata),
                "qdrant_score": float(score),
                "source": "college",
            }
            for document, score in results
        ]
        print(
            f"qdrant_retrieval latency_ms={elapsed_ms} "
            f"chunks={len(items)} "
            f"results={[(item['qdrant_score'], item['metadata'].get('source'), item['metadata'].get('page')) for item in items]}"
        )
        return items
