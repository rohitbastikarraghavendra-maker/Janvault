import { PlaceholderPage } from './PlaceholderPage';

export function SuitabilityPage() {
  return (
    <PlaceholderPage
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Start a request', to: '/' },
        { label: 'Suitability' },
      ]}
      eyebrow="RTI SUITABILITY"
      title="Is an RTI the right route?"
      description="Suitability and jurisdiction screening will determine whether your question seeks existing public records under the RTI Act, 2005 or belongs on a grievance redressal portal."
      prevTo={{ label: '← Change my request', to: '/' }}
      nextTo={{ label: 'Continue to authority', to: '/authority' }}
    />
  );
}
