import { PlaceholderPage } from './PlaceholderPage';

export function AuthorityPage() {
  return (
    <PlaceholderPage
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Start a request', to: '/suitability' },
        { label: 'Authority' },
      ]}
      eyebrow="AUTHORITY MATCH"
      title="We found the most likely record-holder."
      description="Authority matching compares your request signals against Central and State Public Authorities with transparent confidence scoring."
      prevTo={{ label: '← Back to suitability', to: '/suitability' }}
      nextTo={{ label: 'Use this authority', to: '/draft' }}
    />
  );
}
