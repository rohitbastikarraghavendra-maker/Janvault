import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileSearch,
  FileText,
} from 'lucide-react';
import { AppealEditor } from '../components/AppealEditor';
import { appealFileName, downloadText } from '../components/appealFiles';
import { Breadcrumb } from '../components/Breadcrumb';
import { ReadingCopy } from '../components/ReadingCopy';
import { useRTI } from '../context/RTIContext';
import { getAuthorityById } from '../data/authorities';
import { englishApplicationText } from '../engine/applicationText';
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
  const navigate = useNavigate();
  const { requests, effectiveDateIso, effectiveDateLabel, loading, saveFirstAppeal } = useRTI();

  const request = requests.find((r) => r.id === Number(id)) ?? null;

  const [editedAppeal, setEditedAppeal] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [savingAppeal, setSavingAppeal] = useState(false);
  const [appealSaved, setAppealSaved] = useState(false);
  const [appealError, setAppealError] = useState<string | null>(null);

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

  const response = request.response;
  const analysis = response?.analysis;
  const appealFiling = request.appealFiling;

  const appealText =
    editedAppeal && editedAppeal.id === request.id
      ? editedAppeal.text
      : (request.firstAppealDraft ?? generateFirstAppealDraft(request, effectiveDateLabel));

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

  const saveAppeal = async (): Promise<boolean> => {
    if (savingAppeal) return false;
    setSavingAppeal(true);
    setAppealError(null);
    try {
      await saveFirstAppeal(request.id, appealText);
      setAppealSaved(true);
      return true;
    } catch (err) {
      setAppealError(err instanceof Error ? err.message : 'The appeal could not be saved.');
      return false;
    } finally {
      setSavingAppeal(false);
    }
  };

  const handleSendAppeal = async () => {
    if (await saveAppeal()) navigate(`/filing/${request.id}/appeal`);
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
                  : request.status === 'SUBMITTED' || request.status === 'APPEAL_FILED'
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
      {response ? (
        <div className="panel p-5 border-l-4 border-l-primary-700 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <FileSearch size={20} className="text-primary-700 dark:text-primary-400 shrink-0 mt-0.5" />
            <div>
              <p className="section-label">PIO REPLY RECEIVED · {formatDemoDisplayDate(response.receivedOn)}</p>
              <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                {analysis?.summary}
              </p>
            </div>
          </div>
          <Link to={`/filing/${request.id}/reply`} className="btn-secondary text-xs gap-1.5">
            <FileSearch size={14} />
            Check reply
          </Link>
        </div>
      ) : request.filedAt && request.dueDate ? (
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
                {englishApplicationText(request)}
              </pre>
              <ReadingCopy request={request} />
            </div>
          </details>

          {/* The reply checker is a separate page, available for every filed RTI */}
          {request.filedAt && !response && (
            <div className="panel p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="section-label">RECEIVED A REPLY FROM THE PIO?</p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Upload it in the reply checker to see which of your questions were answered.
                </p>
              </div>
              <Link to={`/filing/${request.id}/reply`} className="btn-primary text-xs gap-1.5">
                <FileSearch size={14} />
                Check the PIO&apos;s reply
              </Link>
            </div>
          )}

          {/* First Appeal filed */}
          {appealFiling && (
            <div className="panel p-5 border-l-4 border-l-emerald-600 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 size={20} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="section-label">FIRST APPEAL FILED</p>
                  <p className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                    <span className="font-mono">{appealFiling.reference}</span> · filed{' '}
                    {formatDemoDisplayDate(appealFiling.filedAt)} · decision due by{' '}
                    {formatDemoDisplayDate(appealFiling.decisionDueBy)}
                  </p>
                </div>
              </div>
              <Link to={`/filing/${request.id}/appeal`} className="btn-secondary text-xs">
                View filed appeal
              </Link>
            </div>
          )}

          {/* Section 19(1) First Appeal for a deemed refusal (no reply by the due date) */}
          {isOverdueOrAppeal && !response && !appealFiling && (
            <AppealEditor
              eyebrow="REMEDY UNLOCKED · SECTION 19(1)"
              eyebrowClassName="text-red-600 dark:text-red-400"
              accentClassName="border-l-red-600"
              title="First Appeal Draft"
              subtitle={`Addressed to ${authority?.faaTitle ?? 'First Appellate Authority'} requesting free disclosure under Section 7(6).`}
              text={appealText}
              onChange={setAppealText}
              copied={copied}
              onCopy={() => void handleCopyAppeal()}
              onDownload={() => downloadText(appealFileName(request), appealText)}
              saving={savingAppeal}
              saved={appealSaved || request.status === 'APPEAL_PREPARED'}
              onSave={() => void saveAppeal()}
              onSend={() => void handleSendAppeal()}
            />
          )}

          {/* Appeal prepared from a reply: continue in the reply checker */}
          {response && request.status === 'APPEAL_PREPARED' && (
            <div className="panel p-5 flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                A First Appeal based on the PIO&apos;s reply is saved but not filed yet.
              </p>
              <Link to={`/filing/${request.id}/appeal`} className="btn-primary text-xs">
                Review and file the appeal
              </Link>
            </div>
          )}

          {appealError && (
            <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
              {appealError}
            </p>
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
