import { Link } from 'react-router-dom';

export function HomePage() {
  return (
    <div className="w-full animate-slide-up">
      <section className="bg-primary-900 text-white py-12 sm:py-16">
        <div className="shell-wide grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,680px)] items-start">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary-300">
              RIGHT TO INFORMATION ACT, 2005 · JURISDICTION-AWARE ROUTING
            </p>
            <h1 className="mt-3 text-[30px] sm:text-[40px] xl:text-[44px] font-extrabold tracking-tight leading-[1.08]">
              File a Right to Information request in minutes — not weeks of trial and error.
            </h1>
            <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-primary-100 max-w-xl">
              Describe what records you need in plain English or Hindi. RTI Navigator checks suitability, matches the responsible Public Information Officer, drafts your Section 6 application, and tracks the 30-day statutory deadline.
            </p>
          </div>

          <div className="panel p-6 sm:p-7 text-slate-900 dark:text-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_24px_56px_-24px_rgba(2,6,23,0.55)]">
            <p className="eyebrow">START WITH YOUR QUESTION</p>
            <h2 className="section-title mt-1.5">What information do you need?</h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Be specific about the records, department, period, or subject you want to know about.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Saved locally in demo mode.
              </span>
              <div className="flex items-center gap-2.5">
                <Link to="/filing/dashboard" className="btn-secondary">
                  My RTIs
                </Link>
                <Link to="/suitability" className="btn-primary">
                  Continue
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
