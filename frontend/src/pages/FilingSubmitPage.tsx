import { useParams } from 'react-router-dom';
import { PlaceholderPage } from './PlaceholderPage';

export function FilingSubmitPage() {
  const { id = '1' } = useParams();
  return (
    <PlaceholderPage
      breadcrumbs={[
        { label: 'My RTIs', to: '/filing/dashboard' },
        { label: 'File', to: `/filing/${id}/applicant` },
        { label: 'Submit' },
      ]}
      stepperStep={5}
      requestId={id}
      eyebrow="STEP 5 OF 5 · SUBMITTED"
      title="Application submitted"
      description="Displays your generated demo registration number (RTI/YYYY/NNNNN), filing date, 30-day statutory deadline, and downloadable receipt."
      prevTo={{ label: 'View request detail', to: `/filing/${id}` }}
      nextTo={{ label: 'Go to My RTIs', to: '/filing/dashboard' }}
    />
  );
}
