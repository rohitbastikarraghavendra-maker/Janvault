import { PlaceholderPage } from './PlaceholderPage';

export function ReadyToFilePage() {
  return (
    <PlaceholderPage
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Draft', to: '/draft' },
        { label: 'Ready to file' },
      ]}
      stepperStep={0}
      eyebrow="FILING SUMMARY"
      title="Ready to file."
      description="Your request has passed all five statutory checks and is ready to proceed through the 5-step guided filing wizard."
      prevTo={{ label: '← Back to review', to: '/quality-check' }}
      nextTo={{ label: 'Begin applicant details', to: '/filing/1/applicant' }}
    />
  );
}
