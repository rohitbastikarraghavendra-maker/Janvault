import { PlaceholderPage } from './PlaceholderPage';

export function HelpPage() {
  return (
    <PlaceholderPage
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Help' },
      ]}
      eyebrow="FREQUENTLY ASKED QUESTIONS"
      title="Help"
      description="Answers covering RTI Act, 2005 basics, grievance vs. information requests, authority matching, 30-day First Appeals, and demo simulation scope."
      prevTo={{ label: 'How it works', to: '/how-it-works' }}
      nextTo={{ label: 'Start a request', to: '/' }}
    />
  );
}
