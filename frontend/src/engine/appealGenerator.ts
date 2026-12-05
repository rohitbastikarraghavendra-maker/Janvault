import { getAuthorityById } from '../data/authorities';
import type { AppealGround, RTIRequest } from '../types/rti';

export function generateFirstAppealDraft(
  request: RTIRequest,
  effectiveDateLabel: string
): string {
  const authority = getAuthorityById(request.selectedAuthorityId);
  const faaTitle =
    authority?.faaTitle ?? 'The First Appellate Authority, Concerned Public Authority';
  const authorityName =
    authority?.name ??
    request.authorityMatch?.recommended.name ??
    'Concerned Public Authority';
  const pioAddress =
    authority?.pioAddress ??
    request.authorityMatch?.recommended.pioAddress ??
    'Jurisdictional Secretariat Office';
  const regNo = request.registrationNumber ?? `RTI/DEMO/${request.id}`;
  const filedDate = request.filedAt ?? request.createdAt;
  const expiryDate = request.dueDate ?? effectiveDateLabel;
  const applicantName = request.applicant?.name ?? 'Demo Applicant';

  return `To,
${faaTitle},
${authorityName},
${pioAddress}.

Subject: First Appeal under Section 19(1) of the Right to Information Act, 2005
Reference: Original RTI Registration No. ${regNo} (Filed on ${filedDate})

Sir / Madam,

1. Details of Original RTI Application:
   - Registration Number: ${regNo}
   - Public Authority: ${authorityName}
   - Date of Filing: ${filedDate}
   - Statutory 30-Day Expiry Date under Section 7(1): ${expiryDate}

2. Grounds of Appeal:
   Deemed refusal under Section 7(2) — no response received within 30 days of filing the original RTI application regarding "${request.intent.subject}".

3. Relief / Prayer Sought:
   In view of the expiry of the statutory 30-day period under Section 7(1) of the RTI Act, 2005, I respectfully pray that the Hon'ble First Appellate Authority direct the concerned PIO to furnish the requested information immediately and free of charge under Section 7(6) of the Act without demanding any additional fees.

4. Declaration:
   I hereby state that the information sought does not fall within the exemptions under Sections 8 or 9 of the RTI Act, 2005, to the best of my knowledge.

Appellant: ${applicantName}
Date: ${effectiveDateLabel}`;
}

function quote(text: string, max = 220): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

/**
 * First Appeal for a reply that appears incomplete. Each ground quotes the original
 * request and the reply, names the provision, and is worded as an observation.
 * Only the grounds the citizen ticked are passed in.
 */
export function generateEvidenceAppeal(
  request: RTIRequest,
  grounds: AppealGround[],
  effectiveDateLabel: string
): string {
  const authority = getAuthorityById(request.selectedAuthorityId);
  const faaTitle =
    authority?.faaTitle ?? 'The First Appellate Authority, Concerned Public Authority';
  const authorityName =
    authority?.name ?? request.authorityMatch?.recommended.name ?? 'Concerned Public Authority';
  const pioAddress =
    authority?.pioAddress ??
    request.authorityMatch?.recommended.pioAddress ??
    'Jurisdictional Secretariat Office';
  const regNo = request.registrationNumber ?? `RTI/DEMO/${request.id}`;
  const filedDate = request.filedAt ?? request.createdAt;
  const applicantName = request.applicant?.name ?? 'Demo Applicant';
  const response = request.response;
  const receivedOn = response?.receivedOn ?? effectiveDateLabel;

  const groundLines = grounds.map((g, i) => {
    const label = `(${LETTERS[i] ?? i + 1})`;
    const lines = [`   ${label} ${g.itemIndex ? `Point ${g.itemIndex} — ` : ''}${g.title}`];
    if (g.question) lines.push(`       Information sought: "${quote(g.question)}"`);
    if (g.itemIndex) {
      lines.push(
        g.responseExcerpt
          ? `       Reply received: "${quote(g.responseExcerpt)}"`
          : '       Reply received: The reply does not appear to address this point.'
      );
    }
    lines.push(`       Observation: ${g.explanation}`);
    lines.push(`       Provision: ${g.provision} of the RTI Act, 2005.`);
    return lines.join('\n');
  });

  const remedies = Array.from(
    new Map(
      grounds.map((g) => {
        const points = grounds
          .filter((o) => o.remedy === g.remedy && o.itemIndex)
          .map((o) => o.itemIndex);
        const suffix = points.length ? ` (point${points.length > 1 ? 's' : ''} ${points.join(', ')})` : '';
        return [g.remedy, `${g.remedy}${suffix}`];
      })
    ).values()
  );
  const reliefLines = [
    ...remedies.map((r, i) => `   (${LETTERS[i]}) ${r.charAt(0).toUpperCase()}${r.slice(1)};`),
    `   (${LETTERS[remedies.length]}) Pass any other order that the Hon'ble First Appellate Authority considers appropriate.`,
  ];

  return `To,
${faaTitle},
${authorityName},
${pioAddress}.

Subject: First Appeal under Section 19(1) of the Right to Information Act, 2005
Reference: RTI Registration No. ${regNo} (Filed on ${filedDate}); reply of the PIO received on ${receivedOn}

Sir / Madam,

1. Details of the Original RTI Application:
   - Registration Number: ${regNo}
   - Public Authority: ${authorityName}
   - Date of Filing: ${filedDate}
   - Date of Receipt of PIO's Reply: ${receivedOn}${response?.fileName ? ` (${response.fileName})` : ''}

2. Grounds of Appeal:
   I have compared the reply with my application point by point. The reply appears not to fully meet the request in the following respects:

${groundLines.join('\n\n')}

3. Relief / Prayer Sought:
   I respectfully request the Hon'ble First Appellate Authority to:
${reliefLines.join('\n')}

4. Declaration:
   This appeal is filed within 30 days of receiving the PIO's reply, as required by Section 19(1). The grounds above are based on the reply as received, and I request that the original records be examined.

Appellant: ${applicantName}
Date: ${effectiveDateLabel}`;
}
