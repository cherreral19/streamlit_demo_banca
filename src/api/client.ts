import type { ChartData, ChatApiResponse, TableData, UploadResponse } from '../types';

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8000';

export async function createSession(): Promise<string> {
  const res = await fetch(`${BASE_URL}/sessions`, { method: 'POST' });
  if (!res.ok) throw new Error('Error al crear sesión');
  const data = (await res.json()) as { session_id: string };
  return data.session_id;
}

export async function uploadFile(
  sessionId: string,
  file: File,
): Promise<UploadResponse> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${BASE_URL}/sessions/${sessionId}/upload`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    const err = (await res.json()) as { detail?: string };
    throw new Error(err.detail ?? 'Error al subir archivo');
  }
  return res.json() as Promise<UploadResponse>;
}

export async function sendMessage(
  sessionId: string,
  message: string,
): Promise<ChatApiResponse> {
  const res = await fetch(`${BASE_URL}/sessions/${sessionId}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  });
  if (!res.ok) {
    const err = (await res.json()) as { detail?: string };
    throw new Error(err.detail ?? 'Error al enviar mensaje');
  }
  return res.json() as Promise<ChatApiResponse>;
}

export async function transcribeAudio(sessionId: string, blob: Blob): Promise<string> {
  const form = new FormData();
  form.append('audio', blob, 'audio.webm');
  const res = await fetch(`${BASE_URL}/sessions/${sessionId}/transcribe`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    const err = (await res.json()) as { detail?: string };
    throw new Error(err.detail ?? 'Error al transcribir el audio');
  }
  const data = (await res.json()) as { text: string };
  return data.text;
}

export async function generateChart(sessionId: string, table: TableData): Promise<ChartData> {
  const res = await fetch(`${BASE_URL}/sessions/${sessionId}/generate-chart`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ columns: table.columns, records: table.records }),
  });
  if (!res.ok) {
    const err = (await res.json()) as { detail?: string };
    throw new Error(err.detail ?? 'Error al generar gráfica');
  }
  return res.json() as Promise<ChartData>;
}
