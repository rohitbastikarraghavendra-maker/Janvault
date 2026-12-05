/**
 * English translations of the built-in Hindi and Kannada example questions.
 *
 * The rules engine reads English only: Hindi and Kannada questions are translated by Sarvam
 * first. These stored translations let the home-page examples work before SARVAM_API_KEY is
 * set. Keep in sync with backend/app/services/demo_translations.py.
 */

const EXAMPLES: Record<string, string> = {
  // Broken streetlights (Hindi)
  'मेरे इलाके में पिछले तीन महीने से स्ट्रीट लाइटें खराब हैं। कई बार शिकायत करने के बाद भी नगर निगम ने उन्हें ठीक नहीं किया है। मैं इस समस्या का समाधान कैसे करवा सकता हूँ?':
    'The streetlights in my area have been broken for the last three months. Even after complaining several times, the Municipal Corporation has not fixed them. How can I get this problem solved?',
  // Streetlight spending (Kannada)
  'ನಮ್ಮ ಬಡಾವಣೆಯಲ್ಲಿ ಬೀದಿ ದೀಪಗಳು ಕೆಟ್ಟು ಹೋಗಿವೆ. 2024-25 ರಲ್ಲಿ ನಮ್ಮ ವಾರ್ಡ್‌ನ ಬೀದಿ ದೀಪ ನಿರ್ವಹಣೆಗೆ ಮಾಡಿದ ವೆಚ್ಚದ ಮಾಹಿತಿ ನೀಡಿ.':
    'The streetlights in our locality have broken down. Provide information on the expenditure incurred on streetlight maintenance in our ward during 2024-25.',
};

const normalize = (text: string) => text.split(/\s+/).filter(Boolean).join(' ');

const LOOKUP = new Map(Object.entries(EXAMPLES).map(([k, v]) => [normalize(k), v]));

/** The stored English translation of a built-in example, if this is one. */
export function storedTranslation(text: string): string | undefined {
  return LOOKUP.get(normalize(text));
}

export const TRANSLATION_UNAVAILABLE_MESSAGE =
  'Questions in Hindi or Kannada are translated to English before they are analyzed, but the translation service is not available right now. Type your question in English, or try again once the language service is running.';
