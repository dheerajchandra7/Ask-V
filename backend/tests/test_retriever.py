import asyncio

from app.retriever.hybrid_retriever import HybridRetriever, weighted_rrf


def test_weighted_rrf_combines_sources():
    college = [{"content": "Admission process", "metadata": {"source": "admissions.pdf"}, "source": "college"}]
    web = [{"content": "Scholarships", "metadata": {"url": "https://example.edu"}, "source": "web"}]

    fused = weighted_rrf([college, web], [0.5, 0.5])

    assert len(fused) == 2
    assert all(item["_rrf"] > 0 for item in fused)


def test_tavily_runs_only_in_hybrid_mode():
    class FakeQdrant:
        async def search(self, query, k):
            return [{"content": "College chunk", "metadata": {}, "source": "college"}]

    class FakeTavily:
        calls = 0

        async def search(self, query):
            self.calls += 1
            return [{"content": "Web result", "metadata": {"url": "https://example.com"}, "source": "web"}]

    tavily = FakeTavily()
    retriever = HybridRetriever(FakeQdrant(), tavily)

    college_results = asyncio.run(retriever.retrieve("question", "college"))
    assert len(college_results) == 1
    assert tavily.calls == 0

    hybrid_results = asyncio.run(retriever.retrieve("question", "hybrid"))
    assert len(hybrid_results) == 2
    assert tavily.calls == 1
