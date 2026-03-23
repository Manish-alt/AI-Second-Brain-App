from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


# --- Notes ---

class NoteCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    content: str = Field(..., min_length=1)


class NoteUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=500)
    content: Optional[str] = Field(None, min_length=1)


class NoteResponse(BaseModel):
    id: str
    title: str
    content: str
    summary: Optional[str] = None
    source: str = "manual"
    created_at: str
    updated_at: str


# --- Chat ---

class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1)
    conversation_id: Optional[str] = None


class ChatResponse(BaseModel):
    response: str
    conversation_id: str
    sources: list[str] = []


class MessageResponse(BaseModel):
    id: str
    conversation_id: str
    role: str
    content: str
    created_at: str


class ConversationResponse(BaseModel):
    id: str
    title: Optional[str] = None
    created_at: str
    updated_at: str
    message_count: int = 0


# --- Voice ---

class VoiceResponse(BaseModel):
    transcript: str
    summary: str
    note_id: str
