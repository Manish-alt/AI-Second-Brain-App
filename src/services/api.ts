import { Note, ChatResponse, ChatMessage, Conversation, VoiceResponse } from '../types';

// ============================================================
// CONFIGURE YOUR BACKEND URL HERE
// ============================================================
// For Android emulator:  'http://10.0.2.2:8000/api'
// For iOS simulator:     'http://localhost:8000/api'
// For physical device:   'http://<YOUR_COMPUTER_IP>:8000/api'
// For deployed backend:  'https://<your-deployed-url>/api'
// ============================================================
const API_BASE = 'http://10.0.2.2:8000/api';

function getBaseUrl(): string {
  return API_BASE;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const url = `${getBaseUrl()}${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`API Error ${response.status}: ${errorBody}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

// --- Notes API ---

export async function createNote(title: string, content: string): Promise<Note> {
  return request<Note>('/notes', {
    method: 'POST',
    body: JSON.stringify({ title, content }),
  });
}

export async function listNotes(): Promise<Note[]> {
  return request<Note[]>('/notes');
}

export async function getNote(noteId: string): Promise<Note> {
  return request<Note>(`/notes/${noteId}`);
}

export async function updateNote(noteId: string, data: { title?: string; content?: string }): Promise<Note> {
  return request<Note>(`/notes/${noteId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteNote(noteId: string): Promise<void> {
  return request<void>(`/notes/${noteId}`, {
    method: 'DELETE',
  });
}

// --- Chat API ---

export async function sendMessage(message: string, conversationId?: string): Promise<ChatResponse> {
  return request<ChatResponse>('/chat', {
    method: 'POST',
    body: JSON.stringify({ message, conversation_id: conversationId }),
  });
}

export async function listConversations(): Promise<Conversation[]> {
  return request<Conversation[]>('/chat/conversations');
}

export async function getConversationMessages(conversationId: string): Promise<ChatMessage[]> {
  return request<ChatMessage[]>(`/chat/conversations/${conversationId}/messages`);
}

export async function deleteConversation(conversationId: string): Promise<void> {
  return request<void>(`/chat/conversations/${conversationId}`, {
    method: 'DELETE',
  });
}

// --- Voice API ---

export async function uploadVoice(audioUri: string, filename: string): Promise<VoiceResponse> {
  const url = `${getBaseUrl()}/voice`;

  const formData = new FormData();
  formData.append('audio', {
    uri: audioUri,
    name: filename,
    type: 'audio/wav',
  } as any);

  const response = await fetch(url, {
    method: 'POST',
    body: formData,
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`API Error ${response.status}: ${errorBody}`);
  }

  return response.json();
}
