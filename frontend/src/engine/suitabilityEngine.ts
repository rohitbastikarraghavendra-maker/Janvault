import type { IntentSignals, SuitabilityResult } from '../types/rti';

const GRIEVANCE_MARKERS = [
  'broken',
  'not working',
  'fix',
  'repair',
  'solve this problem',
  'complaint',
  'how can i get',
  'खराब',
  'ठीक नहीं',
  'शिकायत',
  'समाधान',
  'करवा सकता',
];

const RTI_RECORD_MARKERS = [
  'how much',
  'spend',
  'spent',
  'expenditure',
  'budget',
  'approvals',
  'approval',
  'clearances',
  'clearance',
  'copy of',
  'list of',
  'provide',
  'records',
  'data',
  'audit',
  'report',
  'sanctioned',
  'allocated',
  'procurement',
  'tender',
  'maintenance contract',
  'repair log',
];

function buildReframeSuggestion(rawQuestion: string, intent: IntentSignals): string {
  const lower = rawQuestion.toLowerCase();
  const periodText = intent.period || 'the last three months';

  if (
    rawQuestion.includes('स्ट्रीट लाइट') ||
    lower.includes('streetlight') ||
    lower.includes('street light') ||
    rawQuestion.includes('नगर निगम')
  ) {
    return `Provide copies of the ward-wise streetlight maintenance contracts, repair logs, contractor work orders, and expenditure incurred by the Municipal Corporation (Nagar Nigam) during ${
      intent.language === 'hi' ? 'पिछले तीन महीने (last three months)' : periodText
    }.`;
  }

  return `Provide copies of official inspection reports, maintenance contracts, action-taken logs, and sanctioned budget/expenditure records related to "${intent.subject}" for ${periodText}.`;
}

export function evaluateSuitability(
  rawQuestion: string,
  intent: IntentSignals
): SuitabilityResult {
  const lower = rawQuestion.toLowerCase();

  const grievanceHits = GRIEVANCE_MARKERS.filter(
    (marker) => lower.includes(marker) || rawQuestion.includes(marker)
  );
  const recordHits = RTI_RECORD_MARKERS.filter((marker) => lower.includes(marker));

  const isGrievance =
    grievanceHits.length > 0 &&
    (recordHits.length === 0 || grievanceHits.length > recordHits.length);

  if (isGrievance) {
    const isMunicipalCivic =
      rawQuestion.includes('नगर निगम') ||
      rawQuestion.includes('स्ट्रीट लाइट') ||
      lower.includes('municipal') ||
      lower.includes('streetlight') ||
      lower.includes('street light') ||
      lower.includes('road');

    return {
      isSuitable: false,
      route: 'grievance',
      headline: 'Looks like a grievance or repair request — not an RTI.',
      explanation:
        'Under the RTI Act, 2005, Public Information Officers can only supply existing official records, budgets, contracts, or logs — they cannot order repairs or resolve service complaints. Use a grievance portal to get the issue fixed, or reframe your question to ask for official maintenance records.',
      grievanceGuidance: {
        portalName: isMunicipalCivic
          ? 'CPGRAMS / Municipal Grievance Portal (PGPortal)'
          : 'CPGRAMS — Centralized Public Grievance Redress and Monitoring System',
        portalUrl: 'https://pgportal.gov.in/',
        reframeSuggestion: buildReframeSuggestion(rawQuestion, intent),
      },
    };
  }

  return {
    isSuitable: true,
    route: 'rti',
    headline: 'Yes — this can be answered through RTI.',
    explanation:
      'Your question seeks identifiable public records, expenditure figures, approvals, or official data held by a Public Authority under Section 2(f) and Section 6 of the RTI Act, 2005.',
  };
}
