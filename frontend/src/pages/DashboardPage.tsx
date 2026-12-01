import { Link } from 'react-router-dom';
import { Breadcrumb } from '../components/Breadcrumb';

export function DashboardPage() {
  return (
    <div className="shell py-8 w-full animate-slide-up">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'My RTIs' },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <p className="eyebrow">TRACKER & DEMO CLOCK</p>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
            My RTIs
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/" className="btn-primary">
            New request
          </Link>
          <Link to="/filing/1/applicant" className="btn-secondary">
            Jump to filing
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <div className="panel p-5">
          <p className="section-label">ACTIVE</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            0
          </p>
        </div>
        <div className="panel p-5">
          <p className="section-label text-red-600 dark:text-red-400">OVERDUE</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">
            0
          </p>
        </div>
        <div className="panel p-5">
          <p className="section-label">SUBMITTED</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            0
          </p>
        </div>
      </div>

      <div className="panel p-6">
        <p className="section-label">YOUR REQUESTS</p>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Your RTI applications, Demo Date time-travel controls, and First Appeal unlocks will appear here.
        </p>
      </div>
    </div>
  );
}
