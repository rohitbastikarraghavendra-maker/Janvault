/**
 * Proposes possible First Appeal grounds from a reply's point-by-point analysis.
 * Keep in sync with backend/app/services/response_analysis.py → build_appeal_grounds.
 *
 * Grounds are worded as observations ("appears", "may") for the citizen to confirm.
 * Grounds that need the citizen's own judgement (a cited exemption) start unticked.
 */
import type { AppealGround, ResponseItemAnalysis } from '../types/rti';

export interface GroundInputs {
  items: ResponseItemAnalysis[];
  isLikelyUnrelated: boolean;
  daysLate: number;
  dueDate?: string;
  receivedOn: string;
}

function groundForItem(item: ResponseItemAnalysis): AppealGround | null {
  const base = {
    itemIndex: item.index,
    question: item.question,
    responseExcerpt: item.responseExcerpt,
  };
  switch (item.assessment) {
    case 'missing':
      if (item.asksForDocument) {
        return {
          ...base,
          id: `missing_document-${item.index}`,
          kind: 'missing_document',
          title: 'Requested document not provided',
          explanation:
            item.responseSummary === 'Stated as not available'
              ? 'The PIO says this record is not available. If the record should exist (for example, it is required by the rules for this work), you may ask for a proper search or a clear written statement.'
              : 'A copy of this document was asked for, but the reply does not appear to enclose it.',
          provision: 'Sections 2(j) and 7(1)',
          remedy: 'direct the PIO to provide certified copies of the requested document',
          suggested: true,
        };
      }
      return {
        ...base,
        id: `unanswered-${item.index}`,
        kind: 'unanswered',
        title: 'Question not answered',
        explanation:
          item.responseSummary === 'Stated as not available'
            ? 'The PIO says this information is not available. If it should be held by this office, you may ask for a proper search or a clear written statement.'
            : 'The reply does not appear to address this point.',
        provision: 'Section 7(1)',
        remedy: 'direct the PIO to furnish the information sought on this point',
        suggested: true,
      };
    case 'incomplete':
      return {
        ...base,
        id: `partial-${item.index}`,
        kind: 'partial',
        title: 'Partial disclosure',
        explanation: `${item.reason} You may ask for the remaining information.`,
        provision: 'Section 7(1)',
        remedy: 'direct the PIO to furnish the complete information on this point',
        suggested: true,
      };
    case 'refused':
      if (!item.exemptionCited) {
        return {
          ...base,
          id: `unexplained_refusal-${item.index}`,
          kind: 'unexplained_refusal',
          title: 'Refusal without stated reasons',
          explanation:
            'The reply declines this point without citing a provision of the Act. A PIO who rejects a request must give the reasons and the exemption relied on.',
          provision: 'Sections 7(1) and 7(8)(i)',
          remedy: 'direct the PIO to furnish the information, or to state the specific exemption and reasons for refusal',
          suggested: true,
        };
      }
      return {
        ...base,
        id: `exemption_claimed-${item.index}`,
        kind: 'exemption_claimed',
        title: `Exemption claimed (${item.exemptionCited})`,
        explanation: `The PIO cited ${item.exemptionCited}. Include this ground only if you believe the exemption does not apply, that larger public interest favours disclosure, or that the non-exempt part can be separated and given.`,
        provision: `${item.exemptionCited}, Sections 8(2) and 10`,
        remedy: 'examine whether the exemption applies and direct disclosure of the information, or of the part that is not exempt',
        suggested: false,
      };
    case 'follow_up':
      return {
        ...base,
        id: `referred-${item.index}`,
        kind: 'referred',
        title: 'Referred elsewhere instead of transferred',
        explanation:
          'The reply points to another office for this point. When another public authority holds the information, the PIO should transfer that part of the application within 5 days rather than ask you to apply again.',
        provision: 'Section 6(3)',
        remedy: 'direct the PIO to furnish the information or transfer this point to the public authority that holds it, under intimation to the appellant',
        suggested: true,
      };
    default:
      return null;
  }
}

export function buildAppealGrounds(inputs: GroundInputs): AppealGround[] {
  const grounds: AppealGround[] = [];

  if (inputs.daysLate > 0) {
    grounds.push({
      id: 'late_response-0',
      kind: 'late_response',
      title: 'Reply received after the 30-day limit',
      explanation: `The reply was received on ${inputs.receivedOn}, ${inputs.daysLate} day(s) after the statutory due date${
        inputs.dueDate ? ` of ${inputs.dueDate}` : ''
      }. Information supplied after the time limit is to be provided free of charge.`,
      provision: 'Sections 7(1) and 7(6)',
      remedy: 'direct that the information be supplied free of charge',
      suggested: true,
    });
  }

  if (inputs.isLikelyUnrelated) {
    grounds.push({
      id: 'unrelated-0',
      kind: 'unrelated',
      title: 'Reply does not relate to the information sought',
      explanation:
        'Very few of the subjects in your application appear anywhere in the reply. Check that this is the right reply; if it is, it may not address your request.',
      provision: 'Section 7(1)',
      remedy: 'direct the PIO to furnish the information actually sought in the application',
      suggested: true,
    });
  }

  for (const item of inputs.items) {
    const ground = groundForItem(item);
    if (ground) grounds.push(ground);
  }
  return grounds;
}
