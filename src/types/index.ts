export interface Note {
  id: string;
  title: string;
  content: string;
  summary: string | null;
  source: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface Conversation {
  id: string;
  title: string | null;
  created_at: string;
  updated_at: string;
  message_count: number;
}

export interface ChatResponse {
  response: string;
  conversation_id: string;
  sources: string[];
}

export interface VoiceResponse {
  transcript: string;
  summary: string;
  note_id: string;
}
