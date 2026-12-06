import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ExternalLink } from 'lucide-react';
import { VoiceInputButton } from '../components/VoiceInputButton';
import { WalkthroughWidget } from '../components/WalkthroughWidget';
import { useRTI } from '../context/RTIContext';
import { LANGUAGE_LABELS, scriptLanguage } from '../services/api';
import type { InputLanguage } from '../types/rti';

interface ExamplePrompt {
  label: string;
  text: string;
  tag: string;
  language: InputLanguage;
}

const MAX_QUESTION_LENGTH = 1000;

const INPUT_LANGUAGES: InputLanguage[] = ['en', 'hi', 'kn'];

const PLACEHOLDERS: Record<InputLanguage, string> = {
  en: 'e.g., How much did the Ministry of Health spend on government hospitals in 2025?',
  hi: 'उदाहरण: 2025 में स्वास्थ्य मंत्रालय ने सरकारी अस्पतालों पर कितना खर्च किया?',
  kn: 'ಉದಾ: 2024-25 ರಲ್ಲಿ ನಮ್ಮ ವಾರ್ಡ್‌ನ ಬೀದಿ ದೀಪ ನಿರ್ವಹಣೆಗೆ ಮಾಡಿದ ವೆಚ್ಚದ ಮಾಹಿತಿ ನೀಡಿ.',
};

const EXAMPLE_PROMPTS: ExamplePrompt[] = [
  {
    label: 'Union health spending',
    text: 'How much did the Ministry of Health spend on government hospitals in 2025?',
    tag: 'Central RTI',
    language: 'en',
  },
  {
    label: 'Medical device procurement',
    text: 'What approvals, procurement expenditure, and regulatory clearances were involved in the procurement of medical devices for Central Government hospitals in 2025?',
    tag: 'Multi-authority',
    language: 'en',
  },
  {
    label: 'Karnataka hospital spending',
    text: 'Provide the budget allocated and expenditure incurred by the Karnataka Department of Health and Family Welfare for district hospitals during 2024-25.',
    tag: 'State RTI',
    language: 'en',
  },
  {
    label: 'Broken streetlights',
    text: 'मेरे इलाके में पिछले तीन महीने से स्ट्रीट लाइटें खराब हैं। कई बार शिकायत करने के बाद भी नगर निगम ने उन्हें ठीक नहीं किया है। मैं इस समस्या का समाधान कैसे करवा सकता हूँ?',
    tag: 'Hindi · Grievance',
    language: 'hi',
  },
  {
    label: 'Road complaint + records',
    text: 'The road outside my house in Ward 12, Bengaluru is broken and full of potholes, please fix it. Also provide the budget sanctioned and expenditure incurred on road repair in Ward 12 during 2024-25.',
    tag: 'Grievance + RTI',
    language: 'en',
  },
  {
    label: 'Streetlight spending (Kannada)',
    text: 'ನಮ್ಮ ಬಡಾವಣೆಯಲ್ಲಿ ಬೀದಿ ದೀಪಗಳು ಕೆಟ್ಟು ಹೋಗಿವೆ. 2024-25 ರಲ್ಲಿ ನಮ್ಮ ವಾರ್ಡ್‌ನ ಬೀದಿ ದೀಪ ನಿರ್ವಹಣೆಗೆ ಮಾಡಿದ ವೆಚ್ಚದ ಮಾಹಿತಿ ನೀಡಿ.',
    tag: 'Kannada · Mixed',
    language: 'kn',
  },
];

const ROUTE_STEPS = [
  {
    num: '01',
    title: 'Understand',
    desc: 'Extract language, period, and jurisdiction — and catch grievances before filing.',
  },
  {
    num: '02',
    title: 'Find the authority',
    desc: 'Match the likely Central or State Public Authority with transparent confidence.',
  },
  {
    num: '03',
    title: 'Prepare the request',
    desc: 'Draft a structured Section 6 letter, checked for offensive words and garbled text.',
  },
  {
    num: '04',
    title: 'File',
    desc: 'Walk through applicant OTP, annexures, statutory ₹10 fee, and confirmation.',
  },
  {
    num: '05',
    title: 'Follow up',
    desc: 'Track the 30-day statutory clock and unlock a Section 19(1) First Appeal.',
  },
];

const FEATURE_PILLARS = [
  {
    title: 'Deterministic routing',
    desc: 'Transparent rule-based jurisdiction classification and weighted authority matching without opaque black boxes.',
  },
  {
    title: 'Five request checks',
    desc: 'Verifies authority selection, jurisdiction, record wording, specificity, and the 3,000-character portal limit.',
  },
  {
    title: 'Ready-to-file draft',
    desc: 'Generates an editable Section 6 application formatted for CPIO or SPIO submission with copy and download.',
  },
];

