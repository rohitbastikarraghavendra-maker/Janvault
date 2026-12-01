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
  variant?: number;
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
  const variantIndex = ((params.variant ?? 0) % 3 + 3) % 3;

  const header = `To,
${officerTitle}
${authorityName},
${authorityAddress}.

Subject: RTI Application under the Right to Information Act, 2005`;

  const footer = `I am a citizen of India and am enclosing/paying the statutory application fee of Rs. 10/- under the RTI Act, 2005 (or claiming exemption under Section 7(5) as a BPL applicant).

Please provide the information within the statutory period of 30 days under Section 7(1) of the Act.

Applicant: ${applicantName}
Date: ${dateLabel}`;

  let body: string;
  let styleNote: string;

  if (variantIndex === 1) {
    body = `I, the undersigned citizen of India, seek the following official records and certified copies under Section 6(1) and Section 2(j) of the Right to Information Act, 2005:

1. Certified copies of sanction orders, file notings, and budget approvals held by ${authorityName} for ${scope} covering ${period}.
2. Details of tenders, work orders, vendor/institution allocations, and regulatory clearances approved during ${period}.
3. Itemized statement of funds released, actual expenditure recorded, and unspent balances for the said period.
4. Copies of compliance reports, audit observations, or inspection records relating to ${scope} for ${period}.`;
    styleNote = 'File-noting, sanction order, and certified copy format';
  } else if (variantIndex === 2) {
    body = `Under Section 6 of the Right to Information Act, 2005, kindly furnish point-wise information and record extracts regarding ${scope} for ${period}:

1. Total sanctioned outlay and year-wise / unit-wise expenditure statement maintained by ${authorityName} for ${period}.
2. List of approved institutions, schemes, or procurement items along with corresponding approval dates and reference numbers.
3. Summary of utilization certificates, performance audits, and quality or regulatory clearance certificates on record.
4. Name and designation of the First Appellate Authority under Section 19(1) in case an appeal is required.`;
    styleNote = 'Point-wise summary and record extract format';
  } else {
    body = `I, the undersigned, hereby request the following information under Section 6 of the Right to Information Act, 2005:

1. The total budget sanctioned and actual expenditure incurred by ${authorityName} for ${scope} during ${period}.
2. The category-wise breakup of such expenditure including: (a) infrastructure and construction, (b) equipment and supplies, (c) salaries and personnel, (d) operational consumables.
3. The list of institutions/units covered along with unit-wise allocations, approvals/clearances, and disbursement dates.
4. Copies of utilization certificates, inspection approvals, or audit reports pertaining to ${period}.`;
    styleNote = 'Itemized budget and expenditure breakup format';
  }

  const draftText = `${header}

${body}

${footer}`;

  const draftSummary = `Formal Section 6 RTI application (${styleNote}) addressed to the ${
    authority?.level === 'State' ? 'SPIO' : 'CPIO'
  } at ${authorityName} for ${period}.`;

  return { draftText, draftSummary };
}

export function generateNextSection6Draft(
  params: {
    rawQuestion: string;
    intent: IntentSignals;
    authorityId?: string;
    applicantName?: string;
    effectiveDate?: string;
  },
  currentDraftText: string
): GeneratedDraft {
  for (let offset = 1; offset <= 3; offset++) {
    const candidate = generateSection6Draft({ ...params, variant: offset });
    if (candidate.draftText !== currentDraftText) {
      return candidate;
    }
  }
  return generateSection6Draft({ ...params, variant: 1 });
}
