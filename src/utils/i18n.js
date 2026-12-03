/**
 * Future-ready Multilingual Dictionary (English active, Hindi & Bengali preview stubs).
 */
export const LANGUAGES = [
  { code: 'en', label: 'English', badge: 'EN' },
  { code: 'hi', label: 'हिन्दी (Preview)', badge: 'HI' },
  { code: 'bn', label: 'বাংলা (Preview)', badge: 'BN' }
];

const DICT = {
  en: {
    brand: 'RailPulse',
    tagline: 'Live Railway Tracking & Arrival Prediction',
    heroTitle: 'Know When Your Train Arrives — Before You Leave for the Station',
    heroSubtitle: 'Check live running status, route timelines, and predicted arrival times across Indian rail corridors.',
    searchPlaceholder: 'Search by train number, name, or station (e.g. 12301, Rajdhani, Kanpur)',
    searchBtn: 'Search Trains',
    voiceUnsupported: 'Voice search preview: your browser does not support Speech Recognition, please type to search.',
    lastUpdated: 'Last updated at'
  },
  hi: {
    brand: 'रेलपल्स (RailPulse)',
    tagline: 'लाइव ट्रेन ट्रैकिंग और आगमन समय पूर्वानुमान',
    heroTitle: 'स्टेशन जाने से पहले जानें आपकी ट्रेन कब आएगी',
    heroSubtitle: 'लाइव रनिंग स्टेटस, रूट टाइमलाइन और अनुमानित आगमन समय देखें। (Multilingual Beta)',
    searchPlaceholder: 'ट्रेन नंबर, नाम या स्टेशन खोजें (जैसे 12301, Rajdhani)',
    searchBtn: 'ट्रेन खोजें',
    voiceUnsupported: 'वॉइस सर्च पूर्वावलोकन: कृपया टाइप करके खोजें।',
    lastUpdated: 'अंतिम अपडेट'
  },
  bn: {
    brand: 'রেলপালস (RailPulse)',
    tagline: 'লাইভ ট্রেন ট্র্যাকিং ও পৌঁছানোর সময় পূর্বাভাস',
    heroTitle: 'স্টেশনে যাওয়ার আগেই জানুন আপনার ট্রেন কখন পৌঁছাবে',
    heroSubtitle: 'লাইভ রানিং স্ট্যাটাস, রুট টাইমলাইন এবং সম্ভাব্য পৌঁছানোর সময় দেখুন। (Multilingual Beta)',
    searchPlaceholder: 'ট্রেন নম্বর, নাম বা স্টেশন লিখুন (যেমন 12301, Howrah)',
    searchBtn: 'ট্রেন খুঁজুন',
    voiceUnsupported: 'ভয়েস সার্চ প্রিভিউ: অনুগ্রহ করে টাইপ করে খুঁজুন।',
    lastUpdated: 'সর্বশেষ আপডেট'
  }
};

export function getStrings(lang = 'en') {
  return DICT[lang] || DICT.en;
}
