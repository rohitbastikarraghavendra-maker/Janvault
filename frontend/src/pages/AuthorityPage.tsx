import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, HelpCircle } from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { useRTI } from '../context/RTIContext';
import type { AuthorityCandidate } from '../types/rti';

export function AuthorityPage() {
  const navigate = useNavigate();
  const { activeRequest, requests, loading, selectAuthority } = useRTI();
  const [saving, setSaving] = useState(false);

  if (loading) {
    return (
      <div className="shell py-8 w-full">
        <div className="panel p-6 text-sm text-slate-500 dark:text-slate-400">
          Loading authority match...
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

  if (!targetRequest || !targetRequest.authorityMatch) {
    return <Navigate to="/" replace />;
  }

  const { authorityMatch, selectedAuthorityId } = targetRequest;
  const allCandidates: AuthorityCandidate[] = [
    authorityMatch.recommended,
    ...authorityMatch.alternatives,
  ];
  const currentCandidate =
    allCandidates.find((c) => c.id === selectedAuthorityId) ??
    authorityMatch.recommended;
  const otherCandidates = allCandidates.filter(
    (c) => c.id !== currentCandidate.id
  );

  const handleSelectCandidate = async (authorityId: string) => {
    if (saving || authorityId === currentCandidate.id) return;
    setSaving(true);
    try {
      await selectAuthority(targetRequest.id, authorityId);
    } finally {
      setSaving(false);
    }
  };

  const handleUseAuthority = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await selectAuthority(targetRequest.id, currentCandidate.id);
      navigate('/draft');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="shell py-8 w-full animate-slide-up">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'Start a request', to: '/suitability' },
          { label: 'Authority' },
        ]}
      />

      <div className="mb-6">
        <p className="eyebrow">STEP 2 · AUTHORITY MATCH</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
          We found the most likely record-holder.
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">
        {/* Left Column: Selected / Recommended Authority */}
        <div className="panel p-6 space-y-5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider tabular-nums text-emerald-700 dark:text-emerald-400">
              {currentCandidate.score}% MATCH · {currentCandidate.confidenceLabel}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {currentCandidate.level}
              {currentCandidate.stateName ? ` · ${currentCandidate.stateName}` : ''}
            </span>
          </div>

          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              {currentCandidate.name}
            </h2>

            {/* Green confidence progress bar */}
            <div className="mt-3 h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${currentCandidate.score}%` }}
              />
            </div>
          </div>

          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {currentCandidate.description}
          </p>

          <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs">
            <div>
              <span className="section-label">ADDRESSED TO</span>
              <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                {currentCandidate.pioTitle}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                {currentCandidate.pioAddress}
              </p>
            </div>
            {currentCandidate.department && (
              <div>
                <span className="section-label">DEPARTMENT</span>
                <p className="mt-0.5 text-slate-700 dark:text-slate-300">
                  {currentCandidate.department}
                </p>
              </div>
            )}
            {currentCandidate.ministry && (
              <div>
                <span className="section-label">MINISTRY / GOVERNMENT</span>
                <p className="mt-0.5 text-slate-700 dark:text-slate-300">
                  {currentCandidate.ministry}
                </p>
              </div>
            )}
          </div>

          <div className="flex items-start gap-2 text-sm text-emerald-800 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-lg p-3.5">
            <CheckCircle2
              size={16}
              className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
            />
            <span>{currentCandidate.rationale}</span>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleUseAuthority()}
              disabled={saving}
              className="btn-primary gap-1.5"
            >
              {saving ? 'Preparing draft...' : 'Use this authority'}
              <ArrowRight size={15} />
            </button>
            <Link to="/suitability" className="btn-secondary gap-1.5">
              <ArrowLeft size={14} />
              Back to suitability
            </Link>
          </div>
        </div>

        {/* Right Column: Explainer + Clarifying Question / Alternatives */}
        <aside className="space-y-5 min-w-0">
          <div className="panel p-6">
            <p className="eyebrow">WHY THIS AUTHORITY?</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {authorityMatch.whyThisAuthority}
            </p>
          </div>

          <div className="panel p-6 space-y-4">
            <p className="eyebrow">OTHER POSSIBLE AUTHORITIES</p>

            {authorityMatch.clarifyingQuestion && (
              <div className="rounded-lg bg-primary-50/80 dark:bg-primary-950/40 border border-primary-200 dark:border-primary-800 p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <HelpCircle
                    size={16}
                    className="text-primary-700 dark:text-primary-400 shrink-0 mt-0.5"
                  />
                  <p className="text-xs font-semibold leading-relaxed text-primary-900 dark:text-primary-100">
                    {authorityMatch.clarifyingQuestion.prompt}
                  </p>
                </div>

                <div className="space-y-2">
                  {authorityMatch.clarifyingQuestion.options.map((opt) => {
                    const active = opt.authorityId === currentCandidate.id;
                    return (
                      <button
                        key={opt.authorityId}
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSelectCandidate(opt.authorityId)}
                        className={
                          active
                            ? 'w-full text-left rounded-lg border border-primary-600 bg-white dark:bg-slate-900 p-2.5 text-xs font-semibold text-primary-800 dark:text-primary-200 ring-2 ring-primary-200 dark:ring-primary-800'
                            : 'w-full text-left rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 hover:border-primary-400 p-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors'
                        }
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {otherCandidates.length > 0 ? (
              <div className="space-y-2.5">
                {otherCandidates.map((alt) => (
                  <button
                    key={alt.id}
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSelectCandidate(alt.id)}
                    className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-700 hover:border-primary-400 dark:hover:border-primary-600 p-3 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {alt.name}
                      </span>
                      <span className="text-xs font-bold tabular-nums text-primary-700 dark:text-primary-400">
                        {alt.score}%
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {alt.description}
                    </p>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No close alternative authorities — high-confidence single-authority match.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
