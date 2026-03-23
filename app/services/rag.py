"""RAG service using ChromaDB for vector storage and similarity search."""

import chromadb
import os
from typing import Optional

_chroma_client: Optional[chromadb.ClientAPI] = None
_collection = None

COLLECTION_NAME = "notes"


def _get_collection():
    """Get or create the ChromaDB collection."""
    global _chroma_client, _collection
    if _collection is None:
        data_dir = os.environ.get("DATA_DIR", ".")
        chroma_path = os.path.join(data_dir, "chroma_db")
        _chroma_client = chromadb.PersistentClient(path=chroma_path)
        _collection = _chroma_client.get_or_create_collection(
            name=COLLECTION_NAME,
            metadata={"hnsw:space": "cosine"},
        )
    return _collection


def add_note(note_id: str, content: str, metadata: Optional[dict] = None):
    """Add a note to the vector store."""
    collection = _get_collection()
    meta = metadata or {}
    # ChromaDB metadata values must be str, int, float, or bool
    clean_meta = {}
    for k, v in meta.items():
        if v is not None and isinstance(v, (str, int, float, bool)):
            clean_meta[k] = v
    collection.upsert(
        ids=[note_id],
        documents=[content],
        metadatas=[clean_meta] if clean_meta else None,
    )


def remove_note(note_id: str):
    """Remove a note from the vector store."""
    collection = _get_collection()
    try:
        collection.delete(ids=[note_id])
    except Exception:
        pass


def query_notes(query: str, n_results: int = 5) -> list[dict]:
    """Query the vector store for similar notes.

    Returns a list of dicts with 'id', 'document', 'distance' keys.
    """
    collection = _get_collection()
    if collection.count() == 0:
        return []

    results = collection.query(
        query_texts=[query],
        n_results=min(n_results, collection.count()),
    )

    matches = []
    if results and results["ids"] and results["ids"][0]:
        for i, doc_id in enumerate(results["ids"][0]):
            matches.append({
                "id": doc_id,
                "document": results["documents"][0][i] if results["documents"] else "",
                "distance": results["distances"][0][i] if results["distances"] else 0.0,
            })
    return matches
