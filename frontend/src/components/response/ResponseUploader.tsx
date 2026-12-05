import { useRef, useState, type ChangeEvent } from 'react';
import { FileSearch, FileUp, Loader2 } from 'lucide-react';
import { extractPdfText, PdfTextError } from '../../services/api';

export interface UploadedText {
  fileName: string;
  text: string;
  pageCount?: number;
  date: string;
}

interface Props {
  /** id prefix so two uploaders can share a page */
  idPrefix: string;
  dateLabel: string;
  defaultDate: string;
  minDate?: string;
  maxDate: string;
  submitLabel: string;
  textLabel: string;
  textPlaceholder: string;
  busy?: boolean;
  onSubmit: (value: UploadedText) => Promise<void> | void;
}

/**
 * PDF picker + editable extracted text + date. The PDF's text is read in the browser;
 * scanned PDFs (no text layer) fall back to pasting the text.
 */
export function ResponseUploader({
  idPrefix,
  dateLabel,
  defaultDate,
  minDate,
  maxDate,
  submitLabel,
  textLabel,
  textPlaceholder,
  busy = false,
  onSubmit,
}: Props) {
  const [fileName, setFileName] = useState('');
  const [pageCount, setPageCount] = useState<number | undefined>(undefined);
  const [text, setText] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setReading(true);
    try {
      const extracted = await extractPdfText(file);
      setFileName(file.name);
      setPageCount(extracted.pageCount);
      setText(extracted.text);
    } catch (err) {
      setFileName(file.name);
      setPageCount(undefined);
      setError(
        err instanceof PdfTextError ? err.message : 'This PDF could not be read. Please paste the text instead.'
      );
    } finally {
      setReading(false);
    }
  };

  const tooShort = text.replace(/\s/g, '').length < 40;
  const dateInvalid = !date || date > maxDate || (minDate !== undefined && date < minDate);

  const handleSubmit = async () => {
    if (tooShort || dateInvalid || busy) return;
    setError(null);
    try {
      await onSubmit({ fileName: fileName || 'Pasted text', text, pageCount, date });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    }
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={reading || busy}
        className="w-full rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-primary-500 dark:hover:border-primary-500 bg-slate-50/70 dark:bg-slate-950 p-5 text-center transition-colors"
      >
        {reading ? (
          <Loader2 size={22} className="mx-auto animate-spin text-primary-700 dark:text-primary-400" />
        ) : (
          <FileUp size={22} className="mx-auto text-primary-700 dark:text-primary-400" />
        )}
        <span className="mt-2 block text-sm font-semibold text-slate-900 dark:text-slate-100">
          {reading ? 'Reading PDF…' : fileName ? `Choose a different PDF (current: ${fileName})` : 'Choose a PDF'}
        </span>
        <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
          The text is read in your browser. Scanned PDFs without a text layer need the text pasted below.
        </span>
      </button>
      <input
        ref={fileInputRef}
        id={`${idPrefix}-file`}
        type="file"
        accept="application/pdf,.pdf"
        onChange={(e) => void handleFile(e)}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />

      {fileName && pageCount !== undefined && !error && (
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
          Read {pageCount} page{pageCount === 1 ? '' : 's'} from {fileName}. Check the text below before analyzing.
        </p>
      )}

      <div>
        <label htmlFor={`${idPrefix}-text`} className="section-label block mb-1.5">
          {textLabel}
        </label>
        <textarea
          id={`${idPrefix}-text`}
          rows={8}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={textPlaceholder}
          className="input-base font-mono text-xs leading-relaxed min-h-[160px] resize-y"
        />
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          {text.length.toLocaleString('en-IN')} characters
        </p>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <label htmlFor={`${idPrefix}-date`} className="section-label block mb-1.5">
            {dateLabel}
          </label>
          <input
            id={`${idPrefix}-date`}
            type="date"
            value={date}
            min={minDate}
            max={maxDate}
            onChange={(e) => setDate(e.target.value)}
            className="input-base w-auto tabular-nums"
          />
        </div>
        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={tooShort || dateInvalid || busy || reading}
          className="btn-primary gap-1.5"
        >
          {busy ? <Loader2 size={15} className="animate-spin" /> : <FileSearch size={15} />}
          {busy ? 'Analyzing…' : submitLabel}
        </button>
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {!error && dateInvalid && (
        <p className="text-xs text-red-600 dark:text-red-400">Choose a date that is not in the future{minDate ? ' and not before filing' : ''}.</p>
      )}
    </div>
  );
}
