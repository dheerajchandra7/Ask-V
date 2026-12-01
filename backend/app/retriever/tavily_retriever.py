import asyncio
import logging
from typing import Any

from langchain_tavily import TavilySearch

logger = logging.getLogger(__name__)


class TavilyRetriever:
    def __init__(self, api_key: str):
        self.tool = (
            TavilySearch(
                tavily_api_key=api_key.strip(),
                max_results=5,
                include_answer=False,
                include_raw_content=False,
            )
            if api_key and api_key.strip()
            else None
        )

    async def search(self, query: str) -> list[dict[str, Any]]:
        if self.tool is None:
            logger.info("Tavily search skipped: no API key is configured")
            return []
        try:
            logger.info("Tavily search started")
            response = await asyncio.to_thread(self.tool.invoke, {"query": query})
        except Exception:
            logger.exception("Tavily search failed; continuing with college results")
            return []

        if isinstance(response, dict) and response.get("error"):
            logger.error("Tavily search returned an error: %s", response["error"])
            return []
        if isinstance(response, list):
            raw_results = response
        elif isinstance(response, dict):
            raw_results = response.get("results", [])
        else:
            raw_results = []

        results = [
            {
                "content": item.get("content", ""),
                "metadata": {
                    "title": item.get("title", ""),
                    "url": item.get("url", ""),
                },
                "source": "web",
                "tavily_score": float(item.get("score", 1.0)),
            }
            for item in raw_results
            if item.get("url") and item.get("content")
        ]
        logger.info("Tavily search completed: results=%d", len(results))
        return results
