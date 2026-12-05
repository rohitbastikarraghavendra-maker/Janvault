import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FileEdit } from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { FilingStepper } from '../components/FilingStepper';
import { useRTI } from '../context/RTIContext';
import { getAuthorityById } from '../data/authorities';
import { runQualityChecks } from '../engine/qualityChecker';
import { englishApplicationText } from '../engine/applicationText';

export function ReadyToFilePage() {
  const navigate = useNavigate();
  const { activeRequest, requests, loading } = useRTI();

  if (loading) {
    return (
      <div className="shell py-8 w-full">
        <div className="panel p-6 text-sm text-slate-500 dark:text-slate-400">
          Loading filing summary...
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

  const authority = getAuthorityById(targetRequest.selectedAuthorityId);
  const checks = runQualityChecks({
    selectedAuthorityId: targetRequest.selectedAuthorityId,
    intent: targetRequest.intent,
    draftText: englishApplicationText(targetRequest),
  });
  const allPassed = checks.every((c) => c.passed);

  if (!allPassed) {
    return <Navigate to="/quality-check" replace />;
  }

  return (
    <div className="shell py-8 w-full animate-slide-up">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'Draft', to: '/draft' },
          { label: 'Ready to file' },
        ]}
      />

      <div className="mb-6">
        <p className="eyebrow">PRE-FILING SUMMARY</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
          Ready to file.
        </h1>
      </div>

      <FilingStepper currentStep={0} requestId={targetRequest.id} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">
        {/* Left Column: Summary Card */}
        <div className="panel p-6 space-y-5 min-w-0">
          <div className="grid gap-4 sm:grid-cols-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <p className="section-label">AUTHORITY</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                {authority?.name ?? targetRequest.authorityMatch?.recommended.name ?? 'Selected Authority'}
              </p>
            </div>
            <div>
              <p className="section-label">JURISDICTION</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                {targetRequest.intent.level}
                {targetRequest.intent.stateName ? ` (${targetRequest.intent.stateName})` : ''}
              </p>
            </div>
            <div>
              <p className="section-label">SUBJECT</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                {targetRequest.intent.subject}
              </p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="section-label">REQUEST TEXT</p>
              <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
                {englishApplicationText(targetRequest).length} / 3,000 characters
              </span>
            </div>
            <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-4 max-h-80 overflow-y-auto">
              {englishApplicationText(targetRequest)}
            </pre>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
            <Link to="/draft" className="btn-secondary gap-1.5">
              <FileEdit size={14} />
              Edit draft
            </Link>
            <button
              type="button"
              onClick={() => navigate(`/filing/${targetRequest.id}/applicant`)}
              className="btn-primary gap-1.5"
            >
              Start filing wizard
              <ArrowRight size={15} />
            </button>
          </div>
        </div>

        {/* Right Column: 5-tick READINESS Card */}
        <aside className="panel p-6 space-y-4 min-w-0">
          <p className="eyebrow text-emerald-700 dark:text-emerald-400">READINESS</p>
          <ul className="space-y-2.5">
            {checks.map((item) => (
              <li key={item.id} className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                <CheckCircle2
                  size={16}
                  className="text-emerald-600 dark:text-emerald-400 shrink-0"
                />
                <span>{item.title}</span>
              </li>
            ))}
          </ul>
          <p className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Next: enter applicant details, verify demo OTP (123456), attach optional annexures, simulate the ₹10 fee, and generate your RTI registration number.
          </p>
        </aside>
      </div>
    </div>
  );
}
