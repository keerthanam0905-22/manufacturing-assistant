import os
from dotenv import load_dotenv

load_dotenv()

# Select the embedding provider
EMBEDDING_PROVIDER = os.getenv(
    "EMBEDDING_PROVIDER",
    "ollama"
)

# Ollama configuration
OLLAMA_EMBEDDING_MODEL = os.getenv(
    "OLLAMA_EMBEDDING_MODEL",
    "nomic-embed-text"
)

# OpenAI configuration
OPENAI_EMBEDDING_MODEL = os.getenv(
    "OPENAI_EMBEDDING_MODEL",
    "text-embedding-3-small"
)
import json
import urllib.request


def generate_ollama_embedding(text: str) -> list[float]:
    """
    Generate an embedding for one text using Ollama.
    """

    url = "http://localhost:11434/api/embeddings"

    payload = {
        "model": OLLAMA_EMBEDDING_MODEL,
        "prompt": text
    }

    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST"
    )

    with urllib.request.urlopen(request) as response:
        result = json.loads(response.read().decode("utf-8"))

    return result["embedding"]
from openai import OpenAI


def generate_openai_embedding(text: str) -> list[float]:
    """
    Generate an embedding using OpenAI.
    """

    client = OpenAI()

    response = client.embeddings.create(
        model=OPENAI_EMBEDDING_MODEL,
        input=text
    )

    return response.data[0].embedding
def generate_embedding(text: str) -> list[float]:
    """
    Generate an embedding using the configured provider.
    """

    if EMBEDDING_PROVIDER == "ollama":
        return generate_ollama_embedding(text)

    elif EMBEDDING_PROVIDER == "openai":
        return generate_openai_embedding(text)

    else:
        raise ValueError(
            f"Unsupported embedding provider: {EMBEDDING_PROVIDER}"
        )