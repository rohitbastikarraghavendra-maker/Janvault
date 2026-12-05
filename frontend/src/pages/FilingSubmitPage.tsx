import { Link, Navigate, useParams } from 'react-router-dom';
import { CheckCircle2, Download, LayoutDashboard, Clock } from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { FilingStepper } from '../components/FilingStepper';
import { useRTI } from '../context/RTIContext';
import { getAuthorityById } from '../data/authorities';
import { formatDemoDisplayDate } from '../services/api';
import { englishApplicationText } from '../engine/applicationText';

export function FilingSubmitPage() {
  const { id = '1' } = useParams();
  const { requests, loading } = useRTI();

  const request = requests.find((r) => r.id === Number(id)) ?? null;

  if (loading) {
    return (
      <div className="shell py-8 w-full">
        <div className="panel p-6 text-sm text-slate-500 dark:text-slate-400">
          Loading submission receipt...
        </div>
      </div>
    );
  }

  if (!request) {
    return <Navigate to="/filing/dashboard" replace />;
  }

  if (!request.registrationNumber || !request.filedAt || !request.dueDate) {
    return <Navigate to={`/filing/${request.id}/review`} replace />;
  }

  const registrationNumber = request.registrationNumber;
  const authority = getAuthorityById(request.selectedAuthorityId);
  const authorityName =
    authority?.name ??
    request.authorityMatch?.recommended.name ??
    'Public Authority';
  const filedLabel = formatDemoDisplayDate(request.filedAt);
  const dueLabel = formatDemoDisplayDate(request.dueDate);

  const handleDownloadReceipt = () => {
    const receiptText = `RTI NAVIGATOR — SIMULATED FILING RECEIPT
========================================
Registration Number: ${registrationNumber}
Filing Date:         ${filedLabel}
30-Day Due Date:     ${dueLabel} (Section 7(1))
Public Authority:    ${authorityName}
Applicant:           ${request.applicant?.name ?? 'Demo Applicant'} (${request.applicant?.email ?? ''})
Fee Paid:            Rs. ${request.payment?.amountInr ?? 10}/- (${request.payment?.transactionRef ?? 'DEMO'})

--- SECTION 6 APPLICATION ---
${englishApplicationText(request)}
`;
    const blob = new Blob([receiptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${registrationNumber.replace(/\//g, '-')}-receipt.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="shell py-8 w-full animate-slide-up">
      <Breadcrumb
        items={[
          { label: 'My RTIs', to: '/filing/dashboard' },
          { label: 'File', to: `/filing/${request.id}/applicant` },
          { label: 'Submit' },
        ]}
      />

      <div className="mb-6">
        <p className="eyebrow">STEP 5 OF 5 · SUBMITTED</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
          Application submitted
        </h1>
      </div>

      <FilingStepper currentStep={5} requestId={request.id} />

      <div className="panel p-6 sm:p-8 border-l-4 border-l-emerald-600 space-y-6">
        <div className="flex items-start gap-3">
          <CheckCircle2
            size={24}
            className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
          />
          <div>
            <p className="eyebrow text-emerald-700 dark:text-emerald-400">
              DEMO REGISTRATION CONFIRMED
            </p>
            <h2 className="mt-1 text-2xl font-extrabold font-mono text-slate-900 dark:text-slate-100">
              {request.registrationNumber}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Your RTI application has been recorded locally in Demo Mode and assigned a 30-day statutory response tracker.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div>
            <p className="section-label">FILING DATE</p>
            <p className="mt-1 text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {filedLabel}
            </p>
          </div>
          <div>
            <p className="section-label">30-DAY STATUTORY DEADLINE</p>
            <p className="mt-1 text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {dueLabel}
            </p>
          </div>
          <div>
            <p className="section-label">PUBLIC AUTHORITY</p>
            <p className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
              {authorityName}
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadReceipt}
            className="btn-secondary gap-1.5"
          >
            <Download size={15} />
            Download receipt (.txt)
          </button>
          <Link
            to={`/filing/${request.id}`}
            className="btn-secondary gap-1.5"
          >
            <Clock size={15} />
            View request detail
          </Link>
          <Link to="/filing/dashboard" className="btn-primary gap-1.5">
            <LayoutDashboard size={15} />
            Go to My RTIs
          </Link>
        </div>
      </div>
    </div>
  );
}
