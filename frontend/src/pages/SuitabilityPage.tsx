import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { useRTI } from '../context/RTIContext';

export function SuitabilityPage() {
  const navigate = useNavigate();
  const { activeRequest, requests, loading, analyzeQuestion } = useRTI();
  const [reframing, setReframing] = useState(false);

  if (loading) {
    return (
      <div className="shell py-8 w-full">
        <div className="panel p-6 text-sm text-slate-500 dark:text-slate-400">
          Loading suitability analysis...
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

  const { intent, suitability, rawQuestion } = targetRequest;
  const isSuitable = suitability.isSuitable;

  const handleReframe = async () => {
    if (!suitability.grievanceGuidance?.reframeSuggestion || reframing) return;
    setReframing(true);
    try {
      await analyzeQuestion(
        suitability.grievanceGuidance.reframeSuggestion,
        targetRequest.id
      );
    } finally {
      setReframing(false);
    }
  };

  return (
    <div className="shell py-8 w-full animate-slide-up">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'Start a request', to: '/' },
          { label: 'Suitability' },
        ]}
      />

      <div className="mb-6">
        <p className="eyebrow">STEP 1 · SCREENING</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
          Is an RTI the right route?
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">
        {/* Left Column: Verdict or Grievance Warning */}
        <div className="space-y-5 min-w-0">
          {isSuitable ? (
            <div className="panel p-6 border-l-4 border-l-emerald-600">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  size={20}
                  className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                />
                <div className="min-w-0">
                  <p className="eyebrow text-emerald-700 dark:text-emerald-400">
                    RTI SUITABILITY
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                    {suitability.headline}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {suitability.explanation}
                  </p>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
                <p className="section-label">YOUR QUESTION</p>
                <p className="mt-1.5 text-sm text-slate-800 dark:text-slate-200 leading-relaxed break-words">
                  {rawQuestion}
                </p>

                {intent.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {intent.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-1 rounded-full text-xs font-medium bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-800 text-primary-700 dark:text-primary-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="panel p-6 border-l-4 border-l-amber-500">
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    size={20}
                    className="text-amber-500 shrink-0 mt-0.5"
                  />
                  <div className="min-w-0">
                    <p className="eyebrow text-amber-700 dark:text-amber-400">
                      {suitability.route === 'grievance'
                        ? 'GRIEVANCE REDIRECT'
                        : 'CLARIFICATION NEEDED'}
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                      {suitability.headline}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {suitability.explanation}
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <p className="section-label">YOUR QUESTION</p>
                  <p className="mt-1.5 text-sm text-slate-800 dark:text-slate-200 leading-relaxed break-words">
                    {rawQuestion}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300">
                      Language: {intent.language === 'hi' ? 'Hindi' : intent.language === 'mixed' ? 'Hindi + English' : 'English'}
                    </span>
                    {intent.period && (
                      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {intent.period}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {suitability.grievanceGuidance && (
                <div className="panel p-6 space-y-4">
                  <div>
                    <p className="section-label">RECOMMENDED GRIEVANCE PORTAL</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {suitability.grievanceGuidance.portalName}
                    </p>
                    <a
                      href={suitability.grievanceGuidance.portalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-primary-700 dark:text-primary-400 hover:underline"
                    >
                      Open {suitability.grievanceGuidance.portalUrl}
                      <ExternalLink size={12} />
                    </a>
                  </div>

                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                    <p className="eyebrow">OR CONVERT INTO AN RTI FOR RECORDS</p>
                    <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
                      {suitability.grievanceGuidance.reframeSuggestion}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleReframe()}
                      disabled={reframing}
                      className="mt-3 btn-primary gap-1.5"
                    >
                      <RefreshCw size={15} />
                      {reframing ? 'Reframing...' : 'Reframe as RTI'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: What RTI is for */}
        <aside className="panel p-6 space-y-4 min-w-0">
          <p className="eyebrow">WHAT RTI IS FOR</p>

          <div>
            <p className="section-label">SUBJECT</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {intent.subject}
            </p>
          </div>

          <div>
            <p className="section-label">LEVEL</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {intent.level}
              {intent.stateName ? ` (${intent.stateName})` : ''}
            </p>
          </div>

          {intent.period && (
            <div>
              <p className="section-label">TIME PERIOD</p>
              <p className="mt-1 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {intent.period}
              </p>
            </div>
          )}

          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
            RTI requests obtain existing records, budgets, contracts, and inspection reports under Section 2(f). For physical repairs or personal grievances, use CPGRAMS or your municipal portal.
          </p>

          <div className="pt-2 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={!isSuitable}
              onClick={() => navigate('/authority')}
              className="btn-primary w-full gap-1.5"
            >
              Continue to authority
              <ArrowRight size={15} />
            </button>
            <Link to="/" className="btn-secondary w-full gap-1.5">
              <ArrowLeft size={14} />
              Change my request
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
