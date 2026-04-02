/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Mic, 
  Camera, 
  MessageSquare, 
  MapPin, 
  Languages, 
  Key, 
  ChevronLeft, 
  Volume2, 
  VolumeX,
  Navigation,
  StopCircle,
  Play
} from 'lucide-react';
import { Language, AppSettings, TRANSLATIONS, Message } from './types';
import { describeImage, chatWithAI, getNavigationSteps } from './lib/gemini';

// --- Speech Recognition Setup ---
const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
const recognition = SpeechRecognition ? new SpeechRecognition() : null;

if (recognition) {
  recognition.continuous = true;
  recognition.interimResults = false;
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('basira_settings');
    return saved ? JSON.parse(saved) : { language: 'en', apiKey: '', onboarded: false };
  });

  const [step, setStep] = useState<'lang' | 'api' | 'main' | 'camera' | 'chat' | 'maps'>(
    settings.onboarded ? 'main' : 'lang'
  );

  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [lastTranscript, setLastTranscript] = useState('');
  
  // Camera State
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraDescription, setCameraDescription] = useState('');

  // Chat State
  const [chatHistory, setChatHistory] = useState<Message[]>([]);
  
  // Maps State
  const [navSteps, setNavSteps] = useState<string[]>([]);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');

  const t = TRANSLATIONS[settings.language];

  // --- TTS Function ---
  const speak = useCallback((text: string) => {
    if (!text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = settings.language === 'ar' ? 'ar-SA' : settings.language === 'fr' ? 'fr-FR' : 'en-US';
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, [settings.language]);

  // --- Voice Control Logic ---
  useEffect(() => {
    if (!recognition) return;

    recognition.onresult = (event: any) => {
      const transcript = event.results[event.results.length - 1][0].transcript.toLowerCase();
      setLastTranscript(transcript);
      handleVoiceCommand(transcript);
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error', event.error);
      setIsListening(false);
    };

    if (settings.onboarded) {
      recognition.start();
      setIsListening(true);
    }

    return () => {
      recognition.stop();
    };
  }, [settings.onboarded]);

  const handleVoiceCommand = (cmd: string) => {
    // Wake words: "عيني", "my eye", "mon oeil"
    if (cmd.includes('عيني') || cmd.includes('my eye') || cmd.includes('mon oeil')) {
      speak(t.welcome);
      setStep('main');
      return;
    }

    if (step === 'main') {
      if (cmd.includes('وصف') || cmd.includes('camera') || cmd.includes('description')) {
        startCamera();
      } else if (cmd.includes('دردشة') || cmd.includes('chat') || cmd.includes('bot')) {
        setStep('chat');
        speak(t.chatbot);
      } else if (cmd.includes('خرائط') || cmd.includes('map') || cmd.includes('navigation')) {
        setStep('maps');
        speak(t.destination);
      }
    }

    if (step === 'chat') {
      handleChat(cmd);
    }

    if (step === 'maps' && navSteps.length === 0) {
      setDestination(cmd);
      startNavigation(cmd);
    }

    if (step === 'maps' && navSteps.length > 0) {
      if (cmd.includes('نعم') || cmd.includes('yes') || cmd.includes('oui')) {
        nextNavStep();
      }
    }
  };

  // --- Settings Handlers ---
  const saveSettings = (newSettings: Partial<AppSettings>) => {
    const updated = { ...settings, ...newSettings };
    setSettings(updated);
    localStorage.setItem('basira_settings', JSON.stringify(updated));
  };

  const completeOnboarding = () => {
    saveSettings({ onboarded: true });
    setStep('main');
    speak(t.welcome);
  };

  // --- Camera Logic ---
  const startCamera = async () => {
    setStep('camera');
    setIsCameraActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      // Start periodic description
      describePeriodically();
    } catch (err) {
      speak(t.cameraError);
    }
  };

  const stopCamera = () => {
    setIsCameraActive(false);
    if (videoRef.current?.srcObject) {
      (videoRef.current.srcObject as MediaStream).getTracks().forEach(track => track.stop());
    }
    setStep('main');
  };

  const describePeriodically = async () => {
    if (!isCameraActive || !videoRef.current) return;

    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0);
      const base64 = canvas.toDataURL('image/jpeg').split(',')[1];
      const desc = await describeImage(settings.apiKey, base64, settings.language);
      if (desc) {
        setCameraDescription(desc);
        speak(desc);
      }
    }
    
    // Repeat every 5 seconds if still active
    setTimeout(() => {
      if (isCameraActive) describePeriodically();
    }, 5000);
  };

  // --- Chat Logic ---
  const handleChat = async (text: string) => {
    setChatHistory(prev => [...prev, { role: 'user', text }]);
    const response = await chatWithAI(settings.apiKey, chatHistory.map(m => ({ role: m.role, text: m.text })), text, settings.language);
    if (response) {
      setChatHistory(prev => [...prev, { role: 'model', text: response }]);
      speak(response);
    }
  };

  // --- Maps Logic ---
  const startNavigation = async (dest: string) => {
    speak(settings.language === 'ar' ? `جاري البحث عن الطريق إلى ${dest}` : `Finding route to ${dest}`);
    // In a real app, we'd use geolocation. Here we simulate origin.
    const steps = await getNavigationSteps(settings.apiKey, "Current Location", dest, settings.language);
    setNavSteps(steps);
    setCurrentStepIndex(0);
    if (steps.length > 0) {
      speak(steps[0]);
      setTimeout(() => speak(t.arrived), 3000);
    }
  };

  const nextNavStep = () => {
    if (currentStepIndex < navSteps.length - 1) {
      const nextIdx = currentStepIndex + 1;
      setCurrentStepIndex(nextIdx);
      speak(navSteps[nextIdx]);
      setTimeout(() => speak(t.arrived), 4000);
    } else {
      speak(settings.language === 'ar' ? "لقد وصلت لوجهتك" : "You have arrived at your destination");
      setNavSteps([]);
      setStep('main');
    }
  };

  const language = settings.language;

  // --- UI Components ---

  if (step === 'lang') {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-6 font-sans">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center space-y-8 w-full max-w-md">
          <Languages className="w-16 h-16 mx-auto text-blue-500" />
          <h1 className="text-3xl font-bold tracking-tight">Select Language</h1>
          <div className="grid gap-4">
            {(['en', 'ar', 'fr'] as Language[]).map((l) => (
              <button
                key={l}
                onClick={() => {
                  saveSettings({ language: l });
                  setStep('api');
                }}
                className="w-full py-6 text-2xl font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-2xl transition-all active:scale-95"
              >
                {l === 'en' ? 'English' : l === 'ar' ? 'العربية' : 'Français'}
              </button>
            ))}
          </div>
        </motion.div>
      </div>
    );
  }

  if (step === 'api') {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-6 font-sans">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center space-y-8 w-full max-w-md">
          <Key className="w-16 h-16 mx-auto text-amber-500" />
          <h1 className="text-2xl font-bold">{t.enterApiKey}</h1>
          <input
            type="password"
            placeholder={t.apiKeyPlaceholder}
            className="w-full p-4 bg-zinc-900 border border-zinc-800 rounded-xl text-center focus:ring-2 focus:ring-amber-500 outline-none"
            onChange={(e) => saveSettings({ apiKey: e.target.value })}
            value={settings.apiKey}
          />
          <button
            onClick={completeOnboarding}
            disabled={!settings.apiKey}
            className="w-full py-4 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-zinc-950 font-bold rounded-xl transition-all"
          >
            {t.save}
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white font-sans flex flex-col">
      {/* Header */}
      <header className="p-6 flex items-center justify-between border-b border-zinc-900">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
            <Volume2 className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tighter">BASIRA</h1>
        </div>
        <div className="flex items-center gap-2 text-zinc-500 text-sm">
          {isListening ? (
            <span className="flex items-center gap-1 text-green-500">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              {t.listening}
            </span>
          ) : (
            <span className="flex items-center gap-1">
              <VolumeX className="w-4 h-4" />
              Offline
            </span>
          )}
        </div>
      </header>

      <main className="flex-1 overflow-hidden relative">
        <AnimatePresence mode="wait">
          {step === 'main' && (
            <motion.div
              key="main"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="h-full flex flex-col items-center justify-center p-6 gap-6"
            >
              <button
                onClick={startCamera}
                className="w-full flex-1 bg-blue-600 hover:bg-blue-700 rounded-3xl flex flex-col items-center justify-center gap-4 transition-all active:scale-95 shadow-xl shadow-blue-900/20"
              >
                <Camera className="w-16 h-16" />
                <span className="text-2xl font-bold">{t.cameraDesc}</span>
              </button>

              <div className="w-full flex gap-6 h-1/3">
                <button
                  onClick={() => setStep('chat')}
                  className="flex-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-3xl flex flex-col items-center justify-center gap-3 transition-all active:scale-95"
                >
                  <MessageSquare className="w-10 h-10 text-purple-500" />
                  <span className="font-bold">{t.chatbot}</span>
                </button>
                <button
                  onClick={() => setStep('maps')}
                  className="flex-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-3xl flex flex-col items-center justify-center gap-3 transition-all active:scale-95"
                >
                  <MapPin className="w-10 h-10 text-emerald-500" />
                  <span className="font-bold">{t.voiceMaps}</span>
                </button>
              </div>

              <p className="text-zinc-500 text-center animate-bounce mt-4">
                {t.wakeWord}
              </p>
            </motion.div>
          )}

          {step === 'camera' && (
            <motion.div
              key="camera"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full relative bg-black"
            >
              <video
                ref={videoRef}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex flex-col justify-end p-8">
                <div className="bg-zinc-900/90 backdrop-blur-md p-6 rounded-2xl border border-zinc-800 mb-8">
                  <p className="text-xl font-medium leading-relaxed">
                    {cameraDescription || "Scanning..."}
                  </p>
                </div>
                <button
                  onClick={stopCamera}
                  className="w-full py-6 bg-red-600 rounded-2xl font-bold text-xl flex items-center justify-center gap-3"
                >
                  <StopCircle className="w-8 h-8" />
                  {t.stop}
                </button>
              </div>
            </motion.div>
          )}

          {step === 'chat' && (
            <motion.div
              key="chat"
              initial={{ x: 100, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -100, opacity: 0 }}
              className="h-full flex flex-col p-6"
            >
              <button onClick={() => setStep('main')} className="flex items-center gap-2 text-zinc-400 mb-6">
                <ChevronLeft /> {t.back}
              </button>
              
              <div className="flex-1 overflow-y-auto space-y-4 mb-6 pr-2">
                {chatHistory.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-zinc-600 text-center">
                    <MessageSquare className="w-16 h-16 mb-4 opacity-20" />
                    <p>Start talking to the assistant</p>
                  </div>
                )}
                {chatHistory.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-[80%] p-4 rounded-2xl ${
                      msg.role === 'user' ? 'bg-blue-600 text-white' : 'bg-zinc-900 border border-zinc-800'
                    }`}>
                      {msg.text}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col items-center gap-4">
                <div className={`w-20 h-20 rounded-full flex items-center justify-center transition-all ${
                  isSpeaking ? 'bg-purple-600 animate-pulse' : 'bg-zinc-900'
                }`}>
                  <Mic className={`w-10 h-10 ${isListening ? 'text-blue-500' : 'text-zinc-700'}`} />
                </div>
                <p className="text-zinc-500">{isListening ? t.listening : 'Microphone Off'}</p>
              </div>
            </motion.div>
          )}

          {step === 'maps' && (
            <motion.div
              key="maps"
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              className="h-full flex flex-col p-6"
            >
              <button onClick={() => setStep('main')} className="flex items-center gap-2 text-zinc-400 mb-6">
                <ChevronLeft /> {t.back}
              </button>

              <div className="flex-1 flex flex-col items-center justify-center text-center space-y-8">
                {navSteps.length === 0 ? (
                  <>
                    <Navigation className="w-24 h-24 text-emerald-500 animate-pulse" />
                    <h2 className="text-3xl font-bold">{t.destination}</h2>
                    <p className="text-zinc-500">Say the name of the place you want to go</p>
                  </>
                ) : (
                  <div className="w-full space-y-8">
                    <div className="bg-emerald-600/20 border border-emerald-500/30 p-8 rounded-3xl">
                      <p className="text-3xl font-bold leading-tight">
                        {navSteps[currentStepIndex]}
                      </p>
                    </div>
                    
                    <div className="space-y-4">
                      <p className="text-xl text-zinc-400">{t.arrived}</p>
                      <div className="flex gap-4">
                        <button
                          onClick={nextNavStep}
                          className="flex-1 py-6 bg-emerald-600 rounded-2xl text-2xl font-bold"
                        >
                          {t.yes}
                        </button>
                        <button
                          onClick={() => speak(navSteps[currentStepIndex])}
                          className="flex-1 py-6 bg-zinc-900 border border-zinc-800 rounded-2xl text-2xl font-bold"
                        >
                          {t.no}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Voice Visualizer Overlay */}
      {isSpeaking && (
        <div className="fixed bottom-0 left-0 right-0 h-1 bg-blue-500 animate-pulse" />
      )}
    </div>
  );
}