const SCALE_ITEMS = [
  {
    title: 'Identity via Aadhaar / DigiLocker',
    desc: 'Replace demo OTP with verified citizen identity and automatic BPL certificate lookup.',
  },
  {
    title: 'Official RTI Portal API + ₹10 gateway',
    desc: 'Submit applications and process statutory ₹10 payments directly with rtionline.gov.in and state portals.',
  },
  {
    title: 'Maintained Central/State registry',
    desc: 'Continuously synced directory of every CPIO, SPIO, and First Appellate Authority across India.',
  },
  {
    title: 'Multi-language I/O',
    desc: 'Extend voice and text intake beyond English, Hindi, and Kannada to all Schedule VIII languages.',
  },
  {
    title: 'Human Oversight',
    desc: 'Optional legal-aid and civic volunteer review queues for sensitive or cross-department requests.',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const { analyzeQuestion } = useRTI();
  const [question, setQuestion] = useState('');
  const [language, setLanguage] = useState<InputLanguage>('en');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const trimmedLength = question.trim().length;

  const updateQuestion = (next: string) => {
    setQuestion(next);
    // Typing in Devanagari or Kannada script switches the language automatically.
    const fromScript = scriptLanguage(next);
    if (fromScript !== 'en' && fromScript !== language) {
      setLanguage(fromScript);
    }
  };

  const appendTranscript = (text: string) => {
    const combined = question.trim() ? `${question.trimEnd()} ${text}` : text;
    updateQuestion(combined.slice(0, MAX_QUESTION_LENGTH));
    setSubmitError(null);
  };

  const submitQuestion = async () => {
    if (!trimmedLength || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await analyzeQuestion(question, undefined, { inputLanguage: language });
      navigate('/suitability');
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to analyze your question.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void submitQuestion();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      void submitQuestion();
    }
  };

  return (
    <div className="w-full">
      {/* Section 3.1: Asymmetric Split Hero */}
      <section className="bg-primary-900 text-white py-10 sm:py-14 lg:py-16">
        <div className="shell-wide grid gap-8 lg:gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,680px)] items-start animate-slide-up">
          {/* Left Hero Column */}
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary-300">
              RIGHT TO INFORMATION ACT, 2005 · JURISDICTION-AWARE ROUTING
            </p>
            <h1 className="mt-3 text-[30px] sm:text-[40px] xl:text-[44px] font-extrabold tracking-tight leading-[1.08] text-white">
              File a Right to Information request in minutes — not weeks of trial and error.
            </h1>
            <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-primary-100 max-w-xl">
              Describe what records you need in plain English, Hindi, or Kannada — typed or spoken. RTI Navigator checks suitability, matches the responsible Public Information Officer, drafts your Section 6 application, and tracks the 30-day statutory deadline.
            </p>

            <WalkthroughWidget />
          </div>

          {/* Right Hero Column: Question Intake Card */}
          <div className="min-w-0 w-full panel p-5 sm:p-7 text-slate-900 dark:text-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_24px_56px_-24px_rgba(2,6,23,0.55)]">
            <p className="eyebrow">START WITH YOUR QUESTION</p>
            <h2 className="section-title mt-1.5">What information do you need?</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Be specific about the records, department, period, or subject you want to know about.
            </p>

            <form onSubmit={handleSubmit} className="mt-4">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="section-label" id="rti-language-label">
                  LANGUAGE
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="rti-language-label"
                  className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950"
                >
                  {INPUT_LANGUAGES.map((code) => {
                    const active = code === language;
                    return (
                      <button
                        key={code}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        lang={code}
                        onClick={() => setLanguage(code)}
                        className={
                          active
                            ? 'rounded-md px-3 py-1 text-xs font-semibold bg-white dark:bg-slate-800 text-primary-800 dark:text-primary-200 shadow-sm'
                            : 'rounded-md px-3 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                        }
                      >
                        {LANGUAGE_LABELS[code]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label htmlFor="rti-question-input" className="sr-only">
                What information do you need?
              </label>
              <textarea
                id="rti-question-input"
                rows={4}
                maxLength={MAX_QUESTION_LENGTH}
                lang={language}
                value={question}
                onChange={(e) => updateQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={PLACEHOLDERS[language]}
                className="input-base resize-y min-h-[116px] text-sm leading-relaxed"
              />

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-3">
                  <VoiceInputButton
                    language={language}
                    disabled={submitting}
                    onTranscript={appendTranscript}
                    onError={setVoiceError}
                  />
                  <span>Ctrl + Enter to continue</span>
                </div>
                <span className="tabular-nums font-medium">
                  {question.length}/{MAX_QUESTION_LENGTH}
                </span>
              </div>

              {voiceError && (
                <p
                  role="alert"
                  className="mt-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-800 dark:text-amber-300"
                >
                  {voiceError}
                </p>
              )}

              {submitError && (
                <p
                  role="alert"
                  className="mt-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 px-3 py-2 text-xs text-red-700 dark:text-red-300"
                >
                  {submitError}
                </p>
              )}

              {/* 4 Clickable Example Prompts */}
              <div className="mt-5">
                <p className="section-label mb-2.5">TRY AN EXAMPLE</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {EXAMPLE_PROMPTS.map((example) => (
                    <button
                      key={example.label}
                      type="button"
                      onClick={() => {
                        setQuestion(example.text);
                        setLanguage(example.language);
                        setSubmitError(null);
                        setVoiceError(null);
                      }}
                      className="text-left rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 hover:bg-primary-50/70 dark:hover:bg-primary-950/40 hover:border-primary-300 dark:hover:border-primary-700 p-3 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-primary-600 dark:text-primary-400">
                          {example.label}
                        </span>
                        <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                          {example.tag}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                        {example.text}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Submit Bar */}
              <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Saved locally in demo mode.
                </span>
                <button
                  type="submit"
                  disabled={!trimmedLength || submitting}
                  className="btn-primary gap-1.5"
                >
                  {submitting ? 'Analyzing...' : 'Continue'}
                  <ArrowRight size={15} />
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Section 3.3A: A clearer route from question to action */}
      <section className="shell-wide py-12 sm:py-16">
        <div className="max-w-2xl">
          <p className="eyebrow">HOW IT FLOWS</p>
          <h2 className="section-title mt-1.5">
            A clearer route from question to action
          </h2>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {ROUTE_STEPS.map((step) => (
            <div key={step.num} className="panel p-5 flex flex-col">
              <span className="text-xs font-bold tabular-nums text-primary-700 dark:text-primary-400">
                {step.num}
              </span>
              <h3 className="mt-2 text-base font-bold text-slate-900 dark:text-slate-100">
                {step.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 3.3B: Why this exists */}
      <section className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 py-12 sm:py-16">
        <div className="shell-wide">
          <div className="max-w-2xl">
            <p className="eyebrow">PURPOSE &amp; ARCHITECTURE</p>
            <h2 className="section-title mt-1.5">Why this exists</h2>
          </div>

          {/* 2-Column Problem vs Solution */}
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div className="panel p-6">
              <p className="section-label">THE PROBLEM</p>
              <h3 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-slate-100">
                Filing on{' '}
                <a
                  href="https://rtionline.gov.in/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-primary-700 dark:text-primary-400 hover:underline"
                >
                  rtionline.gov.in
                  <ExternalLink size={12} />
                </a>{' '}
                leaves citizens guessing
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Citizens must figure out on their own whether an issue is an RTI or a civic grievance, pick the right Central Ministry or State Department from dense dropdowns, format Section 6 questions within 3,000 characters, and manually count 30 days for a First Appeal.
              </p>
            </div>

            <div className="panel p-6 border-primary-200 dark:border-primary-900/70">
              <p className="section-label text-primary-700 dark:text-primary-400">
                THE SOLUTION
              </p>
              <h3 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-slate-100">
                What RTI Navigator changes
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                RTI Navigator starts from your plain-language question in English, Hindi, or Kannada, screens out grievances with actionable reframing, recommends the likely CPIO/SPIO with match confidence, drafts and validates your Section 6 request, and tracks the 30-day statutory appeal clock.
              </p>
            </div>
          </div>

          {/* 3-Column Feature Pillars */}
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {FEATURE_PILLARS.map((pillar) => (
              <div key={pillar.title} className="panel p-5">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 size={16} />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {pillar.title}
                  </h3>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {pillar.desc}
                </p>
              </div>
            ))}
          </div>

          {/* Pure-CSS Native <details> Accordion */}
          <details className="group panel mt-6 overflow-hidden">
            <summary className="list-none cursor-pointer px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors [&::-webkit-details-marker]:hidden">
              <div>
                <span className="section-label block">PRODUCTION ROADMAP</span>
                <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  How this could work at a larger scale
                </span>
              </div>
              <span className="text-xs font-semibold text-primary-700 dark:text-primary-400 shrink-0">
                <span className="group-open:hidden">Show</span>
                <span className="hidden group-open:inline">Hide</span>
              </span>
            </summary>

            <div className="px-6 pb-6 pt-2 border-t border-slate-200 dark:border-slate-800">
              <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 mt-2">
                {SCALE_ITEMS.map((item, idx) => (
                  <li
                    key={item.title}
                    className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5"
                  >
                    <span className="text-[11px] font-bold tabular-nums text-primary-700 dark:text-primary-400">
                      0{idx + 1}
                    </span>
                    <p className="mt-1 text-xs font-bold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {item.desc}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </details>
        </div>
      </section>

      {/* Section 3.3C: Bottom Callout Banner */}
      <section className="shell-wide py-10 sm:py-12">
        <div className="rounded-xl bg-primary-50 dark:bg-primary-950/60 border border-primary-100 dark:border-primary-900 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-primary-900 dark:text-primary-100">
              Designed for clarity, not complexity
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              See every step from plain-language intake to Section 19(1) First Appeal tracking.
            </p>
          </div>
          <Link
            to="/how-it-works"
            className="btn-primary whitespace-nowrap shrink-0"
          >
            How the process works &rarr;
          </Link>
        </div>
      </section>
    </div>
  );
}
