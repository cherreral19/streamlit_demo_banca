import { useRef, useState, type KeyboardEvent, type ChangeEvent } from 'react';

type MicState = 'idle' | 'recording' | 'processing';

interface Props {
  onSend: (text: string) => void;
  onFileUpload: (file: File) => void;
  onVoiceRecord: (blob: Blob) => Promise<void>;
  onError?: (msg: string) => void;
  disabled?: boolean;
  placeholder?: string;
  filesCount?: number;
}

export function ChatInput({
  onSend,
  onFileUpload,
  onVoiceRecord,
  onError,
  disabled,
  placeholder,
  filesCount = 0,
}: Props) {
  const [text, setText] = useState('');
  const [micState, setMicState] = useState<MicState>('idle');
  const fileRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileUpload(file);
    e.target.value = '';
  };

  // ── Grabación de voz ──────────────────────────────────────────
  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      onError?.('Tu navegador no soporta grabación de audio.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Detectar mime type soportado
      const mimeType =
        ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/ogg'].find(
          (t) => MediaRecorder.isTypeSupported(t),
        ) ?? '';

      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        // Liberar micrófono inmediatamente
        stream.getTracks().forEach((t) => t.stop());

        const blob = new Blob(audioChunksRef.current, {
          type: mimeType || 'audio/webm',
        });
        setMicState('processing');
        try {
          await onVoiceRecord(blob);
        } finally {
          setMicState('idle');
        }
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setMicState('recording');
    } catch (err) {
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          onError?.('Permiso de micrófono denegado. Habilítalo en la configuración del navegador.');
        } else if (err.name === 'NotFoundError') {
          onError?.('No se encontró un micrófono en este dispositivo.');
        } else {
          onError?.('No se pudo acceder al micrófono: ' + err.message);
        }
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleMicClick = () => {
    if (micState === 'idle') {
      void startRecording();
    } else if (micState === 'recording') {
      stopRecording();
    }
    // processing: ignorar clics
  };

  // Botón de mic deshabilitado solo cuando procesa o cuando el padre deshabilita en idle
  const micDisabled = micState === 'processing' || (!!disabled && micState === 'idle');

  return (
    <div className="input-area">
      {/* Hidden file input */}
      <input
        ref={fileRef}
        type="file"
        accept=".xlsx,.xls"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      {/* Attachment button */}
      <button
        className="icon-btn"
        onClick={() => fileRef.current?.click()}
        title={filesCount >= 3 ? 'Límite de 3 archivos alcanzado' : 'Subir archivo Excel'}
        disabled={disabled || filesCount >= 3}
        aria-label="Adjuntar archivo Excel"
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66L9.41 17.41a2 2 0 0 1-2.83-2.83l8.49-8.48" />
        </svg>
      </button>

      {/* Text input */}
      <textarea
        ref={textareaRef}
        className="chat-textarea"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        onInput={handleInput}
        placeholder={placeholder ?? 'Escribe aquí...'}
        disabled={disabled}
        rows={1}
        aria-label="Mensaje"
      />

      {/* Mic button */}
      <button
        className={`icon-btn mic-btn mic-btn--${micState}`}
        onClick={handleMicClick}
        disabled={micDisabled}
        title={
          micState === 'recording'
            ? 'Detener grabación'
            : micState === 'processing'
              ? 'Procesando audio...'
              : 'Grabar mensaje de voz'
        }
        aria-label={
          micState === 'recording'
            ? 'Detener grabación'
            : micState === 'processing'
              ? 'Procesando audio'
              : 'Grabar mensaje de voz'
        }
      >
        {micState === 'processing' ? (
          <span className="mic-spinner" />
        ) : micState === 'recording' ? (
          /* Stop icon */
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <rect x="4" y="4" width="16" height="16" rx="2" />
          </svg>
        ) : (
          /* Mic icon */
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" y1="19" x2="12" y2="23" />
            <line x1="8" y1="23" x2="16" y2="23" />
          </svg>
        )}
      </button>

      {/* Send button */}
      <button
        className="send-btn"
        onClick={handleSend}
        disabled={!text.trim() || !!disabled}
        title="Enviar"
        aria-label="Enviar mensaje"
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line x1="22" y1="2" x2="11" y2="13" />
          <polygon points="22 2 15 22 11 13 2 9 22 2" />
        </svg>
      </button>
    </div>
  );
}
