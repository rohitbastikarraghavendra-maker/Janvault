import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Info,
  Send,
  XCircle,
} from 'lucide-react';
import { appealFileName, downloadText } from '../components/appealFiles';
import { Breadcrumb } from '../components/Breadcrumb';
import { useRTI } from '../context/RTIContext';
import { getAuthorityById } from '../data/authorities';
import { canFileAppeal } from '../engine/appealChecker';
import { formatDemoDisplayDate } from '../services/api';
import type { AppealCheckItem } from '../types/rti';

/**
 * Pre-filing review of a Section 19(1) First Appeal — the appeal counterpart of the
 * quality-check page. The citizen lands here after pressing "Send appeal".
 */
export function AppealReviewPage() {
  const { id = '' } = useParams();
  const { requests, loading, checkFirstAppeal, fileFirstAppeal } = useRTI();
  const request = requests.find((r) => r.id === Number(id)) ?? null;
  const draft = request?.firstAppealDraft ?? '';

  const [checks, setChecks] = useState<{ key: string; items: AppealCheckItem[] } | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [filing, setFiling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestId = request?.id;
  const checkKey = `${requestId ?? ''}:${draft}`;
  useEffect(() => {
    if (requestId === undefined || !draft.trim()) return;
    let cancelled = false;
    checkFirstAppeal(requestId, draft)
      .then((items) => {
        if (!cancelled) setChecks({ key: checkKey, items });
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'The appeal could not be checked.');
      });
    return () => {
      cancelled = true;
    };
  }, [requestId, draft, checkKey, checkFirstAppeal]);

  if (loading) {
    return (
      <div className="shell py-8 w-full">
        <div className="panel p-6 text-sm text-slate-500 dark:text-slate-400">Checking your appeal...</div>
      </div>
    );
  }

  if (!request) {
    return <Navigate to="/filing/dashboard" replace />;
  }

  const authority = getAuthorityById(request.selectedAuthorityId);
  const editPath = request.response ? `/filing/${request.id}/reply` : `/filing/${request.id}`;
  const label = request.registrationNumber ?? `Request #${request.id}`;
  const appealFiling = request.appealFiling;

  const header = (
    <>
      <Breadcrumb
        items={[
          { label: 'My RTIs', to: '/filing/dashboard' },
          { label, to: `/filing/${request.id}` },
          { label: 'First Appeal' },
        ]}
      />
      <div className="mb-6">
        <p className="eyebrow">FIRST APPEAL · SECTION 19(1)</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
          {appealFiling ? 'Your First Appeal is filed.' : 'Review your appeal.'}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
          To {authority?.faaTitle ?? 'the First Appellate Authority'}
          {authority ? `, ${authority.name}` : ''} · <span className="font-mono">{label}</span>
        </p>
      </div>
    </>
  );

  const appealPreview = (
    <details className="group panel overflow-hidden mb-6" open={Boolean(appealFiling)}>
      <summary className="list-none cursor-pointer px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors [&::-webkit-details-marker]:hidden">
        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">Appeal text</span>
        <span className="text-xs font-semibold text-primary-700 dark:text-primary-400">
          <span className="group-open:hidden">Show appeal</span>
          <span className="hidden group-open:inline">Hide appeal</span>
        </span>
      </summary>
      <div className="px-6 pb-6 pt-3 border-t border-slate-200 dark:border-slate-800">
        <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          {draft}
        </pre>
      </div>
    </details>
  );

  if (appealFiling) {
    return (
      <div className="shell py-8 w-full animate-slide-up">
        <div className="max-w-3xl mx-auto">
          {header}
          <div className="panel p-5 border-l-4 border-l-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 mb-6 flex items-start gap-3">
            <CheckCircle2 size={20} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold text-emerald-900 dark:text-emerald-200">First Appeal filed</h2>
              <dl className="mt-3 grid gap-4 sm:grid-cols-3 text-xs">
                <div>
                  <dt className="section-label">APPEAL REFERENCE</dt>
                  <dd className="mt-0.5 font-mono font-bold text-slate-900 dark:text-slate-100">{appealFiling.reference}</dd>
                </div>
                <div>
                  <dt className="section-label">FILED ON</dt>
                  <dd className="mt-0.5 font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatDemoDisplayDate(appealFiling.filedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="section-label">DECISION DUE BY</dt>
                  <dd className="mt-0.5 font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatDemoDisplayDate(appealFiling.decisionDueBy)}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-emerald-800 dark:text-emerald-300">
                The First Appellate Authority must decide within 30 days (45 days with written reasons) under Section 19(6). If there is no decision, or you disagree with it, a second appeal lies with the Information Commission within 90 days under Section 19(3).
              </p>
            </div>
          </div>
          {appealPreview}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => downloadText(appealFileName(request), draft)}
              className="btn-secondary gap-1.5"
            >
              <Download size={14} />
              Download .txt
            </button>
            <Link to={`/filing/${request.id}`} className="btn-secondary">
              Application details
            </Link>
            <Link to="/filing/dashboard" className="btn-primary">
              Back to My RTIs
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!draft.trim()) {
    return (
      <div className="shell py-8 w-full animate-slide-up">
        <div className="max-w-3xl mx-auto">
          {header}
          <div className="panel p-6 space-y-3">
            <p className="text-sm text-slate-700 dark:text-slate-200">
              There is no saved First Appeal for this RTI yet. Prepare it first, then press Send appeal.
            </p>
            <Link to={editPath} className="btn-primary text-xs">
              Prepare the appeal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const items = checks && checks.key === checkKey ? checks.items : null;
  const ready = items ? canFileAppeal(items) : false;

  const handleFile = async () => {
    if (!ready || !confirmed || filing) return;
    setFiling(true);
    setError(null);
    try {
      await fileFirstAppeal(request.id, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The appeal could not be filed.');
    } finally {
      setFiling(false);
    }
  };

  return (
    <div className="shell py-8 w-full animate-slide-up">
      <div className="max-w-3xl mx-auto">
        {header}

        {!items ? (
          <div className="panel p-5 mb-6 text-sm text-slate-500 dark:text-slate-400">
            {error ?? 'Checking your appeal...'}
          </div>
        ) : ready ? (
          <div className="panel p-5 border-l-4 border-l-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 mb-6 flex items-start gap-3">
            <CheckCircle2 size={20} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-emerald-900 dark:text-emerald-200">Ready to file</h2>
              <p className="mt-1 text-sm text-emerald-800 dark:text-emerald-300">
                Your appeal names the First Appellate Authority, identifies your application, and states its grounds and the relief you seek.
              </p>
            </div>
          </div>
        ) : (
          <div className="panel p-5 border-l-4 border-l-amber-500 bg-amber-50/80 dark:bg-amber-950/30 mb-6 flex items-start gap-3">
            <AlertTriangle size={20} className="text-amber-500 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-amber-900 dark:text-amber-200">Action needed</h2>
              <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">
                One or more checks failed. Fix the flagged issue(s) in your appeal before filing it.
              </p>
            </div>
          </div>
        )}

        {items && (
          <div className="panel divide-y divide-slate-200 dark:divide-slate-800 mb-6">
            {items.map((item, idx) => (
              <div key={item.id} className="p-5 flex items-start gap-3.5">
                {item.passed ? (
                  <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : item.blocking ? (
                  <XCircle size={18} className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                ) : (
                  <Info size={18} className="text-amber-500 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      <span className="tabular-nums text-slate-400 dark:text-slate-500 mr-1.5">0{idx + 1}.</span>
                      {item.title}
                    </p>
                    <span
                      className={
                        item.passed
                          ? 'text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400'
                          : item.blocking
                            ? 'text-[11px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400'
                            : 'text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400'
                      }
                    >
                      {item.passed ? 'PASS' : item.blocking ? 'FAILED' : 'WARNING'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{item.description}</p>
                  {!item.passed && item.fixHint && (
                    <p
                      className={
                        item.blocking
                          ? 'mt-2 text-xs font-medium text-red-700 dark:text-red-300'
                          : 'mt-2 text-xs font-medium text-amber-800 dark:text-amber-300'
                      }
                    >
                      {item.fixHint}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {appealPreview}

        <div className="space-y-3">
          <label className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={confirmed}
              disabled={!ready}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary-700 focus:ring-primary-500"
            />
            I have read the appeal and confirm it is correct. Once filed, it can no longer be changed.
          </label>

          {error && items && (
            <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={!ready || !confirmed || filing}
            onClick={() => void handleFile()}
            className="btn-primary w-full gap-1.5 py-3"
          >
            <Send size={15} />
            {filing ? 'Filing...' : 'File first appeal'}
          </button>

          <Link to={editPath} className="btn-secondary w-full gap-1.5">
            <ArrowLeft size={14} />
            Edit appeal
          </Link>
        </div>
      </div>
    </div>
  );
}
