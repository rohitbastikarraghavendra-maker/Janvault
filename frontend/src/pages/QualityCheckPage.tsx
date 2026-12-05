import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { useRTI } from '../context/RTIContext';
import { runQualityChecks } from '../engine/qualityChecker';
import { englishApplicationText } from '../engine/applicationText';

export function QualityCheckPage() {
  const navigate = useNavigate();
  const { activeRequest, requests, loading, markReadyToFile } = useRTI();
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="shell py-8 w-full">
        <div className="panel p-6 text-sm text-slate-500 dark:text-slate-400">
          Running statutory checks...
        </div>
      </div>
    );
  }

  const targetRequest =
    activeRequest &&
    (activeRequest.status === 'DRAFT' || activeRequest.status === 'READY_TO_FILE')
      ? activeRequest
      : requests.find(
          (r) => r.status === 'DRAFT' || r.status === 'READY_TO_FILE'
        ) ?? null;

  if (!targetRequest) {
    return <Navigate to="/" replace />;
  }

  const checks = runQualityChecks({
    selectedAuthorityId: targetRequest.selectedAuthorityId,
    intent: targetRequest.intent,
    draftText: englishApplicationText(targetRequest),
  });
  const allPassed = checks.every((c) => c.passed);

  const handleContinue = async () => {
    if (!allPassed || submitting) return;
    setSubmitting(true);
    try {
      await markReadyToFile(targetRequest.id);
      navigate('/ready-to-file');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="shell py-8 w-full animate-slide-up">
      <div className="max-w-3xl mx-auto">
        <Breadcrumb
          items={[
            { label: 'Home', to: '/' },
            { label: 'Draft', to: '/draft' },
            { label: 'Review' },
          ]}
        />

        <div className="mb-6">
          <p className="eyebrow">PRE-FILING QUALITY CHECKS</p>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
            Review your request.
          </h1>
        </div>

        {/* Left-accent status banner */}
        {allPassed ? (
          <div className="panel p-5 border-l-4 border-l-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 mb-6 flex items-start gap-3">
            <CheckCircle2
              size={20}
              className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
            />
            <div>
              <h2 className="text-base font-bold text-emerald-900 dark:text-emerald-200">
                Ready to file
              </h2>
              <p className="mt-1 text-sm text-emerald-800 dark:text-emerald-300">
                All five statutory checks passed. Your RTI application meets Section 6 formatting and character-limit standards.
              </p>
            </div>
          </div>
        ) : (
          <div className="panel p-5 border-l-4 border-l-amber-500 bg-amber-50/80 dark:bg-amber-950/30 mb-6 flex items-start gap-3">
            <AlertTriangle
              size={20}
              className="text-amber-500 shrink-0 mt-0.5"
            />
            <div>
              <h2 className="text-base font-bold text-amber-900 dark:text-amber-200">
                Action needed
              </h2>
              <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">
                One or more statutory checks failed. Fix the flagged issue(s) in your draft before proceeding to filing.
              </p>
            </div>
          </div>
        )}

        {/* 5-row statutory checklist */}
        <div className="panel divide-y divide-slate-200 dark:divide-slate-800 mb-6">
          {checks.map((item, idx) => (
            <div key={item.id} className="p-5 flex items-start gap-3.5">
              {item.passed ? (
                <CheckCircle2
                  size={18}
                  className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                />
              ) : (
                <XCircle
                  size={18}
                  className="text-red-600 dark:text-red-400 shrink-0 mt-0.5"
                />
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    <span className="tabular-nums text-slate-400 dark:text-slate-500 mr-1.5">
                      0{idx + 1}.
                    </span>
                    {item.title}
                  </p>
                  <span
                    className={
                      item.passed
                        ? 'text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400'
                        : 'text-[11px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400'
                    }
                  >
                    {item.passed ? 'PASS' : 'FAILED'}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.description}
                </p>
                {!item.passed && item.fixHint && (
                  <p className="mt-2 text-xs font-medium text-red-700 dark:text-red-300">
                    {item.fixHint}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <button
            type="button"
            disabled={!allPassed || submitting}
            onClick={() => void handleContinue()}
            className="btn-primary w-full gap-1.5 py-3"
          >
            {submitting ? 'Preparing...' : 'Continue to filing'}
            <ArrowRight size={15} />
          </button>

          <Link to="/draft" className="btn-secondary w-full gap-1.5">
            <ArrowLeft size={14} />
            Edit draft
          </Link>
        </div>
      </div>
    </div>
  );
}
