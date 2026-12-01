import { useParams } from 'react-router-dom';
import { PlaceholderPage } from './PlaceholderPage';

export function FilingReviewPage() {
  const { id = '1' } = useParams();
  return (
    <PlaceholderPage
      breadcrumbs={[
        { label: 'My RTIs', to: '/filing/dashboard' },
        { label: 'File', to: `/filing/${id}/applicant` },
        { label: 'Review' },
      ]}
      stepperStep={4}
      requestId={id}
      eyebrow="STEP 4 OF 5 · REVIEW"
      title="Review and confirm"
      description="Verify the selected Public Authority, applicant details, Section 6 draft text, attachments, and payment reference before submission."
      prevTo={{ label: '← Back to payment', to: `/filing/${id}/payment` }}
      nextTo={{ label: 'Submit RTI application', to: `/filing/${id}/submit` }}
    />
  );
}
