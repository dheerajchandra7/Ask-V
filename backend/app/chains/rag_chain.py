from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_groq import ChatGroq

from app.chains.prompts import COLLEGE_ASSISTANT_SYSTEM_PROMPT


def build_context(results: list[dict]) -> str:
    blocks = []
    for index, item in enumerate(results, start=1):
        metadata = item.get("metadata", {})
        label = metadata.get("source") or metadata.get("url") or "Source"
        title = metadata.get("title")
        source_label = f"{label}"
        if title:
            source_label = f"{title} - {label}"
        blocks.append(f"[Source {index}: {source_label}]\n{item['content']}")
    return "\n\n".join(blocks) if blocks else "No verified retrieved context was available."


class RagChain:
    def __init__(self, api_key: str, model: str, base_url: str):
        self.llm = ChatGroq(
            groq_api_key=api_key,
            model=model,
            temperature=0.2,
            streaming=True,
        )

    async def stream(self, message: str, history: list[dict], results: list[dict]):
        context = build_context(results)
        messages = [SystemMessage(content=COLLEGE_ASSISTANT_SYSTEM_PROMPT)]
        for item in history[-12:]:
            if item["role"] == "user":
                messages.append(HumanMessage(content=item["content"]))
            elif item["role"] == "assistant":
                messages.append(AIMessage(content=item["content"]))
        messages.append(HumanMessage(content=f"Retrieved context:\n{context}\n\nStudent question:\n{message}"))
        async for chunk in self.llm.astream(messages):
            yield chunk.content or ""
