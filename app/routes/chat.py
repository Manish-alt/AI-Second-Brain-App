"""Chat API endpoints with RAG and conversation memory."""

import uuid
from fastapi import APIRouter

from app.database import get_db
from app.schemas import (
    ChatRequest,
    ChatResponse,
    ConversationResponse,
    MessageResponse,
)
from app.services.rag import query_notes
from app.services.ai import chat_with_context

router = APIRouter(prefix="/chat", tags=["chat"])


@router.post("", response_model=ChatResponse)
async def send_message(request: ChatRequest):
    """Send a message and get an AI response with RAG context."""
    conversation_id = request.conversation_id

    # Create new conversation if needed
    if not conversation_id:
        conversation_id = str(uuid.uuid4())
        with get_db() as db:
            db.execute(
                "INSERT INTO conversations (id, title) VALUES (?, ?)",
                (conversation_id, request.message[:100]),
            )

    # Get conversation history for memory/context
    conversation_history = []
    with get_db() as db:
        rows = db.execute(
            "SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
            (conversation_id,),
        ).fetchall()
        conversation_history = [{"role": row["role"], "content": row["content"]} for row in rows]

    # RAG: Query relevant notes
    rag_results = query_notes(request.message, n_results=3)
    context_notes = [r["document"] for r in rag_results if r["distance"] < 1.5]
    source_ids = [r["id"] for r in rag_results if r["distance"] < 1.5]

    # Generate response
    ai_response = chat_with_context(request.message, context_notes, conversation_history)

    # Store messages
    user_msg_id = str(uuid.uuid4())
    assistant_msg_id = str(uuid.uuid4())

    with get_db() as db:
        db.execute(
            "INSERT INTO messages (id, conversation_id, role, content) VALUES (?, ?, ?, ?)",
            (user_msg_id, conversation_id, "user", request.message),
        )
        db.execute(
            "INSERT INTO messages (id, conversation_id, role, content) VALUES (?, ?, ?, ?)",
            (assistant_msg_id, conversation_id, "assistant", ai_response),
        )
        db.execute(
            "UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (conversation_id,),
        )

    return ChatResponse(
        response=ai_response,
        conversation_id=conversation_id,
        sources=source_ids,
    )


@router.get("/conversations", response_model=list[ConversationResponse])
async def list_conversations():
    """List all conversations."""
    with get_db() as db:
        rows = db.execute("""
            SELECT c.*, COUNT(m.id) as message_count
            FROM conversations c
            LEFT JOIN messages m ON c.id = m.conversation_id
            GROUP BY c.id
            ORDER BY c.updated_at DESC
        """).fetchall()

    return [
        {
            "id": row["id"],
            "title": row["title"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
            "message_count": row["message_count"],
        }
        for row in rows
    ]


@router.get("/conversations/{conversation_id}/messages", response_model=list[MessageResponse])
async def get_conversation_messages(conversation_id: str):
    """Get all messages in a conversation."""
    with get_db() as db:
        rows = db.execute(
            "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
            (conversation_id,),
        ).fetchall()

    return [
        {
            "id": row["id"],
            "conversation_id": row["conversation_id"],
            "role": row["role"],
            "content": row["content"],
            "created_at": row["created_at"],
        }
        for row in rows
    ]


@router.delete("/conversations/{conversation_id}", status_code=204)
async def delete_conversation(conversation_id: str):
    """Delete a conversation and all its messages."""
    with get_db() as db:
        db.execute("DELETE FROM messages WHERE conversation_id = ?", (conversation_id,))
        db.execute("DELETE FROM conversations WHERE id = ?", (conversation_id,))
