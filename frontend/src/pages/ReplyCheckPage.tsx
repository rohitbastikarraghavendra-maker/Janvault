import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileSearch,
  FileText,
  Gavel,
  IndianRupee,
  RefreshCw,
} from 'lucide-react';
import { AppealEditor } from '../components/AppealEditor';
import { appealFileName, downloadText } from '../components/appealFiles';
import { Breadcrumb } from '../components/Breadcrumb';
import { AppealGroundsReview } from '../components/response/AppealGroundsReview';
import { FinancialDashboard } from '../components/response/FinancialDashboard';
import { ResponseAnalysisTable } from '../components/response/ResponseAnalysisTable';
import { ResponseUploader, type UploadedText } from '../components/response/ResponseUploader';
import { useRTI } from '../context/RTIContext';
import { getAuthorityById } from '../data/authorities';
import { generateEvidenceAppeal } from '../engine/appealGenerator';
import { formatDemoDisplayDate } from '../services/api';

function diffDaysIso(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

/**
 * The reply checker: upload the PIO's reply, see which points were answered,
 * review possible appeal grounds, and send the resulting First Appeal for review.
 * Available for every RTI from My RTIs, separate from the application details.
 */
export function ReplyCheckPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { requests, effectiveDateIso, effectiveDateLabel, loading, recordResponse, saveFirstAppeal } =
    useRTI();
  const request = requests.find((r) => r.id === Number(id)) ?? null;

  const [editedAppeal, setEditedAppeal] = useState<{ id: number; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [savingAppeal, setSavingAppeal] = useState(false);
  const [appealSaved, setAppealSaved] = useState(false);
  const [appealError, setAppealError] = useState<string | null>(null);
  const [responseBusy, setResponseBusy] = useState(false);
  const [replaceReply, setReplaceReply] = useState(false);
  const [groundSelection, setGroundSelection] = useState<{ key: string; ids: string[] } | null>(null);

  if (loading) {
    return (
      <div className="shell py-8 w-full">
        <div className="panel p-6 text-sm text-slate-500 dark:text-slate-400">Loading the reply checker...</div>
      </div>
    );
  }

  if (!request) {
    return <Navigate to="/filing/dashboard" replace />;
  }

  const authority = getAuthorityById(request.selectedAuthorityId);
  const authorityName = authority?.name ?? request.authorityMatch?.recommended.name ?? 'Selected Public Authority';
  const response = request.response;
  const analysis = response?.analysis;
  const appealFiled = Boolean(request.appealFiling);

  const selectionKey = `${request.id}:${response?.receivedOn ?? ''}:${response?.analyzedAt ?? ''}:${response?.text.length ?? 0}`;
  const selectedGroundIds =
    groundSelection && groundSelection.key === selectionKey
      ? groundSelection.ids
      : (analysis?.grounds.filter((g) => g.suggested).map((g) => g.id) ?? []);
  const selectedGrounds = (analysis?.grounds ?? []).filter((g) => selectedGroundIds.includes(g.id));
  const evidenceAppealText = selectedGrounds.length
    ? generateEvidenceAppeal(request, selectedGrounds, effectiveDateLabel)
    : '';
  const appealText =
    editedAppeal && editedAppeal.id === request.id
      ? editedAppeal.text
      : (request.firstAppealDraft ?? evidenceAppealText);

  const setAppealText = (text: string) => {
    setEditedAppeal({ id: request.id, text });
    setAppealSaved(false);
  };

  const toggleGround = (groundId: string) => {
    const next = selectedGroundIds.includes(groundId)
      ? selectedGroundIds.filter((g) => g !== groundId)
      : [...selectedGroundIds, groundId];
    setGroundSelection({ key: selectionKey, ids: next });
  };

  const handleRecordResponse = async (value: UploadedText) => {
    setResponseBusy(true);
    try {
      await recordResponse(request.id, {
        fileName: value.fileName,
        text: value.text,
        pageCount: value.pageCount,
        receivedOn: value.date,
      });
      setReplaceReply(false);
      setEditedAppeal(null);
      setAppealSaved(false);
    } finally {
      setResponseBusy(false);
    }
  };

  const handleCopyAppeal = async () => {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(appealText);
    } catch {
      // Ignore clipboard restrictions in headless environments
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const saveAppeal = async (): Promise<boolean> => {
    if (savingAppeal) return false;
    setSavingAppeal(true);
    setAppealError(null);
    try {
      await saveFirstAppeal(request.id, appealText);
      setAppealSaved(true);
      return true;
    } catch (err) {
      setAppealError(err instanceof Error ? err.message : 'The appeal could not be saved.');
      return false;
    } finally {
      setSavingAppeal(false);
    }
  };

  const handleSendAppeal = async () => {
    if (await saveAppeal()) navigate(`/filing/${request.id}/appeal`);
  };

  const appealDaysLeft = analysis ? diffDaysIso(effectiveDateIso, analysis.appealDeadline) : null;

  return (
    <div className="shell py-8 w-full animate-slide-up space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: 'My RTIs', to: '/filing/dashboard' },
            { label: request.registrationNumber ?? `Request #${request.id}`, to: `/filing/${request.id}` },
            { label: 'Check reply' },
          ]}
        />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow">RESPONSE ANALYSIS</p>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
              Check the PIO&apos;s reply
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              <span className="font-mono">{request.registrationNumber ?? `Request #${request.id}`}</span> ·{' '}
              {authorityName}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/filing/${request.id}`} className="btn-secondary gap-1.5">
              <FileText size={14} />
              Application details
            </Link>
            <Link to="/filing/dashboard" className="btn-secondary gap-1.5">
              <ArrowLeft size={14} />
              Back to My RTIs
            </Link>
          </div>
        </div>
      </div>

      {!request.filedAt ? (
        <div className="panel p-6 space-y-3">
          <p className="text-sm text-slate-700 dark:text-slate-200">
            This application has not been filed yet, so there is no reply to check. Finish filing it first; the 30-day reply period starts on the filing date.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link to={`/filing/${request.id}/applicant`} className="btn-primary text-xs">
              Continue filing
            </Link>
            <Link to="/check-reply" className="btn-secondary text-xs">
              Filed it somewhere else? Check that reply
            </Link>
          </div>
        </div>
      ) : (
        <>
          {response && analysis && (
            <div className="panel p-5 border-l-4 border-l-primary-700 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <FileSearch size={20} className="text-primary-700 dark:text-primary-400 shrink-0 mt-0.5" />
                <div>
                  <p className="section-label">PIO REPLY RECEIVED</p>
                  <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">{analysis.summary}</p>
                  {analysis.daysLate > 0 && (
                    <p className="mt-0.5 text-xs font-medium text-red-700 dark:text-red-300">
                      Received {analysis.daysLate} day(s) after the 30-day limit under Section 7(1).
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-6 text-xs">
                <div>
                  <span className="section-label block">REPLY RECEIVED ON</span>
                  <span className="mt-0.5 block font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatDemoDisplayDate(response.receivedOn)}
                  </span>
                </div>
                <div>
                  <span className="section-label block">FIRST APPEAL DUE BY</span>
                  <span
                    className={
                      appealDaysLeft !== null && appealDaysLeft < 0
                        ? 'mt-0.5 block font-bold tabular-nums text-red-700 dark:text-red-300'
                        : 'mt-0.5 block font-bold tabular-nums text-slate-900 dark:text-slate-100'
                    }
                  >
                    {formatDemoDisplayDate(analysis.appealDeadline)}
                    {appealDaysLeft !== null &&
                      (appealDaysLeft < 0 ? ' (passed)' : ` (${appealDaysLeft} day(s) left)`)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {request.appealFiling && (
            <div className="panel p-5 border-l-4 border-l-emerald-600 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 size={20} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="section-label">FIRST APPEAL FILED</p>
                  <p className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                    <span className="font-mono">{request.appealFiling.reference}</span> · filed{' '}
                    {formatDemoDisplayDate(request.appealFiling.filedAt)} · decision due by{' '}
                    {formatDemoDisplayDate(request.appealFiling.decisionDueBy)}
                  </p>
                </div>
              </div>
              <Link to={`/filing/${request.id}/appeal`} className="btn-secondary text-xs">
                View filed appeal
              </Link>
            </div>
          )}

          <div id="reply" className="panel p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {response ? 'Was every question answered?' : 'Received a reply from the PIO?'}
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {response
                    ? `${response.fileName}${response.pageCount ? ` · ${response.pageCount} page(s)` : ''} · received ${formatDemoDisplayDate(response.receivedOn)}`
                    : 'Upload the reply PDF. Each point of your application is compared with what the reply says. Saving a reply marks this RTI as reply received.'}
                </p>
              </div>
              {response && !replaceReply && (
                <button
                  type="button"
                  onClick={() => setReplaceReply(true)}
                  className="btn-secondary px-3 py-1.5 text-xs gap-1.5"
                >
                  <RefreshCw size={13} />
                  Upload a different reply
                </button>
              )}
            </div>

            {(!response || replaceReply) && (
              <ResponseUploader
                idPrefix="reply"
                dateLabel="DATE YOU RECEIVED THE REPLY"
                defaultDate={effectiveDateIso}
                minDate={request.filedAt}
                maxDate={effectiveDateIso}
                submitLabel="Analyze reply"
                textLabel="REPLY TEXT"
                textPlaceholder="The text of the PIO's reply appears here after you choose the PDF. You can also paste it."
                busy={responseBusy}
                onSubmit={handleRecordResponse}
              />
            )}

            {response && analysis && !replaceReply && (
              <>
                {response.translationStatus === 'translated' && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    The reply was translated to English for this analysis.
                  </p>
                )}
                {response.translationStatus === 'unavailable' && (
                  <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                    This reply is not in English and could not be translated, so the comparison may miss answers. Run the backend with SARVAM_API_KEY set for translation.
                  </p>
                )}
                {analysis.isLikelyUnrelated && (
                  <p className="flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
                    <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                    Very few subjects from your application appear in this reply. Check that you uploaded the right document.
                  </p>
                )}

                <ResponseAnalysisTable analysis={analysis} />

                {analysis.financials && (
                  <div className="space-y-3 pt-2">
                    <p className="section-label flex items-center gap-1.5">
                      <IndianRupee size={12} />
                      FINANCIAL INFORMATION IN THE REPLY
                    </p>
                    <FinancialDashboard financials={analysis.financials} />
                  </div>
                )}

                {!appealFiled && (
                  <div className="space-y-3 pt-2">
                    <p className="section-label flex items-center gap-1.5">
                      <Gavel size={12} />
                      POSSIBLE GROUNDS FOR A FIRST APPEAL
                    </p>
                    {analysis.grounds.length === 0 ? (
                      <p className="flex items-start gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-900 dark:text-emerald-200">
                        <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
                        The reply appears to answer every point, so no appeal grounds were found. Check the enclosed documents before closing this request.
                      </p>
                    ) : (
                      <>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Review each ground and tick only the ones you agree with. The appeal below is built from the ticked grounds. A First Appeal goes to the First Appellate Authority within 30 days of receiving the reply.
                        </p>
                        <AppealGroundsReview
                          grounds={analysis.grounds}
                          selectedIds={selectedGroundIds}
                          onToggle={toggleGround}
                        />
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {response &&
            analysis &&
            !replaceReply &&
            !appealFiled &&
            (selectedGrounds.length > 0 || request.firstAppealDraft) && (
              <AppealEditor
                eyebrow="EVIDENCE-BACKED APPEAL · SECTION 19(1)"
                eyebrowClassName="text-primary-700 dark:text-primary-400"
                accentClassName="border-l-primary-700"
                title="First Appeal Draft"
                subtitle={`Addressed to ${authority?.faaTitle ?? 'First Appellate Authority'}, quoting your questions and the PIO's reply for ${selectedGrounds.length} selected ground(s).`}
                text={appealText}
                onChange={setAppealText}
                copied={copied}
                onCopy={() => void handleCopyAppeal()}
                onDownload={() => downloadText(appealFileName(request), appealText)}
                saving={savingAppeal}
                saved={appealSaved}
                onSave={() => void saveAppeal()}
                onSend={() => void handleSendAppeal()}
                extraActions={
                  selectedGrounds.length > 0 && appealText !== evidenceAppealText ? (
                    <button
                      type="button"
                      onClick={() => setAppealText(evidenceAppealText)}
                      className="btn-secondary px-3 py-1.5 text-xs gap-1.5"
                    >
                      <RefreshCw size={14} />
                      Rebuild from selected grounds
                    </button>
                  ) : undefined
                }
              />
            )}
          {appealError && (
            <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
              {appealError}
            </p>
          )}
        </>
      )}
    </div>
  );
}
