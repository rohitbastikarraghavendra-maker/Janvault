import { useParams } from 'react-router-dom';
import { PlaceholderPage } from './PlaceholderPage';

export function FilingPaymentPage() {
  const { id = '1' } = useParams();
  return (
    <PlaceholderPage
      breadcrumbs={[
        { label: 'My RTIs', to: '/filing/dashboard' },
        { label: 'File', to: `/filing/${id}/applicant` },
        { label: 'Payment' },
      ]}
      stepperStep={3}
      requestId={id}
      eyebrow="STEP 3 OF 5 · FEE"
      title="Application fee"
      description="Simulated ₹10 statutory application fee (or ₹0 for BPL-exempt applicants) with explicit success and failure test paths."
      prevTo={{ label: '← Back to documents', to: `/filing/${id}/documents` }}
      nextTo={{ label: 'Continue to review', to: `/filing/${id}/review` }}
    />
  );
}
