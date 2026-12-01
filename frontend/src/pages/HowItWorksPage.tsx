import { PlaceholderPage } from './PlaceholderPage';

export function HowItWorksPage() {
  return (
    <PlaceholderPage
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'How it works' },
      ]}
      eyebrow="PROCESS OVERVIEW"
      title="How it works"
      description="Walk through the five stages of RTI Navigator: Understand, Find the authority, Prepare the request, File, and Follow up."
      prevTo={{ label: 'Start a request', to: '/' }}
      nextTo={{ label: 'View Help', to: '/help' }}
    />
  );
}
