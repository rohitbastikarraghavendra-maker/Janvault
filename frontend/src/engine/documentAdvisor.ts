import type { RTIDocument, RTIRequest } from '../types/rti';

/**
 * Suggests the supporting documents a citizen should attach (or keep ready) for a request.
 *
 * Under Section 6(2) of the RTI Act an applicant does not have to give reasons or prove
 * identity, so most attachments are recommendations that help the PIO locate the record.
 * Only BPL proof is required, and only when the fee exemption under Section 7(5) is claimed.
 */

export type DocumentRequirement = 'required' | 'recommended' | 'optional';

export interface DocumentSuggestion {
  id: string;
  title: string;
  reason: string;
  requirement: DocumentRequirement;
  category: RTIDocument['category'];
}

const PERSONAL_RE =
  /\b(my|our|mine|i\s+(?:applied|filed|submitted|registered|lodged))\b/i;

type RequestLike = Pick<RTIRequest, 'rawQuestion' | 'englishQuestion' | 'intent' | 'selectedAuthorityId' | 'applicant' | 'draftText'>;

export function suggestDocuments(request: RequestLike): DocumentSuggestion[] {
  const text = (request.englishQuestion ?? request.rawQuestion).toLowerCase();
  const tags = request.intent.tags;
  const authorityId = request.selectedAuthorityId;
  const isPersonal = PERSONAL_RE.test(text);
  const suggestions: DocumentSuggestion[] = [];

  if (request.applicant?.isBplExempt) {
    suggestions.push({
      id: 'bpl-proof',
      title: 'BPL card or certificate',
      reason: 'Required to claim the ₹0 fee exemption under Section 7(5). Without it the PIO can ask for the ₹10 fee.',
      requirement: 'required',
      category: 'BPL_PROOF',
    });
  }

  if (authorityId === 'state-food' || tags.includes('Public distribution')) {
    suggestions.push({
      id: 'ration-ack',
      title: isPersonal ? 'Ration card application acknowledgement' : 'Ration card or shop details',
      reason: isPersonal
        ? 'The acknowledgement number and date let the PIO find your application quickly.'
        : 'The fair price shop number or area helps narrow down the records.',
      requirement: isPersonal ? 'recommended' : 'optional',
      category: 'ANNEXURE',
    });
  }

  if (authorityId === 'state-police' || tags.includes('Police')) {
    suggestions.push({
      id: 'fir-copy',
      title: 'FIR copy or complaint acknowledgement',
      reason: 'The FIR / complaint number, date, and police station identify the exact case file.',
      requirement: 'recommended',
      category: 'ANNEXURE',
    });
  }

  if (authorityId === 'state-revenue' || tags.includes('Land records')) {
    suggestions.push({
      id: 'land-extract',
      title: 'RTC / khata extract or survey number details',
      reason: 'Survey number, village, and taluk let the Tahsildar office trace the land record.',
      requirement: 'recommended',
      category: 'ANNEXURE',
    });
    if (isPersonal) {
      suggestions.push({
        id: 'mutation-ack',
        title: 'Mutation / application acknowledgement',
        reason: 'Needed to trace the status of a mutation or khata application you filed.',
        requirement: 'recommended',
        category: 'ANNEXURE',
      });
    }
  }

  if (authorityId === 'epfo' || tags.includes('Provident fund')) {
    suggestions.push({
      id: 'pf-uan',
      title: 'UAN card or PF claim acknowledgement',
      reason: 'Your UAN / PF account number and claim ID are how EPFO locates your records.',
      requirement: 'recommended',
      category: 'ANNEXURE',
    });
  }

  if (authorityId === 'state-electricity' || tags.includes('Electricity')) {
    suggestions.push({
      id: 'electricity-bill',
      title: 'Recent electricity bill',
      reason: 'The consumer / RR number and sub-division on the bill identify the right office.',
      requirement: isPersonal ? 'recommended' : 'optional',
      category: 'ANNEXURE',
    });
  }

  if (tags.includes('Civic infrastructure') || tags.includes('Roads & Highways')) {
    suggestions.push({
      id: 'location-details',
      title: 'Location details (ward number, street, landmark)',
      reason: 'Pinpointing the ward or stretch of road narrows the work orders and logs requested.',
      requirement: 'optional',
      category: 'ANNEXURE',
    });
  }

  if (isPersonal && !suggestions.some((s) => s.requirement === 'recommended')) {
    suggestions.push({
      id: 'application-ack',
      title: 'Acknowledgement of your earlier application or complaint',
      reason: 'A reference number and date help the PIO find the exact file about you.',
      requirement: 'recommended',
      category: 'ANNEXURE',
    });
  }

  if (isPersonal) {
    suggestions.push({
      id: 'identity-proof',
      title: 'Identity proof (only for information about yourself)',
      reason: 'Not required for RTI, but helps when the record is about you, so it is not refused as third-party personal information under Section 8(1)(j).',
      requirement: 'optional',
      category: 'ANNEXURE',
    });
  }

  if (request.draftText.length > 3000) {
    suggestions.push({
      id: 'extra-questions',
      title: 'Annexure with the remaining questions',
      reason: 'rtionline.gov.in accepts 3,000 characters; move extra questions into an attached annexure.',
      requirement: 'recommended',
      category: 'ANNEXURE',
    });
  }

  return suggestions;
}

/** Whether a suggestion is satisfied by an attached document. */
export function isSuggestionAttached(suggestion: DocumentSuggestion, documents: RTIDocument[]): boolean {
  return documents.some(
    (doc) =>
      doc.purpose === suggestion.id ||
      (suggestion.category === 'BPL_PROOF' && doc.category === 'BPL_PROOF')
  );
}
