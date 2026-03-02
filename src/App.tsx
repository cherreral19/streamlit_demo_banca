import { useState, useEffect, useCallback } from 'react';
import type { Message, ChartData, TableData, UploadedFileInfo } from './types';
import { createSession, generateChart, uploadFile, sendMessage, transcribeAudio } from './api/client';
import { ChatHeader } from './components/ChatHeader';
import { WelcomeScreen } from './components/WelcomeScreen';
import { MessageList } from './components/MessageList';
import { ChatInput } from './components/ChatInput';

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function App() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFileInfo[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Create session on mount
  useEffect(() => {
    createSession()
      .then(setSessionId)
      .catch(() =>
        setError(
          'No se pudo conectar con el servidor. Verifica que el backend esté corriendo en http://localhost:8000',
        ),
      );
  }, []);

  const addAssistantMessage = useCallback(
    (content: string, chart?: ChartData, table?: TableData) => {
      setMessages((prev) => [
        ...prev,
        { id: uid(), role: 'assistant', content, chart, table, timestamp: new Date() },
      ]);
    },
    [],
  );

  const handleSend = useCallback(
    async (text: string) => {
      if (!sessionId || isLoading) return;
      setError(null);

      // Add user message
      setMessages((prev) => [
        ...prev,
        { id: uid(), role: 'user', content: text, timestamp: new Date() },
      ]);
      setIsLoading(true);

      try {
        const data = await sendMessage(sessionId, text);
        addAssistantMessage(
          data.response,
          data.chart as ChartData | undefined,
          data.table as TableData | undefined,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al obtener respuesta');
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId, isLoading, addAssistantMessage],
  );

  const handleFileUpload = useCallback(
    async (file: File) => {
      if (!sessionId) return;
      setError(null);
      setIsLoading(true);

      try {
        const data = await uploadFile(sessionId, file);
        setUploadedFiles(data.uploaded_files);
        const totalRows = data.total_rows;
        const filesCount = data.files_count;
        const remaining = 3 - filesCount;
        const rowsRemaining = 300 - totalRows;
        const extraInfo =
          remaining > 0
            ? `\nPuedes cargar ${remaining} archivo${remaining > 1 ? 's' : ''} más (${rowsRemaining} registros disponibles).`
            : '\nLímite de 3 archivos alcanzado.';
        addAssistantMessage(
          `Archivo **${file.name}** cargado correctamente ✅\n${data.rows.toLocaleString()} transacciones encontradas (total acumulado: ${totalRows.toLocaleString()}).${extraInfo} ¿En qué puedo ayudarte?`,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al subir el archivo');
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId, addAssistantMessage],
  );

  const handleGenerateChart = useCallback(
    async (messageId: string, table: TableData) => {
      if (!sessionId) return;
      try {
        const chart = await generateChart(sessionId, table);
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, chart } : m)),
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al generar gráfica');
      }
    },
    [sessionId],
  );

  const handleVoiceRecord = useCallback(
    async (blob: Blob) => {
      if (!sessionId) return;
      setError(null);
      setIsLoading(true);
      try {
        // Paso 1: transcribir audio
        const text = await transcribeAudio(sessionId, blob);
        // Paso 2: mostrar mensaje del usuario con el texto transcrito
        setMessages((prev) => [
          ...prev,
          { id: uid(), role: 'user', content: text, timestamp: new Date() },
        ]);
        // Paso 3: enviar al agente y mostrar respuesta
        const data = await sendMessage(sessionId, text);
        addAssistantMessage(
          data.response,
          data.chart as ChartData | undefined,
          data.table as TableData | undefined,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al procesar el audio');
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId, addAssistantMessage],
  );

  const handleBack = useCallback(() => {
    setMessages([]);
    setUploadedFiles([]);
    setError(null);
    // Crear una nueva sesión limpia
    createSession()
      .then(setSessionId)
      .catch(() => setError('No se pudo crear una nueva sesión.'));
  }, []);

  const showWelcome = messages.length === 0 && !isLoading && uploadedFiles.length === 0;

  return (
    <div className="chat-shell">
      <ChatHeader onBack={showWelcome ? undefined : handleBack} />

      {/* File badges */}
      {uploadedFiles.length > 0 && (
        <div className="file-badge-list">
          {uploadedFiles.map((f) => (
            <div key={f.name} className="file-badge">
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
              <span>
                {f.name} &nbsp;·&nbsp; {f.rows.toLocaleString()} reg.
              </span>
            </div>
          ))}
          <div className="file-badge file-badge--summary">
            <span>
              {uploadedFiles.length}/3 archivos &nbsp;·&nbsp;{' '}
              {uploadedFiles.reduce((s, f) => s + f.rows, 0).toLocaleString()}/300 registros
            </span>
          </div>
        </div>
      )}

      {/* Error */}
      {error && <div className="error-banner">{error}</div>}

      {/* Content */}
      {showWelcome ? (
        <WelcomeScreen onQuickAction={handleSend} />
      ) : (
        <MessageList messages={messages} isLoading={isLoading} onGenerateChart={handleGenerateChart} />
      )}

      {/* Input */}
      <ChatInput
        onSend={handleSend}
        onFileUpload={handleFileUpload}
        onVoiceRecord={handleVoiceRecord}
        onError={setError}
        disabled={isLoading || !sessionId}
        filesCount={uploadedFiles.length}
        placeholder={
          uploadedFiles.length > 0
            ? 'Pregunta sobre tus transacciones...'
            : 'Sube un Excel 📎 o escribe aquí...'
        }
      />
    </div>
  );
}

export default App;
