from app.embeddings import embedding_model


def test_query_instruction_matches_ingestion_format(monkeypatch):
    monkeypatch.setattr(
        embedding_model,
        "HuggingFaceEmbeddings",
        lambda **kwargs: kwargs,
    )

    config = embedding_model.create_embedding_model()

    assert config["query_encode_kwargs"]["prompt"] == (
        "Instruct: Given a question, retrieve relevant passages that answer the question.\n"
        "Query:"
    )
    assert "prompt" not in config["encode_kwargs"]
    assert config["encode_kwargs"]["truncate_dim"] == 1024
    assert config["query_encode_kwargs"]["truncate_dim"] == 1024
