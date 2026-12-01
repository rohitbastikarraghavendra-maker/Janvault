import { getAuthorityById } from '../data/authorities';
import type { RTIRequest } from '../types/rti';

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
