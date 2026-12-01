from langchain_huggingface import HuggingFaceEmbeddings

QUERY_INSTRUCTION = "Given a question, retrieve relevant passages that answer the question."


def create_embedding_model(
    model_name: str = "Qwen/Qwen3-Embedding-0.6B",
    batch_size: int = 8,
    device: str = "cpu",
    dimension: int = 1024,
) -> HuggingFaceEmbeddings:
    """Create the shared college document embedding implementation."""
    return HuggingFaceEmbeddings(
        model_name=model_name,
        model_kwargs={"device": device},
        encode_kwargs={
            "normalize_embeddings": True,
            "batch_size": batch_size,
            "truncate_dim": dimension,
        },
        query_encode_kwargs={
            "normalize_embeddings": True,
            "batch_size": batch_size,
            "truncate_dim": dimension,
            "prompt": f"Instruct: {QUERY_INSTRUCTION}\nQuery:",
        },
    )
