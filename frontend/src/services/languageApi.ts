import { detectLanguage } from '../engine/intentAnalyzer';
import type { InputLanguage, TranslationStatus } from '../types/rti';
import { storedTranslation, TRANSLATION_UNAVAILABLE_MESSAGE } from './demoTranslations';

/**
 * Voice transcription and translation (Sarvam AI), proxied through the FastAPI backend
 * so the SARVAM_API_KEY never reaches the browser.
 *
 * Enabled automatically in production mode (VITE_DEMO_MODE=false). In demo mode set
 * VITE_LANGUAGE_SERVICES=true and run the backend to use voice input and translation;
 * otherwise only the built-in example questions (stored translations) can be analyzed in Hindi or Kannada.
 */

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ||
  'http://localhost:8000';

export const isLanguageServiceEnabled =
  import.meta.env.VITE_DEMO_MODE === 'false' ||
  import.meta.env.VITE_LANGUAGE_SERVICES === 'true';

/** Sarvam's synchronous speech-to-text endpoint is meant for clips under 30 seconds. */
export const MAX_RECORDING_SECONDS = 30;

export const LANGUAGE_LABELS: Record<InputLanguage, string> = {
  en: 'English',
  hi: 'हिन्दी',
  kn: 'ಕನ್ನಡ',
};

export const LANGUAGE_NAMES_EN: Record<InputLanguage, string> = {
  en: 'English',
  hi: 'Hindi',
  kn: 'Kannada',
};

export interface TranscriptionResult {
  transcript: string;
  language: InputLanguage | null;
}

export interface PreparedQuestion {
  englishQuestion?: string;
  translationStatus: TranslationStatus;
  sourceLanguage: InputLanguage;
}

async function postJson<T>(path: string, body: unknown, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const raw = await res.text().catch(() => '');
      let message = `Language service error (HTTP ${res.status}).`;
      try {
        const parsed = JSON.parse(raw) as { detail?: string };
        if (parsed.detail) message = parsed.detail;
      } catch {
        if (raw) message = raw;
      }
      throw new Error(message);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('The language service took too long to respond. Please try again.');
    }
    if (err instanceof TypeError) {
      throw new Error('Could not reach the language service. Make sure the backend is running.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Transcribes a short voice recording in the citizen's chosen language. */
export async function transcribeAudio(
  audio: Blob,
  language: InputLanguage
): Promise<TranscriptionResult> {
  if (!isLanguageServiceEnabled) {
    throw new Error(
      'Voice input needs the backend language service. Run the FastAPI backend with SARVAM_API_KEY set.'
    );
  }
  const audioBase64 = await blobToBase64(audio);
  return postJson<TranscriptionResult>(
    '/api/language/transcribe',
    { audioBase64, mimeType: audio.type || 'audio/webm', language },
    45000
  );
}

/** Translates Hindi or Kannada text into English for analysis. */
export async function translateToEnglish(text: string, source: InputLanguage): Promise<string> {
  const result = await postJson<{ translatedText: string }>(
    '/api/language/translate',
    { text, source, target: 'en' },
    15000
  );
  return result.translatedText;
}

/** Sarvam's translate model accepts 2,000 characters per call; stay safely below. */
const TRANSLATE_CHUNK_CHARS = 1800;

function chunkByParagraph(text: string): string[] {
  const chunks: string[] = [];
  let current = '';
  for (const paragraph of text.split(/\n{2,}/)) {
    const candidate = current ? `${current}\n\n${paragraph}` : paragraph;
    if (candidate.length <= TRANSLATE_CHUNK_CHARS) {
      current = candidate;
      continue;
    }
    if (current) chunks.push(current);
    if (paragraph.length <= TRANSLATE_CHUNK_CHARS) {
      current = paragraph;
    } else {
      // A single very long paragraph: split on line breaks.
      let piece = '';
      for (const line of paragraph.split('\n')) {
        const next = piece ? `${piece}\n${line}` : line;
        if (next.length > TRANSLATE_CHUNK_CHARS && piece) {
          chunks.push(piece);
          piece = line;
        } else {
          piece = next;
        }
      }
      current = piece;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/**
 * Translates longer text such as a draft letter, paragraph by paragraph so the
 * numbered layout survives. Throws with a clear message if the service is off.
 */
export async function translateText(
  text: string,
  source: InputLanguage,
  target: InputLanguage
): Promise<string> {
  if (source === target) return text;
  if (!isLanguageServiceEnabled) {
    throw new Error(
      'Draft translation needs the backend language service. Run the FastAPI backend with SARVAM_API_KEY set.'
    );
  }
  const parts: string[] = [];
  for (const chunk of chunkByParagraph(text)) {
    const result = await postJson<{ translatedText: string }>(
      '/api/language/translate',
      { text: chunk, source, target },
      20000
    );
    parts.push(result.translatedText.trim());
  }
  return parts.join('\n\n');
}

/** Picks the language of the text from its script; Latin text is treated as English. */
export function scriptLanguage(text: string): InputLanguage {
  const detected = detectLanguage(text);
  if (detected === 'kn' || (detected === 'mixed' && /[ಀ-೿]/.test(text))) return 'kn';
  if (detected === 'hi' || detected === 'mixed') return 'hi';
  return 'en';
}

/**
 * Produces the English text used by the rules engine, which reads English only.
 * Sarvam translates Hindi and Kannada; the built-in examples also have stored translations.
 * Throws TRANSLATION_UNAVAILABLE_MESSAGE when a non-English question cannot be translated,
 * so it is never analyzed (and misrouted) in a language the engine does not read.
 */
export async function prepareEnglishQuestion(text: string): Promise<PreparedQuestion> {
  const sourceLanguage = scriptLanguage(text);
  if (sourceLanguage === 'en') {
    return { translationStatus: 'not_needed', sourceLanguage };
  }
  let englishQuestion: string | undefined;
  if (isLanguageServiceEnabled) {
    try {
      englishQuestion = (await translateToEnglish(text, sourceLanguage)).trim() || undefined;
    } catch {
      englishQuestion = undefined;
    }
  }
  englishQuestion = englishQuestion ?? storedTranslation(text);
  if (!englishQuestion) {
    throw new Error(TRANSLATION_UNAVAILABLE_MESSAGE);
  }
  return { englishQuestion, translationStatus: 'translated', sourceLanguage };
}
