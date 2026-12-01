import { Link } from 'react-router-dom';
import { Breadcrumb, type BreadcrumbItem } from '../components/Breadcrumb';
import { FilingStepper, type FilingStepNumber } from '../components/FilingStepper';

interface PlaceholderPageProps {
  breadcrumbs?: BreadcrumbItem[];
  eyebrow: string;
  title: string;
  description: string;
  stepperStep?: FilingStepNumber;
  requestId?: string;
  nextTo?: { label: string; to: string };
  prevTo?: { label: string; to: string };
}

export function PlaceholderPage({
  breadcrumbs,
  eyebrow,
  title,
  description,
  stepperStep,
  requestId,
  nextTo,
  prevTo,
}: PlaceholderPageProps) {
  return (
    <div className="shell py-8 w-full animate-slide-up">
      {breadcrumbs && <Breadcrumb items={breadcrumbs} />}
      {stepperStep !== undefined && (
        <FilingStepper currentStep={stepperStep} requestId={requestId} />
      )}
      <div className="panel p-6 sm:p-8">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1.5">
          {title}
        </h1>
        <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-2xl">
          {description}
        </p>

        {(prevTo || nextTo) && (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {prevTo && (
              <Link to={prevTo.to} className="btn-secondary">
                {prevTo.label}
              </Link>
            )}
            {nextTo && (
              <Link to={nextTo.to} className="btn-primary">
                {nextTo.label}
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
