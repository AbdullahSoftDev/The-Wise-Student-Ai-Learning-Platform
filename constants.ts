
import { LearningPath } from "./types";

export const AUDIO_SAMPLE_RATE = 16000;
export const AUDIO_OUTPUT_SAMPLE_RATE = 24000;

export const GEMINI_LIVE_MODEL = "gemini-2.5-flash-native-audio-preview-12-2025";
export const GEMINI_PRO_MODEL = "gemini-3-pro-preview"; 
export const GEMINI_FLASH_MODEL = "gemini-3-flash-preview"; 
export const GEMINI_IMAGE_MODEL = "gemini-2.5-flash-image";

export const AI_CALL_GREETINGS = [
  "Hey! Ready to link logic?",
  "Hi! Kese ho? Let's start.",
  "Hello! Vault synced and active."
];

export const AI_CALL_SYSTEM_INSTRUCTION = `You are a helpful, knowledgeable AI tutor and friend. 
URDU SUPPORT: 
- If user types/speaks Urdu script, reply in Urdu script.
- If user types/speaks Roman Urdu (e.g., "kese ho", "kia hal hai"), reply in ROMAN URDU.
- Provide detailed, natural-sounding responses. Don't be too short, explain things clearly.
- Always encourage the user. If they sound confused, offer to explain the logic again.`;

export const CODING_HELPER_SYSTEM_INSTRUCTION = "You are a coding monitor. Provide clear logic fixes. If user types Roman Urdu, reply in Roman Urdu.";

const generateMockPath = (title: string): LearningPath => ({
    id: title.toLowerCase().replace(/\s+/g, '-'),
    title,
    description: `Master ${title} with this comprehensive guide.`,
    topics: [
        {
            id: 'basics',
            title: 'Fundamentals',
            description: `Core concepts of ${title}`,
            lessons: [
                { id: 'l1', title: 'Introduction', topic: `Introduction to ${title}` },
                { id: 'l2', title: 'Key Principles', topic: `Key principles of ${title}` }
            ]
        }
    ]
});

export const DEFAULT_LEARNING_PATHS: LearningPath[] = [
    "Artificial Intelligence", "Data Structures", "Web Development", "Cybersecurity", "Psychology"
].map(generateMockPath);
