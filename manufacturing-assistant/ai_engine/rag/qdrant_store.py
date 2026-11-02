
from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance,
    VectorParams,
    PointStruct,
    Filter,
    FieldCondition,
    MatchValue,
    MatchAny
)
from .embeddings import generate_embedding


# Qdrant connection
QDRANT_URL = "http://localhost:6333"

client = QdrantClient(
    url=QDRANT_URL
)


# Collection configuration
COLLECTION_NAME = "machine_manuals"
VECTOR_SIZE = 768


def get_qdrant_client():
    """
    Return the Qdrant client connection.
    """
    return client


def create_collection():
    """
    Create the Qdrant collection if it does not already exist.
    """

    existing_collections = client.get_collections().collections

    collection_names = [
        collection.name
        for collection in existing_collections
    ]

    if COLLECTION_NAME not in collection_names:

        client.create_collection(
            collection_name=COLLECTION_NAME,
            vectors_config=VectorParams(
                size=VECTOR_SIZE,
                distance=Distance.COSINE
            )
        )

        print("Qdrant collection created successfully!")

    else:
        print("Qdrant collection already exists.")


def store_chunks(chunks: list, embeddings: list = None):
    """
    Store document chunks and their embeddings in Qdrant.
    If embeddings list is not supplied, generates embeddings per chunk.
    """

    if embeddings is not None and len(chunks) != len(embeddings):
        raise ValueError(
            "Number of chunks must match number of embeddings."
        )

    points = []

    for index, chunk in enumerate(chunks):
        if embeddings is not None:
            embedding = embeddings[index]
        else:
            embedding = generate_embedding(chunk["content"])

        point = PointStruct(
            id=chunk["chunk_id"],
            vector=embedding,
            payload=chunk
        )

        points.append(point)

    if points:
        client.upsert(
            collection_name=COLLECTION_NAME,
            points=points
        )

    print(f"Successfully stored {len(points)} chunks in Qdrant.")


class ChunkResult(dict):
    """
    Dictionary representation of a chunk that also supports .payload and .score attribute access.
    """
    def __init__(self, data):
        super().__init__(data)
        self.score = data.get("score")
        self.payload = data


def search_chunks(
    query=None,
    machine_id: str = None,
    limit: int = 3,
    manual_id=None,
    query_embedding: list[float] = None
):
    """
    Search Qdrant for the most relevant manual chunks.
    Supports either a query string or a precomputed query_embedding.
    Enforces machine_id and optional manual_id filtering.
    """

    if query_embedding is None:
        if isinstance(query, (list, tuple)):
            query_embedding = query
        elif isinstance(query, str) and query.strip():
            query_embedding = generate_embedding(query)
        else:
            raise ValueError("Either query string or query_embedding is required for retrieval.")

    conditions = []

    if machine_id:
        conditions.append(
            FieldCondition(
                key="machine_id",
                match=MatchValue(value=machine_id)
            )
        )

    if manual_id:
        if isinstance(manual_id, (list, tuple, set)):
            conditions.append(
                FieldCondition(
                    key="manual_id",
                    match=MatchAny(any=list(manual_id))
                )
            )
        elif isinstance(manual_id, str) and manual_id.strip():
            conditions.append(
                FieldCondition(
                    key="manual_id",
                    match=MatchValue(value=manual_id.strip())
                )
            )

    query_filter = Filter(must=conditions) if conditions else None

    results = client.query_points(
        collection_name=COLLECTION_NAME,
        query=query_embedding,
        query_filter=query_filter,
        limit=limit,
        with_payload=True
    ).points

    formatted = []
    for point in results:
        payload = point.payload or {}
        chunk_data = {
            "chunk_id": str(point.id),
            "score": point.score,
            "content": payload.get("content", ""),
            "machine_id": payload.get("machine_id"),
            "manual_id": payload.get("manual_id"),
            "section_path": payload.get("section_path") or payload.get("title", ""),
            "title": payload.get("title") or payload.get("section_path", ""),
            "page_number": payload.get("page_number", 1),
            "level": payload.get("level"),
            "parent_path": payload.get("parent_path"),
            "section_number": payload.get("section_number"),
        }
        formatted.append(ChunkResult(chunk_data))

    return formatted


def recreate_collection(force: bool = False):
    """
    Delete and recreate the Qdrant collection.
    Requires force=True to prevent accidental data loss.
    """

    if not force:
        print("recreate_collection() requires force=True to delete collection. Aborting to protect existing vectors.")
        return

    existing_collections = [c.name for c in client.get_collections().collections]
    if COLLECTION_NAME in existing_collections:
        client.delete_collection(COLLECTION_NAME)
        print("Old collection deleted.")

    create_collection()

