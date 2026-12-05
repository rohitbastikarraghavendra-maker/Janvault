import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import {
  isLanguageServiceEnabled,
  LANGUAGE_NAMES_EN,
  MAX_RECORDING_SECONDS,
  transcribeAudio,
} from '../services/api';
import type { InputLanguage } from '../types/rti';

type RecorderState = 'idle' | 'recording' | 'transcribing';

interface VoiceInputButtonProps {
  language: InputLanguage;
  disabled?: boolean;
  onTranscript: (text: string) => void;
  onError: (message: string | null) => void;
}

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

function formatSeconds(total: number): string {
  return `0:${String(total).padStart(2, '0')}`;
}

/**
 * Records a short voice clip in the browser and sends it for transcription in the
 * selected language. The transcript is handed back so the citizen can review and edit it.
 */
export function VoiceInputButton({ language, disabled, onTranscript, onError }: VoiceInputButtonProps) {
  const [state, setState] = useState<RecorderState>('idle');
  const [elapsed, setElapsed] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const supported =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';
  const available = supported && isLanguageServiceEnabled;

  const cleanup = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  useEffect(() => cleanup, []);

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const startRecording = async () => {
    onError(null);
    if (!available) {
      onError(
        supported
          ? 'Voice input needs the backend language service. Run the FastAPI backend with SARVAM_API_KEY set.'
          : 'Voice recording is not supported in this browser. Please type your request instead.'
      );
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      onError('Microphone access was blocked. Allow microphone access in your browser and try again.');
      return;
    }

    streamRef.current = stream;
    const mimeType = pickMimeType();
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorderRef.current = recorder;

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };

    recorder.onstop = async () => {
      cleanup();
      const type = (recorder.mimeType || mimeType || 'audio/webm').split(';')[0];
      const audio = new Blob(chunks, { type });
      if (audio.size === 0) {
        setState('idle');
        onError('No audio was captured. Please try again.');
        return;
      }
      setState('transcribing');
      try {
        const result = await transcribeAudio(audio, language);
        const text = result.transcript.trim();
        if (!text) {
          onError(`We could not hear any words. Please speak clearly in ${LANGUAGE_NAMES_EN[language]} and try again.`);
        } else {
          onTranscript(text);
        }
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Voice transcription failed.');
      } finally {
        setState('idle');
      }
    };

    recorder.start();
    setElapsed(0);
    setState('recording');
    const startedAt = Date.now();
    timerRef.current = setInterval(() => {
      const seconds = Math.min(
        MAX_RECORDING_SECONDS,
        Math.floor((Date.now() - startedAt) / 1000)
      );
      setElapsed(seconds);
      if (seconds >= MAX_RECORDING_SECONDS) stopRecording();
    }, 250);
  };

  if (state === 'recording') {
    return (
      <button
        type="button"
        onClick={stopRecording}
        className="btn-secondary gap-1.5 border-red-300 dark:border-red-800 text-red-700 dark:text-red-300"
        aria-label="Stop recording"
      >
        <Square size={14} className="fill-current" />
        Stop
        <span className="tabular-nums text-xs font-medium">
          {formatSeconds(elapsed)} / {formatSeconds(MAX_RECORDING_SECONDS)}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void startRecording()}
      disabled={disabled || state === 'transcribing'}
      title={
        available
          ? `Speak your request in ${LANGUAGE_NAMES_EN[language]} (up to ${MAX_RECORDING_SECONDS} seconds)`
          : 'Voice input needs the backend language service'
      }
      className="btn-secondary gap-1.5"
    >
      {state === 'transcribing' ? (
        <>
          <Loader2 size={15} className="animate-spin" />
          Transcribing...
        </>
      ) : (
        <>
          <Mic size={15} />
          Speak
        </>
      )}
    </button>
  );
}
