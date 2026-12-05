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
  FileText,
  Languages,
  RefreshCw,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { useRTI } from '../context/RTIContext';
import { getAuthorityById } from '../data/authorities';
import { englishApplicationText } from '../engine/applicationText';
import { suggestDocuments } from '../engine/documentAdvisor';
import { reviewDraftContent, runQualityChecks } from '../engine/qualityChecker';
import { LANGUAGE_LABELS, LANGUAGE_NAMES_EN } from '../services/api';
import type { InputLanguage } from '../types/rti';

const DRAFT_LANGUAGES: InputLanguage[] = ['en', 'hi', 'kn'];

const REQUIREMENT_BADGE: Record<string, string> = {
  required: 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900',
  recommended: 'bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 border-primary-200 dark:border-primary-800',
  optional: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
};

export function DraftPage() {
  const navigate = useNavigate();
  const {
    activeRequest,
    requests,
    loading,
    updateDraftText,
    generateDraft,
    translateDraft,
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
  const [translating, setTranslating] = useState<InputLanguage | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [contentError, setContentError] = useState<string | null>(null);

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
    setContentError(null);
  };

  const draftLanguage: InputLanguage = targetRequest.draftLanguage ?? 'en';
  const preferredLanguage = targetRequest.inputLanguage ?? 'en';
  // A Hindi / Kannada draft is a reading copy: the application is checked and filed in English.
  const isReadingCopy = draftLanguage !== 'en';
  const englishText = isReadingCopy ? englishApplicationText(targetRequest) : draftText;
  const hasUnsavedEdits =
    edited !== null && edited.id === targetRequest.id && edited.text !== targetRequest.draftText;
  const documentSuggestions = suggestDocuments({ ...targetRequest, draftText: englishText });

  const authority = getAuthorityById(targetRequest.selectedAuthorityId);
  const liveChecks = runQualityChecks({
    selectedAuthorityId: targetRequest.selectedAuthorityId,
    intent: targetRequest.intent,
    draftText: englishText,
  });
  const previewChecks = liveChecks.filter((c) => c.id !== 'jurisdiction');
  const charCount = englishText.length;
  const overLimit = charCount > 3000;

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(englishText);
      }
    } catch {
      // Ignore clipboard failures in headless/restricted environments
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([englishText], { type: 'text/plain;charset=utf-8' });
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

  const handleTranslate = async (language: InputLanguage) => {
    if (translating || language === draftLanguage) return;
    setTranslating(language);
    setActionError(null);
    setContentError(null);
    try {
      // Keep English edits: translation starts from the saved English text.
      if (hasUnsavedEdits && draftLanguage === 'en') {
        await updateDraftText(targetRequest.id, draftText);
      }
      await translateDraft(targetRequest.id, language);
      setEdited(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setTranslating(null);
    }
  };

  const handleRunQualityChecks = async () => {
    if (saving) return;
    setSaving(true);
    setContentError(null);
    try {
      // Save English edits either way, so nothing typed is lost. A reading copy is not edited.
      if (!isReadingCopy) await updateDraftText(targetRequest.id, draftText);
      const review = reviewDraftContent(englishText);
      const problems: string[] = [];
      if (review.offensiveTerms.length > 0) {
        problems.push(
          `offensive or abusive words (${review.offensiveTerms.map((t) => `"${t}"`).join(', ')})`
        );
      }
      if (review.gibberishToken) {
        problems.push(`garbled or meaningless text ("${review.gibberishToken}")`);
      }
      if (problems.length > 0) {
        setContentError(
          `Please fix your draft before continuing. It contains ${problems.join(' and ')}. Public Information Officers can reject applications with abusive or unreadable text.`
        );
        return;
      }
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

          <div className="flex flex-wrap items-center gap-2">
            <span className="section-label flex items-center gap-1.5" id="draft-language-label">
              <Languages size={12} />
              DRAFT LANGUAGE
            </span>
            <div
              role="radiogroup"
              aria-labelledby="draft-language-label"
              className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950"
            >
              {DRAFT_LANGUAGES.map((code) => {
                const active = code === draftLanguage;
                return (
                  <button
                    key={code}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    lang={code}
                    disabled={translating !== null}
                    onClick={() => void handleTranslate(code)}
                    className={
                      active
                        ? 'rounded-md px-3 py-1 text-xs font-semibold bg-white dark:bg-slate-800 text-primary-800 dark:text-primary-200 shadow-sm'
                        : 'rounded-md px-3 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 disabled:opacity-50'
                    }
                  >
                    {translating === code ? 'Translating...' : LANGUAGE_LABELS[code]}
                  </button>
                );
              })}
            </div>
            {preferredLanguage !== 'en' && draftLanguage === 'en' && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                You wrote in {LANGUAGE_NAMES_EN[preferredLanguage]} — choose {LANGUAGE_LABELS[preferredLanguage]} to read this draft in {LANGUAGE_NAMES_EN[preferredLanguage]}.
              </span>
            )}
          </div>

          {isReadingCopy && (
            <p className="text-xs rounded-lg bg-primary-50 dark:bg-primary-950/40 border border-primary-200 dark:border-primary-800 px-3 py-2 text-primary-800 dark:text-primary-200">
              Reading copy in {LANGUAGE_NAMES_EN[draftLanguage]}. Your application is filed in English: switch to English to edit it. Copy, Download and the quality checks use the English application.
            </p>
          )}

          {actionError && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 px-3 py-2 text-xs text-red-700 dark:text-red-300"
            >
              {actionError}
            </p>
          )}

          <div>
            <label htmlFor="rti-draft-textarea" className="sr-only">
              RTI Section 6 Draft Text
            </label>
            <textarea
              id="rti-draft-textarea"
              rows={16}
              lang={draftLanguage}
              value={draftText}
              readOnly={isReadingCopy}
              aria-readonly={isReadingCopy}
              onChange={(e) => setDraftText(e.target.value)}
              className={`input-base font-mono text-xs sm:text-sm leading-relaxed min-h-[340px] resize-y${
                isReadingCopy ? ' bg-slate-50 dark:bg-slate-950' : ''
              }`}
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                {isReadingCopy
                  ? 'English application: rtionline.gov.in allows up to 3,000 characters.'
                  : 'rtionline.gov.in allows up to 3,000 characters.'}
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

          {contentError && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 px-3 py-2 text-xs text-red-700 dark:text-red-300"
            >
              {contentError}
            </p>
          )}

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

          <div className="panel p-6">
            <p className="eyebrow flex items-center gap-1.5">
              <FileText size={12} />
              DOCUMENTS TO KEEP READY
            </p>
            {documentSuggestions.length === 0 ? (
              <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                No documents are needed for this request. Under Section 6(2) you do not have to give reasons or attach proof of identity.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {documentSuggestions.map((doc) => (
                  <li key={doc.id} className="text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{doc.title}</p>
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${REQUIREMENT_BADGE[doc.requirement]}`}
                      >
                        {doc.requirement}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-500 dark:text-slate-400">{doc.reason}</p>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
              You can attach these in step 2 of filing.
            </p>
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
