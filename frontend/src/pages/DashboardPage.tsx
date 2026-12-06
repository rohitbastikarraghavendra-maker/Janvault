import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  FileSearch,
  FileText,
  Plus,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { useRTI } from '../context/RTIContext';
import { AUTHORITIES, getAuthorityById } from '../data/authorities';
import type { RequestStatus, RTIRequest } from '../types/rti';

function getStatusBadgeClasses(status: RequestStatus): string {
  switch (status) {
    case 'READY_TO_FILE':
      return 'bg-primary-50 dark:bg-primary-950/60 border-primary-200 dark:border-primary-800 text-primary-700 dark:text-primary-300';
    case 'SUBMITTED':
      return 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300';
    case 'OVERDUE':
      return 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300';
    case 'RESPONSE_RECEIVED':
      return 'bg-primary-50 dark:bg-primary-950/60 border-primary-300 dark:border-primary-700 text-primary-800 dark:text-primary-200';
    case 'APPEAL_FILED':
      return 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200';
    case 'APPEAL_PREPARED':
      return 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300';
    case 'DRAFT':
    default:
      return 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300';
  }
}

function getStatusLabel(status: RequestStatus): string {
  switch (status) {
    case 'READY_TO_FILE':
      return 'READY TO FILE';
    case 'APPEAL_PREPARED':
      return 'APPEAL PREPARED';
    case 'RESPONSE_RECEIVED':
      return 'REPLY RECEIVED';
    case 'APPEAL_FILED':
      return 'APPEAL FILED';
    default:
      return status;
  }
}

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    requests,
    effectiveDateLabel,
    loading,
    setActiveRequest,
    advanceDemoClock,
    runThirtyDayDemo,
    resetDemo,
  } = useRTI();
  const [clockBusy, setClockBusy] = useState(false);

  const activeCount = requests.filter((r) => r.status === 'SUBMITTED').length;
  const overdueCount = requests.filter((r) => r.status === 'OVERDUE').length;
  const submittedCount = requests.filter(
    (r) =>
      r.status === 'SUBMITTED' ||
      r.status === 'OVERDUE' ||
      r.status === 'RESPONSE_RECEIVED' ||
      r.status === 'APPEAL_PREPARED' ||
      r.status === 'APPEAL_FILED'
  ).length;

  const readyRequest = requests.find((r) => r.status === 'READY_TO_FILE');
  const draftRequest = requests.find((r) => r.status === 'DRAFT');
  const jumpToFilingPath = readyRequest
    ? `/filing/${readyRequest.id}/applicant`
    : draftRequest
      ? '/suitability'
      : '/';

  const handleClockAction = async (fn: () => Promise<unknown>) => {
    if (clockBusy) return;
    setClockBusy(true);
    try {
      await fn();
    } finally {
      setClockBusy(false);
    }
  };

  const handleOpenRequest = async (req: RTIRequest) => {
    await setActiveRequest(req.id);
    if (req.status === 'READY_TO_FILE') {
      navigate(`/filing/${req.id}/applicant`);
      return;
    }
    if (
      req.status === 'SUBMITTED' ||
      req.status === 'OVERDUE' ||
      req.status === 'RESPONSE_RECEIVED' ||
      req.status === 'APPEAL_PREPARED' ||
      req.status === 'APPEAL_FILED'
    ) {
      navigate(`/filing/${req.id}`);
      return;
    }
    navigate('/suitability');
  };

  const handleOpenPage = async (req: RTIRequest, path: string) => {
    await setActiveRequest(req.id);
    navigate(path);
  };

  return (
    <div className="shell py-8 w-full animate-slide-up space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: 'Home', to: '/' },
            { label: 'My RTIs' },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="eyebrow">TRACKER &amp; DEMO CLOCK</p>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
              My RTIs
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/" className="btn-primary gap-1.5">
              <Plus size={15} />
              New request
            </Link>
            <Link to={jumpToFilingPath} className="btn-secondary gap-1.5">
              Jump to filing
              <ArrowRight size={14} />
            </Link>
            <Link to="/check-reply" className="btn-secondary gap-1.5">
              <FileSearch size={14} />
              Check a reply
            </Link>
          </div>
        </div>
      </div>

      {/* Demo Clock Bar */}
      <div className="panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs">
            <Calendar
              size={14}
              className="text-primary-700 dark:text-primary-400 shrink-0"
            />
            <span className="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              DEMO DATE
            </span>
            <span className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {effectiveDateLabel}
            </span>
          </div>

          <button
            type="button"
            disabled={clockBusy}
            onClick={() => void handleClockAction(() => advanceDemoClock(7))}
            className="btn-secondary px-3 py-1.5 text-xs tabular-nums"
          >
            +7d
          </button>

          <button
            type="button"
            disabled={clockBusy}
            onClick={() => void handleClockAction(() => advanceDemoClock(31))}
            className="btn-secondary px-3 py-1.5 text-xs tabular-nums"
          >
            +31d
          </button>

          <button
            type="button"
            disabled={clockBusy}
            onClick={() => void handleClockAction(() => runThirtyDayDemo())}
            className="btn-primary px-3.5 py-1.5 text-xs gap-1.5"
          >
            <Clock size={13} />
            Run 30-day demo &rarr;
          </button>
        </div>

        <button
          type="button"
          disabled={clockBusy}
          onClick={() => void handleClockAction(() => resetDemo())}
          className="btn-secondary px-3 py-1.5 text-xs gap-1.5"
        >
          <RotateCcw size={13} />
          Reset demo
        </button>
      </div>

      {/* 3 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="panel p-5">
          <p className="section-label">ACTIVE</p>
          <p
            data-testid="kpi-active"
            className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100"
          >
            {activeCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Within 30-day response window
          </p>
        </div>

        <div className="panel p-5">
          <p className="section-label text-red-600 dark:text-red-400">OVERDUE</p>
          <p
            data-testid="kpi-overdue"
            className="mt-2 text-2xl font-extrabold tabular-nums text-red-600 dark:text-red-400"
          >
            {overdueCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Eligible for Section 19(1) Appeal
          </p>
        </div>

        <div className="panel p-5">
          <p className="section-label">SUBMITTED</p>
          <p
            data-testid="kpi-submitted"
            className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100"
          >
            {submittedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Total filed applications
          </p>
        </div>
      </div>

      {/* Your requests clickable list */}
      <div className="panel overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <p className="section-label">YOUR REQUESTS</p>
          <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {requests.length} {requests.length === 1 ? 'request' : 'requests'}
          </span>
        </div>

        {loading ? (
          <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
            Loading requests...
          </div>
        ) : requests.length === 0 ? (
          <div className="p-6 text-sm text-slate-600 dark:text-slate-300">
            No RTI requests yet. Start a new request from the home page or click Reset demo.
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {requests.map((req) => {
              const authority = getAuthorityById(req.selectedAuthorityId);
              const authorityName =
                authority?.name ??
                req.authorityMatch?.recommended.name ??
                'Pending authority match';
              const score = req.authorityMatch?.recommended.score;

              return (
                <li key={req.id}>
                  <button
                    type="button"
                    onClick={() => void handleOpenRequest(req)}
                    className="w-full text-left px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100">
                          {req.registrationNumber ?? `Request #${req.id}`}
                        </span>
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${getStatusBadgeClasses(
                            req.status
                          )}`}
                        >
                          {getStatusLabel(req.status)}
                        </span>
                      </div>

                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 break-words">
                        {req.rawQuestion}
                      </p>

                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {authorityName}
                        {score !== undefined ? ` (${score}%)` : ''}
                        {req.dueDate ? ` · Due ${req.dueDate}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-xs font-semibold text-primary-700 dark:text-primary-400">
                      <span>Next: {req.nextAction}</span>
                      <ArrowRight size={14} />
                    </div>
                  </button>
                  <div className="px-6 pb-4 -mt-1 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOpenPage(req, `/filing/${req.id}`)}
                      className="btn-secondary px-3 py-1.5 text-xs gap-1.5"
                    >
                      <FileText size={13} />
                      Application details
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleOpenPage(req, `/filing/${req.id}/reply`)}
                      className="btn-secondary px-3 py-1.5 text-xs gap-1.5"
                    >
                      <FileSearch size={13} />
                      Check reply
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Bottom 2-col Transparency Card */}
      <div className="panel p-6">
        <p className="eyebrow mb-4">WHAT IS REAL AND WHAT IS SIMULATED</p>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 size={16} />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Real / Deterministic
              </h2>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Intent signal extraction (in English; Hindi and Kannada requests are translated first), Suitability &amp; Jurisdiction rules engine (Central vs. State, RTI vs. grievance), weighted Authority Recommendation over a curated {AUTHORITIES.length - 1}-authority registry, and the offensive-word and garbled-text check run deterministically on your input.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-primary-700 dark:text-primary-400">
              <Sparkles size={16} />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Simulated (Browser-Only)
              </h2>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Mobile OTP (accepts demo code <span className="font-mono font-semibold">123456</span>; no SMS sent), statutory ₹10 Payment (explicit Success / Failure buttons), Government Submission (<span className="font-mono">RTI/YYYY/NNNNN</span>), and Synthetic Status Timeline driven by the Demo Date clock.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
