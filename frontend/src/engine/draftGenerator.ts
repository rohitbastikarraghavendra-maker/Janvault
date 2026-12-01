import { getAuthorityById } from '../data/authorities';
import type { IntentSignals } from '../types/rti';

export interface GeneratedDraft {
  draftText: string;
  draftSummary: string;
}

export function generateSection6Draft(params: {
  rawQuestion: string;
  intent: IntentSignals;
  authorityId?: string;
  applicantName?: string;
  effectiveDate?: string;
}): GeneratedDraft {
  const authority = getAuthorityById(params.authorityId);
  const authorityName = authority?.name ?? 'The Concerned Public Authority';
  const officerTitle =
    authority?.level === 'State'
      ? 'The State Public Information Officer,'
      : 'The Central Public Information Officer,';
  const authorityAddress = authority?.pioAddress ?? 'Jurisdictional Secretariat Office';
  const period = params.intent.period ?? 'the relevant financial year / period';
  const scope = params.intent.subject || params.rawQuestion.trim();
  const applicantName = params.applicantName?.trim() || 'Demo Applicant';
  const dateLabel = params.effectiveDate?.trim() || new Date().toISOString().slice(0, 10);

  const draftText = `To,
${officerTitle}
${authorityName},
${authorityAddress}.

Subject: RTI Application under the Right to Information Act, 2005

I, the undersigned, hereby request the following information under Section 6 of the Right to Information Act, 2005:

1. The total budget sanctioned and actual expenditure incurred by ${authorityName} for ${scope} during ${period}.
2. The category-wise breakup of such expenditure including: (a) infrastructure and construction, (b) equipment and supplies, (c) salaries and personnel, (d) operational consumables.
3. The list of institutions/units covered along with unit-wise allocations, approvals/clearances, and disbursement dates.
4. Copies of utilization certificates, inspection approvals, or audit reports pertaining to ${period}.

I am a citizen of India and am enclosing/paying the statutory application fee of Rs. 10/- under the RTI Act, 2005 (or claiming exemption under Section 7(5) as a BPL applicant).

Please provide the information within the statutory period of 30 days under Section 7(1) of the Act.

Applicant: ${applicantName}
Date: ${dateLabel}`;

  const draftSummary = `Formal Section 6 RTI application addressed to the ${
    authority?.level === 'State' ? 'SPIO' : 'CPIO'
  } at ${authorityName} seeking itemized records and expenditure details for ${period}.`;

  return { draftText, draftSummary };
}
