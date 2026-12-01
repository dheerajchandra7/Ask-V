import asyncio

from app.retriever import tavily_retriever
from app.retriever.tavily_retriever import TavilyRetriever


def test_search_calls_configured_tavily_tool(monkeypatch):
    class FakeTool:
        def __init__(self):
            self.calls = []

        def invoke(self, payload):
            self.calls.append(payload)
            return {
                "results": [
                    {
                        "title": "College website",
                        "url": "https://example.edu",
                        "content": "Current college information.",
                        "score": 0.9,
                    }
                ]
            }

    fake_tool = FakeTool()
    monkeypatch.setattr(tavily_retriever, "TavilySearch", lambda **kwargs: fake_tool)

    retriever = TavilyRetriever("test-key")
    results = asyncio.run(retriever.search("college news"))

    assert fake_tool.calls == [{"query": "college news"}]
    assert results[0]["source"] == "web"
    assert results[0]["metadata"]["url"] == "https://example.edu"


def test_search_skips_when_key_is_missing(monkeypatch):
    def unexpected_tool_creation(**kwargs):
        raise AssertionError("Tavily should not initialize without a key")

    monkeypatch.setattr(tavily_retriever, "TavilySearch", unexpected_tool_creation)

    results = asyncio.run(TavilyRetriever("").search("college news"))

    assert results == []
