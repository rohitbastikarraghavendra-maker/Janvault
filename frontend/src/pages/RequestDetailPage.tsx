import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  Save,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { useRTI } from '../context/RTIContext';
import { getAuthorityById } from '../data/authorities';
import { generateFirstAppealDraft } from '../engine/appealGenerator';
import { formatDemoDisplayDate } from '../services/api';
import type { StatusEvent } from '../types/rti';

function diffDaysIso(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  const ms1 = Date.UTC(y1, m1 - 1, d1);
  const ms2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((ms2 - ms1) / 86400000);
}

function getTimelineDotClasses(kind: StatusEvent['kind']): string {
  switch (kind) {
    case 'success':
      return 'bg-emerald-600 ring-emerald-100 dark:ring-emerald-950';
    case 'danger':
      return 'bg-red-600 ring-red-100 dark:ring-red-950';
    case 'warning':
      return 'bg-amber-500 ring-amber-100 dark:ring-amber-950';
    case 'info':
    default:
      return 'bg-primary-700 ring-primary-100 dark:ring-primary-950';
  }
}

export function RequestDetailPage() {
  const { id = '1' } = useParams();
  const {
    requests,
    effectiveDateIso,
    effectiveDateLabel,
    loading,
    saveFirstAppeal,
  } = useRTI();

  const request = requests.find((r) => r.id === Number(id)) ?? null;

  const [editedAppeal, setEditedAppeal] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [savingAppeal, setSavingAppeal] = useState(false);
  const [appealSaved, setAppealSaved] = useState(false);

  if (loading) {
    return (
      <div className="shell py-8 w-full">
        <div className="panel p-6 text-sm text-slate-500 dark:text-slate-400">
          Loading request details...
        </div>
      </div>
    );
  }

  if (!request) {
    return <Navigate to="/filing/dashboard" replace />;
  }

  const authority = getAuthorityById(request.selectedAuthorityId);
  const authorityName =
    authority?.name ??
    request.authorityMatch?.recommended.name ??
    'Selected Public Authority';

  const isOverdueOrAppeal =
    request.status === 'OVERDUE' || request.status === 'APPEAL_PREPARED';

  const defaultAppealText =
    request.firstAppealDraft ??
    generateFirstAppealDraft(request, effectiveDateLabel);

  const appealText =
    editedAppeal && editedAppeal.id === request.id
      ? editedAppeal.text
      : defaultAppealText;

  const setAppealText = (text: string) => {
    setEditedAppeal({ id: request.id, text });
    setAppealSaved(false);
  };

  const daysRemaining = request.dueDate
    ? diffDaysIso(effectiveDateIso, request.dueDate)
    : null;

  const handleCopyAppeal = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(appealText);
      }
    } catch {
      // Ignore clipboard restrictions in headless environments
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadAppeal = () => {
    const slug = (request.registrationNumber ?? `request-${request.id}`).replace(
      /\//g,
      '-'
    );
    const blob = new Blob([appealText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `first-appeal-${slug}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSaveAppeal = async () => {
    if (savingAppeal) return;
    setSavingAppeal(true);
    try {
      await saveFirstAppeal(request.id, appealText);
      setAppealSaved(true);
    } finally {
      setSavingAppeal(false);
    }
  };

  return (
    <div className="shell py-8 w-full animate-slide-up space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: 'My RTIs', to: '/filing/dashboard' },
            { label: 'Request Detail' },
          ]}
        />

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow">RTI TRACKER</p>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1 font-mono">
              {request.registrationNumber ?? `Request #${request.id}`}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              {authorityName} · {request.intent.level}
              {request.intent.stateName ? ` (${request.intent.stateName})` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={
                isOverdueOrAppeal
                  ? 'inline-flex items-center rounded-md border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-700 dark:text-red-300'
                  : request.status === 'SUBMITTED'
                    ? 'inline-flex items-center rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300'
                    : 'inline-flex items-center rounded-md border border-primary-200 dark:border-primary-800 bg-primary-50 dark:bg-primary-950/50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-300'
              }
            >
              {request.status.replace(/_/g, ' ')}
            </span>

            <Link to="/filing/dashboard" className="btn-secondary gap-1.5">
              <ArrowLeft size={14} />
              Back to My RTIs
            </Link>
          </div>
        </div>
      </div>

      {/* 30-day statutory deadline countdown banner */}
      {request.filedAt && request.dueDate ? (
        <div
          className={
            daysRemaining !== null && daysRemaining < 0
              ? 'panel p-5 border-l-4 border-l-red-600 bg-red-50/70 dark:bg-red-950/30 flex flex-wrap items-center justify-between gap-4'
              : 'panel p-5 border-l-4 border-l-emerald-600 flex flex-wrap items-center justify-between gap-4'
          }
        >
          <div className="flex items-start gap-3">
            {daysRemaining !== null && daysRemaining < 0 ? (
              <AlertTriangle
                size={20}
                className="text-red-600 dark:text-red-400 shrink-0 mt-0.5"
              />
            ) : (
              <Clock
                size={20}
                className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
              />
            )}
            <div>
              <p className="section-label">30-DAY STATUTORY DEADLINE (SECTION 7(1))</p>
              <p
                className={
                  daysRemaining !== null && daysRemaining < 0
                    ? 'mt-1 text-base font-bold text-red-700 dark:text-red-300 tabular-nums'
                    : 'mt-1 text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums'
                }
              >
                {daysRemaining !== null && daysRemaining < 0
                  ? `Overdue by ${Math.abs(daysRemaining)} day(s) — Deemed refusal under Section 7(2)`
                  : `${daysRemaining ?? 30} day(s) remaining`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-xs">
            <div>
              <span className="section-label block">FILED ON</span>
              <span className="mt-0.5 block font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatDemoDisplayDate(request.filedAt)}
              </span>
            </div>
            <div>
              <span className="section-label block">STATUTORY DUE DATE</span>
              <span className="mt-0.5 block font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatDemoDisplayDate(request.dueDate)}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="panel p-5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            This request has not been filed yet. Complete the guided filing steps to start the 30-day statutory tracker.
          </p>
          <Link
            to={`/filing/${request.id}/applicant`}
            className="btn-primary text-xs"
          >
            Continue filing
          </Link>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">
        {/* Left Column: Expandable Draft + Section 19(1) First Appeal */}
        <div className="space-y-6 min-w-0">
          {/* Expandable Original Section 6 Draft */}
          <details className="group panel overflow-hidden">
            <summary className="list-none cursor-pointer px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors [&::-webkit-details-marker]:hidden">
              <div className="flex items-center gap-2.5">
                <FileText
                  size={16}
                  className="text-primary-700 dark:text-primary-400 shrink-0"
                />
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Original Section 6 RTI Application
                </span>
              </div>
              <span className="text-xs font-semibold text-primary-700 dark:text-primary-400">
                <span className="group-open:hidden">Show draft</span>
                <span className="hidden group-open:inline">Hide draft</span>
              </span>
            </summary>

            <div className="px-6 pb-6 pt-3 border-t border-slate-200 dark:border-slate-800">
              <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
                {request.draftText}
              </pre>
            </div>
          </details>

          {/* Section 19(1) First Appeal Generator (when OVERDUE or APPEAL_PREPARED) */}
          {isOverdueOrAppeal && (
            <div className="panel p-6 space-y-4 border-l-4 border-l-red-600">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="eyebrow text-red-600 dark:text-red-400">
                    REMEDY UNLOCKED · SECTION 19(1)
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                    First Appeal Draft
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Addressed to {authority?.faaTitle ?? 'First Appellate Authority'} requesting free disclosure under Section 7(6).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyAppeal()}
                    className="btn-secondary px-3 py-1.5 text-xs gap-1.5"
                  >
                    {copied ? (
                      <Check size={14} className="text-emerald-600" />
                    ) : (
                      <Copy size={14} />
                    )}
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadAppeal}
                    className="btn-secondary px-3 py-1.5 text-xs gap-1.5"
                  >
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
                  value={appealText}
                  onChange={(e) => setAppealText(e.target.value)}
                  className="input-base font-mono text-xs sm:text-sm leading-relaxed min-h-[320px] resize-y"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {appealSaved || request.status === 'APPEAL_PREPARED' ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 size={15} />
                    First Appeal saved locally
                  </span>
                ) : (
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Edit the appeal text if needed, then save or download.
                  </span>
                )}

                <button
                  type="button"
                  disabled={savingAppeal || !appealText.trim()}
                  onClick={() => void handleSaveAppeal()}
                  className="btn-primary gap-1.5"
                >
                  <Save size={15} />
                  {savingAppeal ? 'Saving...' : 'Save First Appeal'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Vertical Synthetic Status Timeline */}
        <aside className="panel p-6 min-w-0">
          <p className="eyebrow mb-4">STATUS TIMELINE (SYNTHETIC)</p>

          <ol className="relative border-l border-slate-200 dark:border-slate-800 ml-2 space-y-5">
            {request.timeline.map((event) => (
              <li key={event.id} className="pl-5 relative">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full ring-4 ${getTimelineDotClasses(
                    event.kind
                  )}`}
                />
                <p className="text-[11px] font-semibold tabular-nums text-slate-400 dark:text-slate-500">
                  {formatDemoDisplayDate(event.date)}
                </p>
                <p className="mt-0.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                  {event.label}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {event.detail}
                </p>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}
