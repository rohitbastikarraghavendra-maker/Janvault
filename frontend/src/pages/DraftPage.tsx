import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  RefreshCw,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { useRTI } from '../context/RTIContext';
import { getAuthorityById } from '../data/authorities';
import { runQualityChecks } from '../engine/qualityChecker';

export function DraftPage() {
  const navigate = useNavigate();
  const {
    activeRequest,
    requests,
    loading,
    updateDraftText,
    generateDraft,
  } = useRTI();

  const targetRequest =
    activeRequest &&
    (activeRequest.status === 'DRAFT' || activeRequest.status === 'READY_TO_FILE')
      ? activeRequest
      : requests.find(
          (r) => r.status === 'DRAFT' || r.status === 'READY_TO_FILE'
        ) ?? null;

  const [edited, setEdited] = useState<{ id: number; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [regenerated, setRegenerated] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  if (loading) {
    return (
      <div className="shell py-8 w-full">
        <div className="panel p-6 text-sm text-slate-500 dark:text-slate-400">
          Loading draft editor...
        </div>
      </div>
    );
  }

  if (!targetRequest) {
    return <Navigate to="/" replace />;
  }

  const draftText =
    edited && edited.id === targetRequest.id
      ? edited.text
      : targetRequest.draftText;

  const setDraftText = (value: string) => {
    setEdited({ id: targetRequest.id, text: value });
  };

  const authority = getAuthorityById(targetRequest.selectedAuthorityId);
  const liveChecks = runQualityChecks({
    selectedAuthorityId: targetRequest.selectedAuthorityId,
    intent: targetRequest.intent,
    draftText,
  });
  const previewChecks = liveChecks.filter((c) => c.id !== 'jurisdiction');
  const charCount = draftText.length;
  const overLimit = charCount > 3000;

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(draftText);
      }
    } catch {
      // Ignore clipboard failures in headless/restricted environments
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([draftText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rti-application-${targetRequest.id}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleRegenerate = async () => {
    if (regenerating) return;
    setRegenerating(true);
    try {
      const updated = await generateDraft(targetRequest.id, {
        authorityId: targetRequest.selectedAuthorityId,
        regenerate: true,
      });
      setEdited(null);
      setDraftText(updated.draftText);
      setRegenerated(true);
      window.setTimeout(() => setRegenerated(false), 2000);
    } finally {
      setRegenerating(false);
    }
  };

  const handleRunQualityChecks = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await updateDraftText(targetRequest.id, draftText);
      navigate('/quality-check');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="shell py-8 w-full animate-slide-up">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'Authority', to: '/authority' },
          { label: 'Draft' },
        ]}
      />

      <div className="mb-6">
        <p className="eyebrow">STEP 3 · SECTION 6 DRAFT</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
          Prepare your RTI request.
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">
        {/* Left Column: Editable Section 6 Application */}
        <div className="panel p-5 sm:p-6 space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <p className="section-label">SECTION 6 APPLICATION</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {authority?.name ?? 'Selected Public Authority'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="btn-secondary px-3 py-1.5 text-xs gap-1.5"
              >
                {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="btn-secondary px-3 py-1.5 text-xs gap-1.5"
              >
                <Download size={14} />
                Download .txt
              </button>
              <button
                type="button"
                onClick={() => void handleRegenerate()}
                disabled={regenerating}
                className="btn-secondary px-3 py-1.5 text-xs gap-1.5"
              >
                {regenerated ? (
                  <Check size={14} className="text-emerald-600" />
                ) : (
                  <RefreshCw size={14} />
                )}
                {regenerating
                  ? 'Regenerating...'
                  : regenerated
                    ? 'Regenerated!'
                    : 'Regenerate'}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="rti-draft-textarea" className="sr-only">
              RTI Section 6 Draft Text
            </label>
            <textarea
              id="rti-draft-textarea"
              rows={16}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              className="input-base font-mono text-xs sm:text-sm leading-relaxed min-h-[340px] resize-y"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                rtionline.gov.in allows up to 3,000 characters.
              </span>
              <span
                className={
                  overLimit
                    ? 'font-bold tabular-nums text-red-600 dark:text-red-400'
                    : 'font-medium tabular-nums text-slate-600 dark:text-slate-300'
                }
              >
                {charCount} / 3,000 characters
              </span>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
            <Link to="/authority" className="btn-secondary gap-1.5">
              <ArrowLeft size={14} />
              Back to authority
            </Link>
            <button
              type="button"
              onClick={() => void handleRunQualityChecks()}
              disabled={saving}
              className="btn-primary gap-1.5"
            >
              {saving ? 'Checking...' : 'Run quality checks'}
              <ArrowRight size={15} />
            </button>
          </div>
        </div>

        {/* Right Column: Live 4-item Quality checks + ABOUT THIS DRAFT */}
        <aside className="space-y-5 min-w-0">
          <div className="panel p-6">
            <p className="eyebrow">QUALITY CHECKS</p>
            <ul className="mt-3 space-y-2.5">
              {previewChecks.map((check) => (
                <li key={check.id} className="flex items-start gap-2.5 text-xs">
                  {check.passed ? (
                    <CheckCircle2
                      size={16}
                      className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                    />
                  ) : (
                    <AlertCircle
                      size={16}
                      className="text-amber-500 shrink-0 mt-0.5"
                    />
                  )}
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {check.title}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {check.passed ? check.description : check.fixHint}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="panel p-6 space-y-2.5">
            <p className="eyebrow">ABOUT THIS DRAFT</p>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {targetRequest.draftSummary}
            </p>
            {authority && (
              <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
                Addressed to: <span className="font-medium text-slate-700 dark:text-slate-200">{authority.pioTitle}</span>
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
