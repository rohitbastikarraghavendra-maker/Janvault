import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { FilingStepper } from '../components/FilingStepper';
import { useRTI } from '../context/RTIContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_RE = /^\d{10}$/;

export function FilingApplicantPage() {
  const { id = '1' } = useParams();
  const navigate = useNavigate();
  const { requests, loading, saveApplicant } = useRTI();

  const request = requests.find((r) => r.id === Number(id)) ?? null;

  const [formState, setFormState] = useState<{
    id: number;
    name: string;
    email: string;
    mobile: string;
    isBplExempt: boolean;
  } | null>(null);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [verifiedState, setVerifiedState] = useState<{
    id: number;
    mobile: string;
    otp: string;
    verified: boolean;
  } | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="shell py-8 w-full">
        <div className="panel p-6 text-sm text-slate-500 dark:text-slate-400">
          Loading applicant step...
        </div>
      </div>
    );
  }

  if (!request) {
    return <Navigate to="/filing/dashboard" replace />;
  }

  const currentForm =
    formState && formState.id === request.id
      ? formState
      : {
          id: request.id,
          name: request.applicant?.name ?? 'Demo Applicant',
          email: request.applicant?.email ?? 'demo@example.com',
          mobile: request.applicant?.mobile ?? '9999999999',
          isBplExempt: request.applicant?.isBplExempt ?? false,
        };

  const updateForm = (patch: Partial<typeof currentForm>) => {
    setFormState({ ...currentForm, ...patch });
    if (patch.mobile !== undefined && patch.mobile !== currentForm.mobile) {
      setVerifiedState({
        id: request.id,
        mobile: patch.mobile,
        otp: '',
        verified: false,
      });
    }
  };

  const isOtpVerified =
    verifiedState && verifiedState.id === request.id
      ? verifiedState.verified && verifiedState.mobile === currentForm.mobile
      : Boolean(
          request.applicant?.otpVerified &&
            request.applicant.mobile === currentForm.mobile
        );

  const showOtpField = otpSent || Boolean(request.applicant?.otpVerified);

  const validateContactFields = (): string | null => {
    if (!currentForm.name.trim()) {
      return 'Please enter the applicant full name.';
    }
    if (!EMAIL_RE.test(currentForm.email.trim())) {
      return 'Please enter a valid email address.';
    }
    if (!MOBILE_RE.test(currentForm.mobile.trim())) {
      return 'Please enter a valid 10-digit mobile number.';
    }
    return null;
  };

  const handleSendOtp = () => {
    const validationError = validateContactFields();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setOtpSent(true);
    setOtp('');
    setVerifiedState({
      id: request.id,
      mobile: currentForm.mobile,
      otp: '',
      verified: false,
    });
  };

  const handleVerifyOtp = async () => {
    const validationError = validateContactFields();
    if (validationError) {
      setError(validationError);
      return;
    }
    if (!otp.trim()) {
      setError('Please enter the 6-digit demo OTP (123456).');
      return;
    }

    setVerifying(true);
    setError(null);
    try {
      await saveApplicant(request.id, {
        name: currentForm.name,
        email: currentForm.email,
        mobile: currentForm.mobile,
        otp: otp.trim(),
        isBplExempt: currentForm.isBplExempt,
      });
      setVerifiedState({
        id: request.id,
        mobile: currentForm.mobile,
        otp: otp.trim(),
        verified: true,
      });
    } catch (err) {
      setVerifiedState({
        id: request.id,
        mobile: currentForm.mobile,
        otp: otp.trim(),
        verified: false,
      });
      setError(
        err instanceof Error ? err.message : 'OTP verification failed.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const validationError = validateContactFields();
    if (validationError) {
      setError(validationError);
      return;
    }
    if (!isOtpVerified) {
      setError('Please verify your mobile OTP before proceeding.');
      return;
    }

    const needsSync =
      request.applicant?.name !== currentForm.name.trim() ||
      request.applicant?.email !== currentForm.email.trim() ||
      Boolean(request.applicant?.isBplExempt) !== currentForm.isBplExempt;

    if (needsSync) {
      setSubmitting(true);
      setError(null);
      try {
        const verifiedOtp =
          verifiedState && verifiedState.id === request.id && verifiedState.otp
            ? verifiedState.otp
            : '123456';
        await saveApplicant(request.id, {
          name: currentForm.name,
          email: currentForm.email,
          mobile: currentForm.mobile,
          otp: verifiedOtp,
          isBplExempt: currentForm.isBplExempt,
        });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Unable to save applicant details.'
        );
        setSubmitting(false);
        return;
      } finally {
        setSubmitting(false);
      }
    }

    navigate(`/filing/${request.id}/documents`);
  };

  return (
    <div className="shell py-8 w-full animate-slide-up">
      <Breadcrumb
        items={[
          { label: 'My RTIs', to: '/filing/dashboard' },
          { label: 'File', to: `/filing/${request.id}/applicant` },
          { label: 'Applicant' },
        ]}
      />

      <div className="mb-6">
        <p className="eyebrow">STEP 1 OF 5 · APPLICANT</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
          Applicant details
        </h1>
      </div>

      <FilingStepper currentStep={1} requestId={request.id} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">
        {/* Left Form Card */}
        <form onSubmit={handleSubmit} className="panel p-6 space-y-5 min-w-0">
          {error && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3.5 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300"
            >
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="applicant-name"
              className="section-label block mb-1.5"
            >
              NAME
            </label>
            <input
              id="applicant-name"
              type="text"
              value={currentForm.name}
              onChange={(e) => updateForm({ name: e.target.value })}
              className="input-base text-sm"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="applicant-email"
                className="section-label block mb-1.5"
              >
                EMAIL
              </label>
              <input
                id="applicant-email"
                type="email"
                value={currentForm.email}
                onChange={(e) => updateForm({ email: e.target.value })}
                className="input-base text-sm"
                required
              />
            </div>

            <div>
              <label
                htmlFor="applicant-mobile"
                className="section-label block mb-1.5"
              >
                MOBILE
              </label>
              <input
                id="applicant-mobile"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={currentForm.mobile}
                onChange={(e) => updateForm({ mobile: e.target.value })}
                className="input-base text-sm tabular-nums"
                required
              />
            </div>
          </div>

          {/* BPL Fee Exemption Checkbox */}
          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={currentForm.isBplExempt}
              onChange={(e) => updateForm({ isBplExempt: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary-700 focus:ring-primary-600"
            />
            <span className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              <strong className="font-semibold">Claim BPL fee exemption</strong>{' '}
              — Below Poverty Line applicants are exempt from the ₹10 statutory fee under Section 7(5) of the RTI Act, 2005.
            </span>
          </label>

          {/* Demo OTP section */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Mobile OTP verification
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Simulated verification — verify OTP before continuing.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSendOtp}
                className="btn-secondary text-xs px-3.5 py-2"
              >
                {showOtpField ? 'Resend demo OTP' : 'Send demo OTP'}
              </button>
            </div>

            {showOtpField && (
              <div className="rounded-lg bg-primary-50/70 dark:bg-primary-950/30 border border-primary-200 dark:border-primary-900 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="applicant-otp"
                    className="section-label text-primary-800 dark:text-primary-300"
                  >
                    ENTER 6-DIGIT DEMO OTP
                  </label>
                  <span className="text-[11px] font-mono font-semibold text-primary-700 dark:text-primary-300">
                    Demo code: 123456
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    id="applicant-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setOtp(nextVal);
                      setError(null);
                      setVerifiedState({
                        id: request.id,
                        mobile: currentForm.mobile,
                        otp: nextVal,
                        verified: false,
                      });
                    }}
                    placeholder="123456"
                    className="input-base font-mono tracking-widest text-sm tabular-nums flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => void handleVerifyOtp()}
                    disabled={verifying || isOtpVerified || !otp.trim()}
                    className="btn-primary whitespace-nowrap px-4 py-2.5 text-xs gap-1.5"
                  >
                    <CheckCircle2 size={14} />
                    {verifying
                      ? 'Verifying...'
                      : isOtpVerified
                        ? 'Verified'
                        : 'Verify OTP'}
                  </button>
                </div>

                {isOtpVerified ? (
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 size={14} />
                    OTP verified — you can now continue to supporting documents.
                  </p>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Enter <span className="font-mono font-semibold">123456</span> and click <strong>Verify OTP</strong> to unlock the next step.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
            <Link to="/ready-to-file" className="btn-secondary gap-1.5">
              <ArrowLeft size={14} />
              Back to summary
            </Link>
            <button
              type="submit"
              disabled={submitting || !isOtpVerified}
              className="btn-primary gap-1.5"
            >
              {submitting ? 'Saving...' : 'Continue to documents'}
              <ArrowRight size={15} />
            </button>
          </div>
        </form>

        {/* Right Info Card */}
        <aside className="panel p-6 space-y-3 min-w-0">
          <div className="flex items-center gap-2 text-primary-700 dark:text-primary-400">
            <ShieldCheck size={17} />
            <p className="eyebrow">SIMULATED VERIFICATION</p>
          </div>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            In Demo Mode, mobile verification is simulated locally in your browser. No real SMS or email is dispatched.
          </p>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Enter <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">123456</span> and click <strong>Verify OTP</strong> to proceed. Any other code shows a verification error and keeps the next step locked.
          </p>
        </aside>
      </div>
    </div>
  );
}
