export type Language = 'ar' | 'fr' | 'en';

export interface AppSettings {
  language: Language;
  apiKey: string;
  onboarded: boolean;
}

export interface Message {
  role: 'user' | 'model';
  text: string;
}

export const TRANSLATIONS = {
  en: {
    welcome: "Welcome to Basira",
    selectLanguage: "Please select your language",
    enterApiKey: "Enter your Gemini API Key",
    apiKeyPlaceholder: "Paste your key here...",
    save: "Save and Continue",
    start: "Start Basira",
    cameraDesc: "Live Description",
    chatbot: "Voice Chatbot",
    voiceMaps: "Voice Maps",
    listening: "Listening...",
    stop: "Stop",
    back: "Back",
    destination: "Where do you want to go?",
    arrived: "Have you arrived at the next point?",
    ready: "Are you ready to continue?",
    yes: "Yes",
    no: "No",
    wakeWord: "Say 'My Eye' to start",
    cameraError: "Camera access denied",
    micError: "Microphone access denied",
  },
  ar: {
    welcome: "مرحباً بك في بصيرة",
    selectLanguage: "يرجى اختيار لغتك",
    enterApiKey: "أدخل مفتاح Gemini API",
    apiKeyPlaceholder: "الصق المفتاح هنا...",
    save: "حفظ واستمرار",
    start: "ابدأ بصيرة",
    cameraDesc: "وصف مباشر",
    chatbot: "بوت دردشة",
    voiceMaps: "خرائط صوتية",
    listening: "جاري الاستماع...",
    stop: "إيقاف",
    back: "رجوع",
    destination: "إلى أين تريد الذهاب؟",
    arrived: "هل وصلت إلى النقطة التالية؟",
    ready: "هل أنت مستعد للمواصلة؟",
    yes: "نعم",
    no: "لا",
    wakeWord: "قل 'عيني' للبدء",
    cameraError: "تم رفض الوصول للكاميرا",
    micError: "تم رفض الوصول للميكروفون",
  },
  fr: {
    welcome: "Bienvenue sur Basira",
    selectLanguage: "Veuillez choisir votre langue",
    enterApiKey: "Entrez votre clé API Gemini",
    apiKeyPlaceholder: "Collez votre clé ici...",
    save: "Enregistrer et continuer",
    start: "Démarrer Basira",
    cameraDesc: "Description en direct",
    chatbot: "Chatbot vocal",
    voiceMaps: "Cartes vocales",
    listening: "Écoute...",
    stop: "Arrêter",
    back: "Retour",
    destination: "Où voulez-vous aller ?",
    arrived: "Êtes-vous arrivé au point suivant ?",
    ready: "Êtes-vous prêt à continuer ?",
    yes: "Oui",
    no: "Non",
    wakeWord: "Dites 'Mon Œil' pour commencer",
    cameraError: "Accès caméra refusé",
    micError: "Accès micro refusé",
  }
};
