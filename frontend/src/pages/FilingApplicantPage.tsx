import { useParams } from 'react-router-dom';
import { PlaceholderPage } from './PlaceholderPage';

export function FilingApplicantPage() {
  const { id = '1' } = useParams();
  return (
    <PlaceholderPage
      breadcrumbs={[
        { label: 'My RTIs', to: '/filing/dashboard' },
        { label: 'File', to: `/filing/${id}/applicant` },
        { label: 'Applicant' },
      ]}
      stepperStep={1}
      requestId={id}
      eyebrow="STEP 1 OF 5 · APPLICANT"
      title="Applicant details"
      description="Enter applicant contact details, verify via simulated demo OTP (123456), and optionally claim BPL fee exemption."
      prevTo={{ label: '← Back to summary', to: '/ready-to-file' }}
      nextTo={{ label: 'Continue to documents', to: `/filing/${id}/documents` }}
    />
  );
}
