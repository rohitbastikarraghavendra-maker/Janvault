import { PlaceholderPage } from './PlaceholderPage';

export function DraftPage() {
  return (
    <PlaceholderPage
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Authority', to: '/authority' },
        { label: 'Draft' },
      ]}
      eyebrow="SECTION 6 DRAFT"
      title="Prepare your RTI request."
      description="Review and refine your structured Section 6 RTI application before running statutory pre-filing quality checks."
      prevTo={{ label: '← Back to authority', to: '/authority' }}
      nextTo={{ label: 'Run quality checks', to: '/quality-check' }}
    />
  );
}
