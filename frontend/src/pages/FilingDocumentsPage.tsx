import { useState, type ChangeEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Trash2,
  Upload,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { FilingStepper } from '../components/FilingStepper';
import { useRTI } from '../context/RTIContext';
import type { RTIDocument } from '../types/rti';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FilingDocumentsPage() {
  const { id = '1' } = useParams();
  const navigate = useNavigate();
  const { requests, loading, addDocument, removeDocument } = useRTI();

  const request = requests.find((r) => r.id === Number(id)) ?? null;
  const [category, setCategory] = useState<RTIDocument['category']>('ANNEXURE');
  const [busy, setBusy] = useState(false);

  if (loading) {
    return (
      <div className="shell py-8 w-full">
        <div className="panel p-6 text-sm text-slate-500 dark:text-slate-400">
          Loading supporting documents...
        </div>
      </div>
    );
  }

  if (!request) {
    return <Navigate to="/filing/dashboard" replace />;
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      for (const file of Array.from(files)) {
        await addDocument(request.id, {
          name: file.name,
          sizeBytes: file.size || 1024,
          category,
        });
      }
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleRemove = async (docId: string) => {
    setBusy(true);
    try {
      await removeDocument(request.id, docId);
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
          { label: 'Documents' },
        ]}
      />

      <div className="mb-6">
        <p className="eyebrow">STEP 2 OF 5 · DOCUMENTS</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
          Supporting documents
        </h1>
      </div>

      <FilingStepper currentStep={2} requestId={request.id} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">
        {/* Left Dropzone & Attached List */}
        <div className="panel p-6 space-y-5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="section-label">DOCUMENT TYPE</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Optional — attach BPL proof or supporting annexures.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCategory('ANNEXURE')}
                className={
                  category === 'ANNEXURE'
                    ? 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary-700 text-white'
                    : 'px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }
              >
                Annexure
              </button>
              <button
                type="button"
                onClick={() => setCategory('BPL_PROOF')}
                className={
                  category === 'BPL_PROOF'
                    ? 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary-700 text-white'
                    : 'px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }
              >
                BPL Proof
              </button>
            </div>
          </div>

          <label
            htmlFor="supporting-file-input"
            className="block rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-primary-500 dark:hover:border-primary-500 bg-slate-50/70 dark:bg-slate-950 p-6 text-center cursor-pointer transition-colors"
          >
            <Upload
              size={22}
              className="mx-auto text-primary-700 dark:text-primary-400"
            />
            <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              Click to attach a file ({category === 'BPL_PROOF' ? 'BPL Proof' : 'Annexure'})
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              PDF, JPG, PNG, or TXT · Metadata saved locally in demo mode
            </p>
            <input
              id="supporting-file-input"
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.txt"
              onChange={(e) => void handleFileChange(e)}
              disabled={busy}
              className="sr-only"
            />
          </label>

          {/* Attached Files List */}
          <div>
            <p className="section-label mb-2.5">
              ATTACHED FILES ({request.documents.length})
            </p>
            {request.documents.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 rounded-lg border border-slate-200 dark:border-slate-800 p-4">
                No documents attached. You can skip this step and continue directly to payment.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
                {request.documents.map((doc) => (
                  <li
                    key={doc.id}
                    className="p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText
                        size={16}
                        className="text-primary-700 dark:text-primary-400 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {doc.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {doc.category} · {formatBytes(doc.sizeBytes)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleRemove(doc.id)}
                      disabled={busy}
                      aria-label={`Remove ${doc.name}`}
                      className="btn-secondary px-2.5 py-1.5 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 gap-1"
                    >
                      <Trash2 size={13} />
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
            <Link
              to={`/filing/${request.id}/applicant`}
              className="btn-secondary gap-1.5"
            >
              <ArrowLeft size={14} />
              Back to applicant
            </Link>
            <button
              type="button"
              onClick={() => navigate(`/filing/${request.id}/payment`)}
              className="btn-primary gap-1.5"
            >
              Continue to payment
              <ArrowRight size={15} />
            </button>
          </div>
        </div>

        {/* Right Guidance Card */}
        <aside className="panel p-6 space-y-3 min-w-0">
          <p className="eyebrow">SIMULATED ATTACHMENTS</p>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Supporting documents are optional. Only file metadata (name, size, and category) is stored locally in Demo Mode; no files leave your browser.
          </p>
          {request.applicant?.isBplExempt && (
            <p className="text-xs font-medium text-primary-800 dark:text-primary-200 bg-primary-50 dark:bg-primary-950/40 border border-primary-200 dark:border-primary-800 rounded-lg p-3">
              You selected BPL fee exemption — in production, attach a valid BPL card or certificate.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
