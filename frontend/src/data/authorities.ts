import type { AuthorityRecord } from '../types/rti';

export const AUTHORITIES: AuthorityRecord[] = [
  {
    id: 'mohfw',
    name: 'Ministry of Health and Family Welfare',
    level: 'Central',
    pioTitle: 'Central Public Information Officer (CPIO)',
    pioAddress: 'Nirman Bhawan, Maulana Azad Road, New Delhi - 110011',
    faaTitle: 'First Appellate Authority & Joint Secretary, Ministry of Health and Family Welfare',
    description:
      'Apex Central ministry for national health policy, Union health budgets, AIIMS, and Central Government hospitals.',
    keywords: [
      'ministry of health',
      'government hospital',
      'central hospital',
      'aiims',
      'health expenditure',
      'health budget',
    ],
  },
  {
    id: 'cdsco',
    name: 'Central Drugs Standard Control Organisation (CDSCO)',
    level: 'Central',
    pioTitle: 'Central Public Information Officer (CPIO), CDSCO',
    pioAddress: 'FDA Bhawan, Kotla Road, New Delhi - 110002',
    faaTitle: 'First Appellate Authority & Drugs Controller General (India), CDSCO',
    description:
      'National regulatory authority for pharmaceuticals, clinical trials, and medical device approvals and clearances.',
    keywords: [
      'medical device',
      'regulatory clearance',
      'drug approval',
      'cdsco',
      'pharma',
      'import license',
      'approvals',
    ],
  },
  {
    id: 'dghs',
    name: 'Directorate General of Health Services (DGHS)',
    level: 'Central',
    pioTitle: 'Central Public Information Officer (CPIO), DGHS',
    pioAddress: 'Nirman Bhawan, New Delhi - 110011',
    faaTitle: 'First Appellate Authority & Additional Director General, DGHS',
    description:
      'Technical arm of MoHFW handling central hospital administration, equipment procurement tenders, and medical supplies.',
    keywords: [
      'procurement',
      'medical devices',
      'tender',
      'central government hospitals',
      'equipment',
    ],
  },
  {
    id: 'ka-health',
    name: 'Karnataka Department of Health and Family Welfare',
    level: 'State',
    stateName: 'Karnataka',
    pioTitle: 'State Public Information Officer (SPIO)',
    pioAddress: 'Arogya Soudha, 1st Cross, Magadi Road, Bengaluru - 560023',
    faaTitle:
      'First Appellate Authority & Commissioner, Department of Health and Family Welfare, Karnataka',
    description:
      'State authority overseeing Karnataka district and taluk hospitals, state health budgets, and public health facilities.',
    keywords: [
      'karnataka',
      'district hospital',
      'bengaluru',
      'bangalore',
      'state health',
      'health and family welfare',
    ],
  },
  {
    id: 'municipal',
    name: 'Municipal Corporation / Urban Local Body (Nagar Nigam)',
    level: 'State',
    pioTitle: 'State Public Information Officer (SPIO), Municipal Engineering & Lighting',
    pioAddress: 'Municipal Corporation Headquarters, Civic Centre (Jurisdictional ULB)',
    faaTitle: 'First Appellate Authority & Deputy Municipal Commissioner',
    description:
      'Urban local body responsible for civic infrastructure, street lighting, local roads, sanitation, and municipal water supply.',
    keywords: [
      'streetlight',
      'street light',
      'स्ट्रीट लाइट',
      'नगर निगम',
      'road',
      'pothole',
      'garbage',
      'municipal',
    ],
  },
  {
    id: 'railways',
    name: 'Ministry of Railways',
    level: 'Central',
    pioTitle: 'Central Public Information Officer (CPIO), Railway Board',
    pioAddress: 'Rail Bhawan, Raisina Road, New Delhi - 110001',
    faaTitle: 'First Appellate Authority & Executive Director, Railway Board',
    description:
      'Central ministry governing Indian Railways operations, railway stations, safety audits, ticketing/IRCTC, and rail projects.',
    keywords: [
      'railway',
      'train',
      'station',
      'irctc',
      'rail budget',
      'locomotive',
    ],
  },
  {
    id: 'morth',
    name: 'Ministry of Road Transport and Highways (MoRTH / NHAI)',
    level: 'Central',
    pioTitle: 'Central Public Information Officer (CPIO), MoRTH / NHAI',
    pioAddress: 'Transport Bhawan, 1 Parliament Street, New Delhi - 110001',
    faaTitle: 'First Appellate Authority & Chief Engineer / CGM, MoRTH / NHAI',
    description:
      'Central authority overseeing National Highways, expressways, NHAI toll plazas, and highway construction tenders.',
    keywords: [
      'national highway',
      'nhai',
      'expressway',
      'toll plaza',
      'highway tender',
    ],
  },
  {
    id: 'education',
    name: 'Ministry of Education',
    level: 'Central',
    pioTitle: 'Central Public Information Officer (CPIO), Department of Higher Education',
    pioAddress: 'Shastri Bhawan, Dr. Rajendra Prasad Road, New Delhi - 110001',
    faaTitle: 'First Appellate Authority & Joint Secretary, Ministry of Education',
    description:
      'Central ministry responsible for central universities, UGC, CBSE, NCERT, IITs/NITs, and national scholarships.',
    keywords: [
      'education',
      'ugc',
      'cbse',
      'scholarship',
      'central university',
      'iit',
      'nit',
    ],
  },
  {
    id: 'finance',
    name: 'Ministry of Finance',
    level: 'Central',
    pioTitle: 'Central Public Information Officer (CPIO), Department of Expenditure',
    pioAddress: 'North Block, Central Secretariat, New Delhi - 110001',
    faaTitle: 'First Appellate Authority & Joint Secretary, Ministry of Finance',
    description:
      'Central ministry overseeing the Union Budget, GST collections, direct and indirect taxes, customs, and public sector banking policy.',
    keywords: [
      'finance',
      'gst',
      'income tax',
      'union budget',
      'treasury',
      'customs',
    ],
  },
  {
    id: 'state-pwd',
    name: 'State Public Works Department (PWD)',
    level: 'State',
    pioTitle: 'State Public Information Officer (SPIO), Public Works Department',
    pioAddress: 'State PWD Secretariat / Chief Engineer Office (Jurisdictional State)',
    faaTitle: 'First Appellate Authority & Chief Engineer, State Public Works Department',
    description:
      'State department handling state highways, district roads, government buildings, bridges, and state civil works tenders.',
    keywords: [
      'pwd',
      'state highway',
      'bridge',
      'public works',
      'road contract',
    ],
  },
];

export function getAuthorityById(id?: string): AuthorityRecord | undefined {
  if (!id) return undefined;
  return AUTHORITIES.find((auth) => auth.id === id);
}
