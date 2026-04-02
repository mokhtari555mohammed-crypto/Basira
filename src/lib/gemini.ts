import { GoogleGenAI, Type } from "@google/genai";
import { Language } from "../types";

export const getGeminiClient = (apiKey: string) => {
  return new GoogleGenAI({ apiKey });
};

export const describeImage = async (apiKey: string, base64Image: string, language: Language) => {
  const ai = getGeminiClient(apiKey);
  const prompt = language === 'ar' 
    ? "صف ما تراه في هذه الصورة باختصار شديد ومباشر للمكفوفين. ركز على العوائق والأشياء المهمة أمامهم."
    : language === 'fr'
    ? "Décrivez très brièvement et directement ce que vous voyez dans cette image pour une personne aveugle. Concentrez-vous sur les obstacles et les objets importants devant elle."
    : "Describe very briefly and directly what you see in this image for a blind person. Focus on obstacles and important objects in front of them.";

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: {
        parts: [
          { text: prompt },
          { inlineData: { data: base64Image, mimeType: "image/jpeg" } }
        ]
      }
    });
    return response.text;
  } catch (error) {
    console.error("Gemini Error:", error);
    return null;
  }
};

export const getNavigationSteps = async (apiKey: string, origin: string, destination: string, language: Language) => {
  const ai = getGeminiClient(apiKey);
  const prompt = `Provide step-by-step walking directions from ${origin} to ${destination} in ${language === 'ar' ? 'Arabic' : language === 'fr' ? 'French' : 'English'}. 
  Return the response as a JSON array of strings, where each string is a clear instruction for a blind person.
  Example: ["Turn left at the corner", "Walk 50 meters straight", "You will find a door on your right"].`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });
    return JSON.parse(response.text || "[]") as string[];
  } catch (error) {
    console.error("Gemini Navigation Error:", error);
    return [];
  }
};

export const chatWithAI = async (apiKey: string, history: {role: string, text: string}[], message: string, language: Language) => {
  const ai = getGeminiClient(apiKey);
  const systemInstruction = language === 'ar'
    ? "أنت مساعد صوتي ذكي للمكفوفين. اجعل إجاباتك قصيرة، مفيدة، وودودة."
    : language === 'fr'
    ? "Vous êtes un assistant vocal intelligent pour les aveugles. Gardez vos réponses courtes, utiles et amicales."
    : "You are a smart voice assistant for blind people. Keep your answers short, helpful, and friendly.";

  try {
    const chat = ai.chats.create({
      model: "gemini-3-flash-preview",
      config: { systemInstruction }
    });
    
    // Note: sendMessage only takes message string in this SDK version
    const response = await chat.sendMessage({ message });
    return response.text;
  } catch (error) {
    console.error("Gemini Chat Error:", error);
    return null;
  }
};
