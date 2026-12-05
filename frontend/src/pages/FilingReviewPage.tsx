import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { FilingStepper } from '../components/FilingStepper';
import { useRTI } from '../context/RTIContext';
import { getAuthorityById } from '../data/authorities';
import { englishApplicationText } from '../engine/applicationText';
import { ReadingCopy } from '../components/ReadingCopy';

export function FilingReviewPage() {
  const { id = '1' } = useParams();
  const navigate = useNavigate();
  const { requests, loading, submitRequest } = useRTI();
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const request = requests.find((r) => r.id === Number(id)) ?? null;

  if (loading) {
    return (
      <div className="shell py-8 w-full">
        <div className="panel p-6 text-sm text-slate-500 dark:text-slate-400">
          Loading final review...
        </div>
      </div>
    );
  }

  if (!request) {
    return <Navigate to="/filing/dashboard" replace />;
  }

  const authority = getAuthorityById(request.selectedAuthorityId);
  const canSubmit =
    Boolean(request.applicant?.otpVerified) &&
    request.payment?.status === 'SUCCESS';

  const handleSubmit = async () => {
    if (!confirmed || !canSubmit || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await submitRequest(request.id, true);
      navigate(`/filing/${request.id}/submit`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to submit application.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="shell py-8 w-full animate-slide-up">
      <Breadcrumb
        items={[
          { label: 'My RTIs', to: '/filing/dashboard' },
          { label: 'File', to: `/filing/${request.id}/applicant` },
          { label: 'Review' },
        ]}
      />

      <div className="mb-6">
        <p className="eyebrow">STEP 4 OF 5 · FINAL CHECK</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
          Review and confirm
        </h1>
      </div>

      <FilingStepper currentStep={4} requestId={request.id} />

      <div className="panel p-6 space-y-6">
        {!canSubmit && (
          <div
            role="alert"
            className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-4 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200"
          >
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>
              Complete applicant OTP verification and simulated fee payment before submitting your application.
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-4 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
            <p className="section-label">PUBLIC AUTHORITY</p>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {authority?.name ?? request.authorityMatch?.recommended.name}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {authority?.pioTitle} · {request.intent.level}
              {request.intent.stateName ? ` (${request.intent.stateName})` : ''}
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
            <p className="section-label">APPLICANT</p>
            {request.applicant ? (
              <>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {request.applicant.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {request.applicant.email} · {request.applicant.mobile} · OTP Verified
                </p>
              </>
            ) : (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                Applicant details missing
              </p>
            )}
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
            <p className="section-label">DOCUMENTS</p>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {request.documents.length > 0
                ? request.documents.map((d) => d.name).join(', ')
                : 'No supporting documents attached'}
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
            <p className="section-label">PAYMENT REFERENCE</p>
            {request.payment?.status === 'SUCCESS' ? (
              <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                ₹{request.payment.amountInr} Paid · {request.payment.transactionRef}
              </p>
            ) : (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                Payment pending
              </p>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="section-label">SECTION 6 APPLICATION TEXT</p>
            <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {englishApplicationText(request).length} / 3,000 characters
            </span>
          </div>
          <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-4 max-h-64 overflow-y-auto">
            {englishApplicationText(request)}
          </pre>
          <ReadingCopy request={request} />
        </div>

        <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 p-4 cursor-pointer">
          <input
            id="confirm-accuracy-checkbox"
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary-700 focus:ring-primary-600"
          />
          <span className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            I confirm that I am a citizen of India and that the application details above are accurate for submission under Section 6 of the RTI Act, 2005.
          </span>
        </label>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
          <Link
            to={`/filing/${request.id}/payment`}
            className="btn-secondary gap-1.5"
          >
            <ArrowLeft size={14} />
            Back to payment
          </Link>

          <button
            type="button"
            disabled={!confirmed || !canSubmit || submitting}
            onClick={() => void handleSubmit()}
            className="btn-primary gap-1.5"
          >
            <CheckCircle2 size={15} />
            {submitting ? 'Submitting...' : 'Submit RTI application'}
          </button>
        </div>
      </div>
    </div>
  );
}
