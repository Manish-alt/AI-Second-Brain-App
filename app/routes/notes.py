"""Notes CRUD API endpoints."""

import uuid
from fastapi import APIRouter, HTTPException

from app.database import get_db
from app.schemas import NoteCreate, NoteUpdate, NoteResponse
from app.services.rag import add_note, remove_note
from app.services.ai import summarize_text

router = APIRouter(prefix="/notes", tags=["notes"])


@router.post("", response_model=NoteResponse, status_code=201)
async def create_note(note: NoteCreate):
    """Create a new note and index it for RAG."""
    note_id = str(uuid.uuid4())
    summary = summarize_text(note.content)

    with get_db() as db:
        db.execute(
            "INSERT INTO notes (id, title, content, summary, source) VALUES (?, ?, ?, ?, ?)",
            (note_id, note.title, note.content, summary, "manual"),
        )
        row = db.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()

    # Index in vector store
    add_note(note_id, f"{note.title}\n\n{note.content}", {"title": note.title, "source": "manual"})

    return _row_to_note(row)


@router.get("", response_model=list[NoteResponse])
async def list_notes():
    """List all notes."""
    with get_db() as db:
        rows = db.execute("SELECT * FROM notes ORDER BY created_at DESC").fetchall()
    return [_row_to_note(row) for row in rows]


@router.get("/{note_id}", response_model=NoteResponse)
async def get_note(note_id: str):
    """Get a single note by ID."""
    with get_db() as db:
        row = db.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Note not found")
    return _row_to_note(row)


@router.put("/{note_id}", response_model=NoteResponse)
async def update_note(note_id: str, note: NoteUpdate):
    """Update a note."""
    with get_db() as db:
        existing = db.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Note not found")

        title = note.title if note.title is not None else existing["title"]
        content = note.content if note.content is not None else existing["content"]
        summary = summarize_text(content) if note.content is not None else existing["summary"]

        db.execute(
            "UPDATE notes SET title = ?, content = ?, summary = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (title, content, summary, note_id),
        )
        row = db.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()

    # Re-index in vector store
    add_note(note_id, f"{title}\n\n{content}", {"title": title, "source": row["source"]})

    return _row_to_note(row)


@router.delete("/{note_id}", status_code=204)
async def delete_note(note_id: str):
    """Delete a note."""
    with get_db() as db:
        existing = db.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Note not found")
        db.execute("DELETE FROM notes WHERE id = ?", (note_id,))

    # Remove from vector store
    remove_note(note_id)


def _row_to_note(row) -> dict:
    return {
        "id": row["id"],
        "title": row["title"],
        "content": row["content"],
        "summary": row["summary"],
        "source": row["source"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }
