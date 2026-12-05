import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  Languages,
  RefreshCw,
  Scissors,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { useRTI } from '../context/RTIContext';
import { LANGUAGE_NAMES_EN } from '../services/api';
import type {
  GrievanceContact,
  IntentSignals,
  RequestSegment,
  RTIRequest,
} from '../types/rti';

function languageName(language: IntentSignals['language']): string {
  if (language === 'mixed') return 'Mixed script';
  return LANGUAGE_NAMES_EN[language];
}

const SEGMENT_STYLES: Record<RequestSegment['kind'], { label: string; className: string; badge: string }> = {
  rti: {
    label: 'RTI request',
    className: 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30',
    badge: 'bg-emerald-600 text-white',
  },
  grievance: {
    label: 'Grievance',
    className: 'border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30',
    badge: 'bg-amber-500 text-white',
  },
  context: {
    label: 'Context',
    className: 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950',
    badge: 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200',
  },
};

function QuestionBlock({ request }: { request: RTIRequest }) {
  const { rawQuestion, englishQuestion, translationStatus, intent } = request;
  return (
    <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
      <p className="section-label">YOUR QUESTION</p>
      <p
        lang={request.inputLanguage}
        className="mt-1.5 text-sm text-slate-800 dark:text-slate-200 leading-relaxed break-words"
      >
        {rawQuestion}
      </p>

      {englishQuestion && (
        <div className="mt-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3">
          <p className="section-label flex items-center gap-1.5">
            <Languages size={12} />
            ENGLISH TRANSLATION · USED FOR ANALYSIS
          </p>
          <p className="mt-1 text-sm text-slate-700 dark:text-slate-300 leading-relaxed break-words">
            {englishQuestion}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Your RTI application is drafted and filed in English. You can read the draft in {LANGUAGE_NAMES_EN[request.inputLanguage ?? 'en']} on the draft page.
          </p>
        </div>
      )}

      {translationStatus === 'unavailable' && (
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          This {languageName(intent.language)} question was not translated to English. Analyze it again once the language service is running.
        </p>
      )}
    </div>
  );
}

function ContactCard({ contact, title }: { contact: GrievanceContact; title: string }) {
  return (
    <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 text-xs">
      <p className="section-label flex items-center gap-1.5">
        <Building2 size={12} />
        {title}
      </p>
      <div>
        <span className="section-label">OFFICE</span>
        <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">{contact.authorityName}</p>
      </div>
      {contact.department && (
        <div>
          <span className="section-label">DEPARTMENT</span>
          <p className="mt-0.5 text-slate-700 dark:text-slate-300">{contact.department}</p>
        </div>
      )}
      <div>
        <span className="section-label">MINISTRY / GOVERNMENT</span>
        <p className="mt-0.5 text-slate-700 dark:text-slate-300">
          {contact.ministry ? `${contact.ministry} · ${contact.level}` : contact.level}
        </p>
      </div>
    </div>
  );
}

