import type { InputLanguage, RTIRequest } from '../types/rti';

type DraftFields = Pick<RTIRequest, 'draftText' | 'draftLanguage' | 'englishDraftText'>;

/**
 * The English application that is checked, filed, and quoted in appeals.
 * A Hindi or Kannada draft is only a reading copy of this English letter.
 * Keep in sync with backend/app/routers/rti.py → _english_draft_source.
 */
export function englishApplicationText(req: DraftFields): string {
  if ((req.draftLanguage ?? 'en') === 'en') return req.draftText;
  return req.englishDraftText ?? req.draftText;
}

/** The translated reading copy of the application, when one is showing. */
export function applicationReadingCopy(
  req: DraftFields
): { language: Exclude<InputLanguage, 'en'>; text: string } | undefined {
  const language = req.draftLanguage ?? 'en';
  if (language === 'en' || !req.englishDraftText) return undefined;
  return { language, text: req.draftText };
}
