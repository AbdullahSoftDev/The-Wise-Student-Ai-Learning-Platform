
import { GoogleGenAI, Modality, Type, Chat } from "@google/genai";
import { LearningPath } from "./types";
import { GEMINI_FLASH_MODEL, GEMINI_IMAGE_MODEL } from "./constants";
import { supabase } from "./supabaseClient";

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  let lastError: any;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      const errorStr = JSON.stringify(error).toLowerCase();
      if (errorStr.includes('429') && i < maxRetries - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

export const getActiveApiKey = async (): Promise<string> => {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.email) {
            const { data: userEntry } = await supabase.from('keys').select('apikey').eq('user', user.email).maybeSingle();
            if (userEntry?.apikey) return userEntry.apikey;
        }
        const { data: adminEntry } = await supabase.from('keys').select('apikey').eq('user', 'admin').maybeSingle();
        if (adminEntry?.apikey) return adminEntry.apikey;
    } catch (e) {}
    return process.env.API_KEY || "";
};

export const getGenAIInstance = async () => {
  const apiKey = await getActiveApiKey();
  return new GoogleGenAI({ apiKey });
};

export const generateText = async (prompt: string, model = GEMINI_FLASH_MODEL) => {
  return withRetry(async () => {
    const ai = await getGenAIInstance();
    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
      config: { temperature: 0.7 } 
    });
    return { text: response.text || "" };
  });
};

export const startChat = async (history: any[] = []): Promise<Chat> => {
  const ai = await getGenAIInstance();
  const formattedHistory = history.map(m => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: m.text || m.content }]
  }));
  
  return ai.chats.create({
    model: GEMINI_FLASH_MODEL,
    history: formattedHistory,
    config: {
      systemInstruction: "Expert AI tutor. BRIEF RESPONSES (<1s goal). If user uses Roman Urdu (e.g. hello kese ho), reply fluently in Roman Urdu. If user uses Urdu script, reply in script. No yapping.",
    }
  });
};

export const generateImage = async (prompt: string, config: any = {}) => {
  return withRetry(async () => {
    const ai = await getGenAIInstance();
    const response = await ai.models.generateContent({
      model: GEMINI_IMAGE_MODEL,
      contents: { parts: [{ text: prompt }] },
      config: { imageConfig: { aspectRatio: config.aspectRatio || "1:1" } }
    });
    const imgPart = response.candidates?.[0]?.content?.parts.find(p => p.inlineData);
    return imgPart ? `data:image/png;base64,${imgPart.inlineData.data}` : null;
  });
};

export const runCodeSimulation = async (code: string, language: string): Promise<string> => {
  const { text } = await generateText(`Execute this ${language} code and return ONLY the output:\n${code}`);
  return text;
};

export const findYouTubeVideo = async (topic: string): Promise<string> => {
  return "dQw4w9WgXcQ"; 
};
