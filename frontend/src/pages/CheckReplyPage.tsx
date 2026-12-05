import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { ResponseUploader, type UploadedText } from '../components/response/ResponseUploader';
import { useRTI } from '../context/RTIContext';

/**
 * For RTIs filed outside this app: the citizen uploads their original application,
 * then the reply on the request page, so the reply can be checked point by point.
 */
export function CheckReplyPage() {
  const navigate = useNavigate();
  const { effectiveDateIso, importFiledRequest } = useRTI();
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [busy, setBusy] = useState(false);

  const handleImport = async (value: UploadedText) => {
    setBusy(true);
    try {
      const req = await importFiledRequest({
        applicationText: value.text,
        filedOn: value.date,
        registrationNumber: registrationNumber.trim() || undefined,
        fileName: value.fileName,
      });
      navigate(`/filing/${req.id}/reply`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="shell py-8 w-full animate-slide-up space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: 'My RTIs', to: '/filing/dashboard' },
            { label: 'Check a reply' },
          ]}
        />
        <p className="eyebrow">RESPONSE ANALYSIS</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
          Check a reply to an RTI you filed elsewhere
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
          First add your original RTI application, so we know what you asked. On the next screen, upload the PIO's reply and see which questions were answered.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">
        <div className="panel p-6 space-y-5 min-w-0">
          <p className="section-label">STEP 1 OF 2 · YOUR ORIGINAL APPLICATION</p>

          <div>
            <label htmlFor="import-registration" className="section-label block mb-1.5">
              REGISTRATION NUMBER (OPTIONAL)
            </label>
            <input
              id="import-registration"
              type="text"
              value={registrationNumber}
              maxLength={40}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              placeholder="e.g. MOHFW/R/2026/50123"
              className="input-base"
            />
          </div>

          <ResponseUploader
            idPrefix="application"
            dateLabel="DATE YOU FILED THE APPLICATION"
            defaultDate={effectiveDateIso}
            maxDate={effectiveDateIso}
            submitLabel="Continue to the reply"
            textLabel="APPLICATION TEXT"
            textPlaceholder="The text of your RTI application appears here after you choose the PDF. You can also paste it."
            busy={busy}
            onSubmit={handleImport}
          />
        </div>

        <aside className="panel p-6 space-y-3 min-w-0">
          <p className="eyebrow">HOW THE CHECK WORKS</p>
          <ul className="space-y-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300 list-disc pl-4">
            <li>Each numbered point of your application is matched with the reply.</li>
            <li>Every point is marked Answered, Incomplete, Missing, Requires follow-up, or Refused, with the reply text it is based on.</li>
            <li>Money figures in the reply are shown as a small dashboard.</li>
            <li>Possible First Appeal grounds are listed for you to review; nothing is included unless you tick it.</li>
          </ul>
          <Link to="/filing/dashboard" className="btn-secondary gap-1.5 text-xs">
            <ArrowLeft size={14} />
            Back to My RTIs
          </Link>
        </aside>
      </div>
    </div>
  );
}
