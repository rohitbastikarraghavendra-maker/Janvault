import { Link } from 'react-router-dom';
import { Breadcrumb } from '../components/Breadcrumb';

const FAQS = [
  {
    eyebrow: 'RTI BASICS',
    question: 'What can I ask for under the RTI Act, 2005?',
    answer:
      'Under Section 2(f) and Section 6, Indian citizens can request existing government records, budgets, expenditures, inspection reports, approvals, contracts, and certified copies held by Central or State Public Authorities.',
  },
  {
    eyebrow: 'RTI VS GRIEVANCE',
    question: 'Why does RTI Navigator flag repair or complaint requests?',
    answer:
      'Public Information Officers can only supply records already on file — they cannot order streetlight repairs, road paving, or service fixes. When your prompt asks for action or repair, RTI Navigator directs you to CPGRAMS/municipal portals and offers an RTI reframe asking for maintenance contracts and logs.',
  },
  {
    eyebrow: 'AUTHORITY MATCHING',
    question: 'How is the Public Authority and confidence score calculated?',
    answer:
      'The deterministic engine classifies Central vs. State jurisdiction, detects state names or civic terms, and scores domain keywords across curated authorities. When top authorities score within 12 points, it displays alternatives and a 1-question clarifier.',
  },
  {
    eyebrow: 'FIRST APPEAL',
    question: 'What happens if there is no response after 30 days?',
    answer:
      'Under Section 7(1), the PIO must respond within 30 days. Failure to reply is a deemed refusal under Section 7(2). In My RTIs, overdue requests automatically unlock an editable Section 19(1) First Appeal addressed to the First Appellate Authority requesting free disclosure under Section 7(6).',
  },
  {
    eyebrow: 'DEMO SIMULATION',
    question: 'What is real vs. simulated in Demo Mode?',
    answer:
      'Intent extraction, suitability/jurisdiction rules, authority matching, and the offensive-word and garbled-text check are real and deterministic. Mobile OTP (123456), ₹10 fee simulation, RTI/YYYY/NNNNN registration numbers, and the Demo Date time-travel clock run locally in your browser without contacting government servers.',
  },
];

export function HelpPage() {
  return (
    <div className="shell py-8 w-full animate-slide-up">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'Help' },
        ]}
      />

      <div className="max-w-2xl mb-8">
        <p className="eyebrow">SUPPORT &amp; GUIDANCE</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-1.5">
          Help
        </h1>
        <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
          Common questions about the Right to Information Act, 2005, authority routing, 30-day First Appeals, and Demo Mode behavior.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {FAQS.map((faq) => (
          <div key={faq.question} className="panel p-6 flex flex-col">
            <span className="eyebrow">{faq.eyebrow}</span>
            <h2 className="mt-2 text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
              {faq.question}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {faq.answer}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-8 panel p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Want to see the full 5-step workflow?
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Review the process walkthrough or jump straight into drafting a request.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link to="/how-it-works" className="btn-secondary">
            How it works
          </Link>
          <Link to="/" className="btn-primary">
            Go to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
