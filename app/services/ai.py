"""AI service with OpenAI integration and fallback for when no API key is available."""

import os
import re
from typing import Optional

_openai_client = None


def _get_openai_client():
    global _openai_client
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        return None
    if _openai_client is None:
        from openai import OpenAI
        _openai_client = OpenAI(api_key=api_key)
    return _openai_client


def summarize_text(text: str) -> str:
    """Summarize text using OpenAI or fallback to extractive summary."""
    client = _get_openai_client()
    if client:
        try:
            response = client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[
                    {"role": "system", "content": "Summarize the following text concisely in 1-3 sentences."},
                    {"role": "user", "content": text},
                ],
                max_tokens=200,
                temperature=0.3,
            )
            return response.choices[0].message.content or _extractive_summary(text)
        except Exception:
            return _extractive_summary(text)
    return _extractive_summary(text)


def chat_with_context(
    user_message: str,
    context_notes: list[str],
    conversation_history: list[dict],
) -> str:
    """Generate a chat response using OpenAI or fallback."""
    client = _get_openai_client()

    context_block = ""
    if context_notes:
        context_block = "Here are relevant notes from the user's knowledge base:\n\n"
        for i, note in enumerate(context_notes, 1):
            context_block += f"[Note {i}]: {note}\n\n"

    system_prompt = (
        "You are a helpful personal knowledge assistant. "
        "You help the user chat with their notes and answer questions based on their personal knowledge base. "
        "Be concise, helpful, and reference the user's notes when relevant.\n\n"
    )
    if context_block:
        system_prompt += context_block

    if client:
        try:
            messages = [{"role": "system", "content": system_prompt}]
            # Add conversation history for context (last 10 messages)
            for msg in conversation_history[-10:]:
                messages.append({"role": msg["role"], "content": msg["content"]})
            messages.append({"role": "user", "content": user_message})

            response = client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=messages,
                max_tokens=1000,
                temperature=0.7,
            )
            return response.choices[0].message.content or _fallback_chat(user_message, context_notes)
        except Exception:
            return _fallback_chat(user_message, context_notes)
    return _fallback_chat(user_message, context_notes)


def transcribe_audio(audio_bytes: bytes, filename: str) -> str:
    """Transcribe audio using OpenAI Whisper or return a placeholder."""
    client = _get_openai_client()
    if client:
        try:
            import io
            audio_file = io.BytesIO(audio_bytes)
            audio_file.name = filename
            response = client.audio.transcriptions.create(
                model="whisper-1",
                file=audio_file,
            )
            return response.text
        except Exception:
            return _fallback_transcription()
    return _fallback_transcription()


def _extractive_summary(text: str) -> str:
    """Simple extractive summarization - takes the first 2 sentences."""
    sentences = re.split(r'(?<=[.!?])\s+', text.strip())
    if len(sentences) <= 2:
        return text.strip()
    return " ".join(sentences[:2])


def _fallback_chat(user_message: str, context_notes: list[str]) -> str:
    """Fallback chat when no OpenAI key is available."""
    if not context_notes:
        return (
            "I found no relevant notes in your knowledge base for this query. "
            "Try adding some notes first, then ask me questions about them! "
            "(Tip: Set the OPENAI_API_KEY environment variable for AI-powered responses.)"
        )

    response = "Based on your notes, here's what I found:\n\n"
    for i, note in enumerate(context_notes, 1):
        # Show a snippet of each relevant note
        snippet = note[:200] + "..." if len(note) > 200 else note
        response += f"**Note {i}:** {snippet}\n\n"
    response += "(Tip: Set the OPENAI_API_KEY environment variable for AI-powered conversational responses.)"
    return response


def _fallback_transcription() -> str:
    """Fallback when no transcription service is available."""
    return (
        "[Voice transcription requires an OpenAI API key. "
        "Please set the OPENAI_API_KEY environment variable to enable voice-to-text.]"
    )
