"""Voice input API endpoint - receives audio, transcribes, summarizes, stores as note."""

import uuid
from fastapi import APIRouter, UploadFile, File

from app.database import get_db
from app.schemas import VoiceResponse
from app.services.ai import transcribe_audio, summarize_text
from app.services.rag import add_note

router = APIRouter(prefix="/voice", tags=["voice"])


@router.post("", response_model=VoiceResponse)
async def process_voice(audio: UploadFile = File(...)):
    """Process voice input: transcribe → summarize → store as note."""
    audio_bytes = await audio.read()
    filename = audio.filename or "audio.wav"

    # Transcribe audio
    transcript = transcribe_audio(audio_bytes, filename)

    # Summarize the transcript
    summary = summarize_text(transcript)

    # Store as a note
    note_id = str(uuid.uuid4())
    title = f"Voice Note: {summary[:80]}" if len(summary) > 80 else f"Voice Note: {summary}"

    with get_db() as db:
        db.execute(
            "INSERT INTO notes (id, title, content, summary, source) VALUES (?, ?, ?, ?, ?)",
            (note_id, title, transcript, summary, "voice"),
        )

    # Index in vector store for RAG
    add_note(note_id, f"{title}\n\n{transcript}", {"title": title, "source": "voice"})

    return VoiceResponse(
        transcript=transcript,
        summary=summary,
        note_id=note_id,
    )
