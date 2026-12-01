import { useParams } from 'react-router-dom';
import { PlaceholderPage } from './PlaceholderPage';

export function FilingDocumentsPage() {
  const { id = '1' } = useParams();
  return (
    <PlaceholderPage
      breadcrumbs={[
        { label: 'My RTIs', to: '/filing/dashboard' },
        { label: 'File', to: `/filing/${id}/applicant` },
        { label: 'Documents' },
      ]}
      stepperStep={2}
      requestId={id}
      eyebrow="STEP 2 OF 5 · DOCUMENTS"
      title="Supporting documents"
      description="Attach optional BPL proof or supporting annexures locally before proceeding to the statutory fee step."
      prevTo={{ label: '← Back to applicant', to: `/filing/${id}/applicant` }}
      nextTo={{ label: 'Continue to payment', to: `/filing/${id}/payment` }}
    />
  );
}
