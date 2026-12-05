import type { ReactNode } from 'react';
import { Check, CheckCircle2, Copy, Download, Save, Send } from 'lucide-react';

interface AppealEditorProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  accentClassName: string;
  eyebrowClassName: string;
  text: string;
  onChange: (text: string) => void;
  copied: boolean;
  onCopy: () => void;
  onDownload: () => void;
  saving: boolean;
  saved: boolean;
  onSave: () => void;
  /** Saves the appeal and opens the appeal review page. */
  onSend?: () => void;
  extraActions?: ReactNode;
}

/** Editable Section 19(1) First Appeal with copy, download, save and send actions. */
export function AppealEditor({
  eyebrow,
  title,
  subtitle,
  accentClassName,
  eyebrowClassName,
  text,
  onChange,
  copied,
  onCopy,
  onDownload,
  saving,
  saved,
  onSave,
  onSend,
  extraActions,
}: AppealEditorProps) {
  return (
    <div className={`panel p-6 space-y-4 border-l-4 ${accentClassName}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className={`eyebrow ${eyebrowClassName}`}>{eyebrow}</p>
          <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">{title}</h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {extraActions}
          <button type="button" onClick={onCopy} className="btn-secondary px-3 py-1.5 text-xs gap-1.5">
            {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
          <button type="button" onClick={onDownload} className="btn-secondary px-3 py-1.5 text-xs gap-1.5">
            <Download size={14} />
            Download .txt
          </button>
        </div>
      </div>

      <div>
        <label htmlFor="first-appeal-textarea" className="sr-only">
          Section 19(1) First Appeal Draft
        </label>
        <textarea
          id="first-appeal-textarea"
          rows={15}
          value={text}
          onChange={(e) => onChange(e.target.value)}
          className="input-base font-mono text-xs sm:text-sm leading-relaxed min-h-[320px] resize-y"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        {saved ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 size={15} />
            First Appeal saved locally
          </span>
        ) : (
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Edit the appeal text if needed, then save or send it for review.
          </span>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving || !text.trim()}
            onClick={onSave}
            className={onSend ? 'btn-secondary gap-1.5' : 'btn-primary gap-1.5'}
          >
            <Save size={15} />
            {saving ? 'Saving...' : 'Save First Appeal'}
          </button>
          {onSend && (
            <button
              type="button"
              disabled={saving || !text.trim()}
              onClick={onSend}
              className="btn-primary gap-1.5"
            >
              <Send size={15} />
              Send appeal
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
