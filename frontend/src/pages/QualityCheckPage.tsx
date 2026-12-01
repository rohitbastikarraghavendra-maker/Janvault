import { PlaceholderPage } from './PlaceholderPage';

export function QualityCheckPage() {
  return (
    <PlaceholderPage
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Draft', to: '/draft' },
        { label: 'Review' },
      ]}
      eyebrow="PRE-FILING CHECKS"
      title="Review your request."
      description="Five statutory readiness checks verify authority selection, jurisdiction, record clarity, specificity, and the 3,000-character limit."
      prevTo={{ label: '← Back to draft', to: '/draft' }}
      nextTo={{ label: 'Continue to filing', to: '/ready-to-file' }}
    />
  );
}
