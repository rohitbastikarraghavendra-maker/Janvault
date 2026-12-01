import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  XCircle,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { FilingStepper } from '../components/FilingStepper';
import { useRTI } from '../context/RTIContext';

export function FilingPaymentPage() {
  const { id = '1' } = useParams();
  const navigate = useNavigate();
  const { requests, loading, processPayment } = useRTI();
  const [busy, setBusy] = useState(false);

  const request = requests.find((r) => r.id === Number(id)) ?? null;

  if (loading) {
    return (
      <div className="shell py-8 w-full">
        <div className="panel p-6 text-sm text-slate-500 dark:text-slate-400">
          Loading fee details...
        </div>
      </div>
    );
  }

  if (!request) {
    return <Navigate to="/filing/dashboard" replace />;
  }

  const isBplExempt = Boolean(request.applicant?.isBplExempt);
  const feeAmount = isBplExempt ? 0 : 10;
  const paymentStatus = request.payment?.status;

  const handleSimulate = async (result: 'SUCCESS' | 'FAILED') => {
    if (busy) return;
    setBusy(true);
    try {
      const updated = await processPayment(request.id, result);
      if (updated.payment?.status === 'SUCCESS') {
        navigate(`/filing/${request.id}/review`);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="shell py-8 w-full animate-slide-up">
      <Breadcrumb
        items={[
          { label: 'My RTIs', to: '/filing/dashboard' },
          { label: 'File', to: `/filing/${request.id}/applicant` },
          { label: 'Payment' },
        ]}
      />

      <div className="mb-6">
        <p className="eyebrow">STEP 3 OF 5 · APPLICATION FEE</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
          Application fee
        </h1>
      </div>

      <FilingStepper currentStep={3} requestId={request.id} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">
        {/* Left Payment Card */}
        <div className="panel p-6 space-y-5 min-w-0">
          {paymentStatus === 'FAILED' && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-4 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300"
            >
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Payment simulation failed — retry required</p>
                <p className="mt-0.5">
                  No charge was made. Click &ldquo;Simulate Payment Success (₹{feeAmount})&rdquo; below to complete the demo payment and continue to review.
                </p>
              </div>
            </div>
          )}

          {paymentStatus === 'SUCCESS' && (
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Payment recorded ({request.payment?.transactionRef})
                </p>
                <p className="mt-0.5">
                  You can re-test either outcome below or proceed directly to Review.
                </p>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="section-label">STATUTORY FEE (RTI RULES, 2005)</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                ₹{feeAmount}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {isBplExempt
                  ? 'BPL exemption claimed under Section 7(5)'
                  : 'Standard Central / State RTI application fee'}
              </p>
            </div>
            <CreditCard
              size={28}
              className="text-primary-700 dark:text-primary-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSimulate('SUCCESS')}
              className="btn-primary gap-1.5"
            >
              <CheckCircle2 size={15} />
              {isBplExempt
                ? 'Simulate Payment Success (₹0 BPL Exempt)'
                : 'Simulate Payment Success (₹10)'}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSimulate('FAILED')}
              className="btn-secondary gap-1.5 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              <XCircle size={15} />
              Simulate Payment Failure
            </button>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
            <Link
              to={`/filing/${request.id}/documents`}
              className="btn-secondary gap-1.5"
            >
              <ArrowLeft size={14} />
              Back to documents
            </Link>
            {paymentStatus === 'SUCCESS' && (
              <Link
                to={`/filing/${request.id}/review`}
                className="btn-secondary"
              >
                Continue to review &rarr;
              </Link>
            )}
          </div>
        </div>

        {/* Right Info Card */}
        <aside className="panel p-6 space-y-3 min-w-0">
          <p className="eyebrow">SIMULATED GATEWAY</p>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Demo Mode provides explicit Success and Failure controls so you can verify both happy-path checkout and payment retry handling without real UPI or card charges.
          </p>
        </aside>
      </div>
    </div>
  );
}
