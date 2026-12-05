import { Link } from 'react-router-dom';
import { Breadcrumb } from '../components/Breadcrumb';

const STEPS = [
  {
    num: '01',
    title: 'Understand',
    subtitle: 'Suitability & Intent Extraction',
    description:
      'Your plain-language English, Hindi, or Kannada question — typed or spoken — is translated to English and parsed for subject, jurisdiction (Central vs. State), and timeframe. Civic complaints or repair requests are caught early — even when mixed into an RTI request — with CPGRAMS guidance, the department to approach, and a 1-click option to remove or reframe them.',
  },
  {
    num: '02',
    title: 'Find the authority',
    subtitle: 'Weighted PIO Discovery',
    description:
      'Signals are scored against a curated registry of Central Ministries and State Public Authorities. When multiple authorities share overlapping records (such as DGHS and CDSCO), a single clarifying question helps pick the primary record-holder.',
  },
  {
    num: '03',
    title: 'Prepare the request',
    subtitle: 'Section 6 Draft & 5 Statutory Checks',
    description:
      'RTI Navigator generates a structured Section 6 application addressed to the CPIO or SPIO. You can edit, copy, or download it as a .txt file, then verify all five statutory readiness checks including the 3,000-character portal limit.',
  },
  {
    num: '04',
    title: 'File',
    subtitle: '5-Step Guided Filing Wizard',
    description:
      'Move sequentially through Applicant details (with demo OTP 123456 and BPL exemption), optional Supporting documents, statutory ₹10 Application fee simulation, final Review, and Submission to receive registration number RTI/YYYY/NNNNN.',
  },
  {
    num: '05',
    title: 'Follow up',
    subtitle: '30-Day Clock & Section 19(1) Appeal',
    description:
      'Track the 30-day statutory deadline under Section 7(1) in My RTIs. Use the Demo Date time-travel controls (+7d, +31d, or Run 30-day demo) to inspect how deemed refusal under Section 7(2) unlocks an editable Section 19(1) First Appeal.',
  },
];

export function HowItWorksPage() {
  return (
    <div className="shell py-8 w-full animate-slide-up">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'How it works' },
        ]}
      />

      <div className="max-w-2xl mb-8">
        <p className="eyebrow">PROCESS GUIDE</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1.5">
          How it works
        </h1>
        <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
          From an everyday question to a compliant Section 6 RTI application and 30-day statutory deadline tracker in five structured stages.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {STEPS.map((step) => (
          <div key={step.num} className="panel p-6 flex flex-col">
            <span className="text-xs font-bold tabular-nums text-primary-700 dark:text-primary-400">
              STEP {step.num}
            </span>
            <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-slate-100">
              {step.title}
            </h2>
            <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              {step.subtitle}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {step.description}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-8 panel p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Ready to try it or have questions?
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Start a guided request on the home page or check common questions in Help.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link to="/help" className="btn-secondary">
            Read Help &amp; FAQs
          </Link>
          <Link to="/" className="btn-primary">
            Start a request
          </Link>
        </div>
      </div>
    </div>
  );
}