export function SuitabilityPage() {
  const navigate = useNavigate();
  const { activeRequest, requests, loading, analyzeQuestion } = useRTI();
  const [reframing, setReframing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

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

  const { intent, suitability, authorityMatch } = targetRequest;
  const isSuitable = suitability.isSuitable;
  const isMixed = suitability.route === 'mixed';
  const guidance = suitability.grievanceGuidance;

  const reanalyze = async (text: string) => {
    if (!text.trim() || reframing) return;
    setReframing(true);
    setActionError(null);
    try {
      await analyzeQuestion(text, targetRequest.id, {
        inputLanguage: targetRequest.inputLanguage,
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update your request.');
    } finally {
      setReframing(false);
    }
  };

  const handleReframe = () => {
    if (!guidance?.reframeSuggestion) return;
    const text = isMixed && suitability.rtiPortion
      ? `${suitability.rtiPortion} ${guidance.reframeSuggestion}`
      : guidance.reframeSuggestion;
    void reanalyze(text);
  };

  const handleRemoveGrievance = () => {
    if (suitability.rtiPortion) void reanalyze(suitability.rtiPortion);
  };

  const rtiHandler = authorityMatch && suitability.route !== 'grievance' ? authorityMatch.recommended : null;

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
        {/* Left Column: Verdict, Mixed Split, or Grievance Warning */}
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

              <QuestionBlock request={targetRequest} />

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
                      {isMixed
                        ? 'MIXED REQUEST · GRIEVANCE + RTI'
                        : suitability.route === 'grievance'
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

                <QuestionBlock request={targetRequest} />

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300">
                    Language: {languageName(intent.language)}
                  </span>
                  {intent.period && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {intent.period}
                    </span>
                  )}
                </div>
              </div>

              {isMixed && suitability.segments && (
                <div className="panel p-6 space-y-4">
                  <div>
                    <p className="eyebrow">HOW WE SPLIT YOUR REQUEST</p>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      Each sentence was checked on its own. Grievance sentences ask for action; RTI sentences ask for records.
                    </p>
                  </div>

                  <ul className="space-y-2">
                    {suitability.segments.map((segment, idx) => {
                      const style = SEGMENT_STYLES[segment.kind];
                      return (
                        <li
                          key={`${idx}-${segment.text.slice(0, 16)}`}
                          className={`rounded-lg border p-3 ${style.className}`}
                        >
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${style.badge}`}
                          >
                            {style.label}
                          </span>
                          <p className="mt-1.5 text-sm text-slate-800 dark:text-slate-200 leading-relaxed break-words">
                            {segment.text}
                          </p>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="pt-1 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={handleRemoveGrievance}
                      disabled={reframing || !suitability.rtiPortion}
                      className="btn-primary gap-1.5"
                    >
                      <Scissors size={15} />
                      {reframing ? 'Updating...' : 'Remove grievance part and continue'}
                    </button>
                    {guidance?.reframeSuggestion && (
                      <button
                        type="button"
                        onClick={handleReframe}
                        disabled={reframing}
                        className="btn-secondary gap-1.5"
                      >
                        <RefreshCw size={14} />
                        Turn grievance into a records request
                      </button>
                    )}
                  </div>
                </div>
              )}

              {actionError && (
                <p
                  role="alert"
                  className="rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 px-3 py-2 text-xs text-red-700 dark:text-red-300"
                >
                  {actionError}
                </p>
              )}

              {guidance && (
                <div className="panel p-6 space-y-4">
                  <div>
                    <p className="section-label">
                      {isMixed ? 'WHERE TO TAKE THE GRIEVANCE PART' : 'RECOMMENDED GRIEVANCE PORTAL'}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {guidance.portalName}
                    </p>
                    <a
                      href={guidance.portalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-primary-700 dark:text-primary-400 hover:underline"
                    >
                      Open {guidance.portalUrl}
                      <ExternalLink size={12} />
                    </a>
                  </div>

                  {guidance.contact && (
                    <ContactCard contact={guidance.contact} title="FILE THE GRIEVANCE WITH" />
                  )}

                  {!isMixed && (
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                      <p className="eyebrow">OR CONVERT INTO AN RTI FOR RECORDS</p>
                      <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
                        {guidance.reframeSuggestion}
                      </p>
                      <button
                        type="button"
                        onClick={handleReframe}
                        disabled={reframing}
                        className="mt-3 btn-primary gap-1.5"
                      >
                        <RefreshCw size={15} />
                        {reframing ? 'Reframing...' : 'Reframe as RTI'}
                      </button>
                    </div>
                  )}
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

          {rtiHandler && (isSuitable || isMixed) && (
            <ContactCard
              title={isMixed ? 'RTI PART GOES TO' : 'RTI GOES TO'}
              contact={{
                authorityName: rtiHandler.name,
                ministry: rtiHandler.ministry,
                department: rtiHandler.department,
                level: rtiHandler.level,
              }}
            />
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
            {isMixed && (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Remove the grievance part first to continue with your RTI.
              </p>
            )}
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
