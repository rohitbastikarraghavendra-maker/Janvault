import { useParams } from 'react-router-dom';
import { PlaceholderPage } from './PlaceholderPage';

export function RequestDetailPage() {
  const { id = '1' } = useParams();
  return (
    <PlaceholderPage
      breadcrumbs={[
        { label: 'My RTIs', to: '/filing/dashboard' },
        { label: 'Request Detail' },
      ]}
      eyebrow={`REQUEST #${id}`}
      title="Registration & Tracker"
      description="Tracks the 30-day statutory deadline, displays the synthetic status timeline, and unlocks a Section 19(1) First Appeal generator when overdue."
      prevTo={{ label: '← Back to My RTIs', to: '/filing/dashboard' }}
    />
  );
}
