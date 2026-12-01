import re
from typing import Iterable


def weighted_rrf(groups: list[list[dict]], weights: list[float], k: int = 60) -> list[dict]:
    fused: dict[str, dict] = {}

    for group_index, group in enumerate(groups):
        weight = weights[group_index]
        for rank, item in enumerate(group, start=1):
            key = item["metadata"].get("url") or item["metadata"].get("source") or item["content"][:160]
            key = re.sub(r"\s+", " ", key).strip().lower()
            fused.setdefault(key, {**item, "_rrf": 0.0})
            fused[key]["_rrf"] += weight / (k + rank)

    return sorted(fused.values(), key=lambda item: item["_rrf"], reverse=True)


class HybridRetriever:
    def __init__(self, qdrant, tavily, qdrant_weight: float = 0.5, tavily_weight: float = 0.5):
        self.qdrant = qdrant
        self.tavily = tavily
        self.qdrant_weight = qdrant_weight
        self.tavily_weight = tavily_weight

    async def retrieve(self, query: str, search_mode: str) -> list[dict]:
        college_results = await self.qdrant.search(query, k=3)
        if search_mode != "hybrid":
            return college_results

        web_results = await self.tavily.search(query)
        if not web_results:
            return college_results

        return weighted_rrf(
            [college_results, web_results],
            [self.qdrant_weight, self.tavily_weight],
        )
