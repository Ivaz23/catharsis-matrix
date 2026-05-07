
import { Type, Modality, LiveServerMessage, LiveCallbacks, ThinkingLevel, GoogleGenAI } from "@google/genai";
import { MatrixNumbers, UserInput, AnalysisResult, EnergyDetails, TarotReading, TarotCard, AstrologyData, AstrologyResult, CompatibilityResult, RelationshipType, HoraryResult } from '../types';
import { Cache } from './cache';

// Initialize GoogleGenAI on the client. 
// The platform handles the GEMINI_API_KEY injection.
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

const analysisCache = new Cache<AnalysisResult>('chubuk_analysis_cache');
const astrologyCache = new Cache<AstrologyResult>('chubuk_astrology_cache');
const compatibilityCache = new Cache<CompatibilityResult>('chubuk_compatibility_cache');

export const VOICE_OPTIONS = [
  { name: 'Kore', label: 'Мистическая (Kore)' },
  { name: 'Fenrir', label: 'Глубокий (Fenrir)' },
  { name: 'Puck', label: 'Мягкий (Puck)' },
  { name: 'Charon', label: 'Строгий (Charon)' },
  { name: 'Zephyr', label: 'Спокойный (Zephyr)' },
];

export const MAJOR_ARCANA = [
  "Шут", "Маг", "Жрица", "Императрица", "Император", "Жрец", "Влюбленные", 
  "Колесница", "Сила", "Отшельник", "Колесо Фортуны", "Справедливость", 
  "Повешенный", "Смерть", "Умеренность", "Дьявол", "Башня", "Звезда", 
  "Луна", "Солнце", "Суд", "Мир"
];

const MINOR_ARCANA_WANDS = ["Туз Жезлов", "Двойка Жезлов", "Тройка Жезлов", "Четверка Жезлов", "Пятерка Жезлов", "Шестерка Жезлов", "Семерка Жезлов", "Восьмерка Жезлов", "Девятка Жезлов", "Десятка Жезлов", "Паж Жезлов", "Рыцарь Жезлов", "Королева Жезлов", "Король Жезлов"];
const MINOR_ARCANA_CUPS = ["Туз Кубков", "Двойка Кубков", "Тройка Кубков", "Четверка Кубков", "Пятерка Кубков", "Шестерка Кубков", "Семерка Кубков", "Восьмерка Кубков", "Девятка Кубков", "Десятка Кубков", "Паж Кубков", "Рыцарь Кубков", "Королева Кубков", "Король Кубков"];
const MINOR_ARCANA_SWORDS = ["Туз Мечей", "Двойка Мечей", "Тройка Мечей", "Четверка Мечей", "Пятерка Мечей", "Шестерка Мечей", "Семерка Мечей", "Восьмерка Мечей", "Девятка Мечей", "Десятка Мечей", "Паж Мечей", "Рыцарь Мечей", "Королева Мечей", "Король Мечей"];
const MINOR_ARCANA_PENTACLES = ["Туз Пентаклей", "Двойка Пентаклей", "Тройка Пентаклей", "Четверка Пентаклей", "Пятерка Пентаклей", "Шестерка Пентаклей", "Семерка Пентаклей", "Восьмерка Пентаклей", "Девятка Пентаклей", "Десятка Пентаклей", "Паж Пентаклей", "Рыцарь Пентаклей", "Королева Пентаклей", "Король Пентаклей"];

export const FULL_TAROT_DECK = [
  ...MAJOR_ARCANA,
  ...MINOR_ARCANA_WANDS,
  ...MINOR_ARCANA_CUPS,
  ...MINOR_ARCANA_SWORDS,
  ...MINOR_ARCANA_PENTACLES
];

export const decodeAudioData = async (
  base64Data: string, 
  ctx: AudioContext
): Promise<AudioBuffer> => {
  const binaryString = atob(base64Data);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  
  const arrayBuffer = bytes.buffer;
  const dataInt16 = new Int16Array(arrayBuffer);
  const sampleRate = 24000;
  const numChannels = 1;
  const frameCount = dataInt16.length / numChannels;
  const audioBuffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = audioBuffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return audioBuffer;
};

// In-memory cache for audio data to reduce API calls
const audioCache: Map<string, string> = new Map();
const MAX_CACHE_SIZE = 50;

// Helper for retry logic
async function retry<T>(fn: () => Promise<T>, retries = 3, delay = 2000): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    const errorMessage = error.message || (typeof error === 'object' ? JSON.stringify(error) : String(error));
    const isQuotaExceeded = errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED');
    const isRetryable = errorMessage.includes('500') || errorMessage.includes('Rpc failed') || errorMessage.includes('fetch') || isQuotaExceeded;
    
    if (retries > 0 && isRetryable) {
      // If quota exceeded, wait significantly longer
      const waitTime = isQuotaExceeded ? Math.max(delay, 5000) : delay;
      await new Promise(resolve => setTimeout(resolve, waitTime));
      return retry(fn, retries - 1, waitTime * 2); // More aggressive backoff for quota
    }
    throw error;
  }
}

// Helper to extract JSON from potential Markdown blocks
function extractJson(text: string): any {
  try {
    // Try direct parse first
    return JSON.parse(text);
  } catch (e) {
    // Try to find JSON block
    const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/```\s*([\s\S]*?)\s*```/);
    if (jsonMatch && jsonMatch[1]) {
      try {
        return JSON.parse(jsonMatch[1].trim());
      } catch (innerE) {
        console.error("Failed to parse extracted JSON", innerE);
      }
    }
    
    // Last resort: try to find anything between { and }
    const braceMatch = text.match(/(\{[\s\S]*\})/);
    if (braceMatch && braceMatch[1]) {
      try {
        return JSON.parse(braceMatch[1].trim());
      } catch (innerE) {
        console.error("Failed to parse JSON from braces", innerE);
      }
    }
    
    throw new Error("Could not extract valid JSON from response");
  }
}

// Direct function to call the Gemini API from the client
async function callAiProxy(params: any): Promise<any> {
  const { model, contents, config } = params;
  return await ai.models.generateContent({
    model,
    contents,
    config
  });
}

export const generateAnalysis = async (
  input: UserInput, 
  matrix: MatrixNumbers
): Promise<AnalysisResult> => {
  const cacheKey = `full_v2:${input.name}:${input.birthDate}:${JSON.stringify(matrix)}`;
  const cached = analysisCache.get(cacheKey);
  if (cached) return cached;

  const prompt = `
    You are an expert Numerologist "Chubuk". Create a CONCISE, DEEP, and IMPACTFUL "Full Matrix Analysis" for:
    User: ${input.name} (${input.gender}), Born: ${input.birthDate}
    Matrix: Personality ${matrix.day}, Talent ${matrix.month}, Money ${matrix.year}, Karma ${matrix.bottom}, Soul ${matrix.center}, Destiny ${matrix.destiny}.
    
    This must be a professional, high-value analysis. Avoid filler words and "water". Be direct and mystical.
    - Introduction: Mystical and welcoming (max 3 sentences).
    - Sections: 5 concise sections covering: 
      1. Personal Power & Character (Energy ${matrix.day})
      2. Spiritual Potential & Talents (Energy ${matrix.month})
      3. Material Wealth & Career (Energy ${matrix.year})
      4. Karmic Tasks & Lessons (Energy ${matrix.bottom})
      5. Soul's Comfort Zone & Purpose (Energy ${matrix.center})
    - Forecast: Direct outlook for the current period.
    
    Return JSON (Russian). Style: Mystical, Deep, Professional.
  `;

  const result = await retry(async () => {
    const response = await callAiProxy({
      model: 'gemini-3.1-flash-lite-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            introduction: { type: Type.STRING },
            sections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  content: { type: Type.STRING }
                },
                required: ["title", "content"]
              }
            },
            forecast: { type: Type.STRING }
          },
          required: ["introduction", "sections", "forecast"]
        }
      }
    });
    return extractJson(response.text) as AnalysisResult;
  });
  
  analysisCache.set(cacheKey, result);
  return result;
};

export const generateTarotReading = async (
  cards: TarotCard[],
  question?: string,
  context?: { userInput: UserInput | null, matrix: MatrixNumbers | null }
): Promise<TarotReading> => {
  const cardsStr = cards.map((c, i) => `Position ${i+1}: ${c.name}`).join(", ");
  let contextPrompt = "";
  if (context?.matrix) {
    contextPrompt = `Connect this interpretation to the user's Destiny Matrix Energy ${context.matrix.destiny}.`;
  }
  const userQuestion = question ? `THE USER'S QUESTION IS: "${question}". FOCUS THE INTERPRETATION ON THIS QUESTION.` : "General energy reading.";

  const prompt = `
    You are "Chubuk", a master of Tarot. Interpret this Tarot spread: ${cardsStr}.
    The spread includes Major and Minor Arcana.
    Use Minor Arcana suits to estimate the speed/timing of events (Wands = fast/days, Swords = moderate/weeks, Cups = variable/months, Pentacles = slow/seasons).
    User: ${context?.userInput?.name || "Seeker"}.
    ${userQuestion}
    ${contextPrompt}
    
    Return JSON in Russian. Provide a deep, point-by-point analysis.
    
    Fields:
    - cardAnalyses: Array of objects { cardName: string, analysis: string } (detailed analysis for EACH card).
    - interactionAnalysis: String (how the cards interact and create a narrative).
    - interpretation: String (overall summary, max 3 sentences).
    - advice: String (practical mystical guidance, max 2 sentences).
    - timeFrame: String (estimated timing).
  `;

  return retry(async () => {
    const response = await callAiProxy({
      model: 'gemini-3.1-flash-lite-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            cardAnalyses: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  cardName: { type: Type.STRING },
                  analysis: { type: Type.STRING }
                },
                required: ["cardName", "analysis"]
              }
            },
            interactionAnalysis: { type: Type.STRING },
            interpretation: { type: Type.STRING },
            advice: { type: Type.STRING },
            timeFrame: { type: Type.STRING }
          },
          required: ["cardAnalyses", "interactionAnalysis", "interpretation", "advice", "timeFrame"]
        }
      }
    });
    return {
      question: userQuestion,
      cards,
      ...extractJson(response.text)
    } as TarotReading;
  });
};

export const generateHoraryAstrologyAnalysis = async (
  question: string
): Promise<HoraryResult> => {
  const prompt = `
    You are "Chubuk", a master of Horary Astrology.
    The user has asked the following question: "${question}"
    The current date and time is: ${new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })}
    
    Interpret this horary question based on the current moment.
    Return JSON in Russian. Style: Mystical, Deep, Professional.
    
    Fields:
    - question: (the original question)
    - interpretation: (deep symbolic meaning of the chart for this question, max 4 sentences)
    - advice: (practical mystical guidance, max 2 sentences)
    - timeFrame: (estimated timing for the answer to manifest, e.g., "В течение 2-3 недель", "Ближе к осени", "События произойдут стремительно")
  `;

  return retry(async () => {
    const response = await callAiProxy({
      model: 'gemini-3.1-flash-lite-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            question: { type: Type.STRING },
            interpretation: { type: Type.STRING },
            advice: { type: Type.STRING },
            timeFrame: { type: Type.STRING }
          },
          required: ["question", "interpretation", "advice", "timeFrame"]
        }
      }
    });
    return extractJson(response.text) as HoraryResult;
  });
};

export const getEnergyAnalysis = async (
  position: string,
  value: number,
  gender: 'male' | 'female'
): Promise<EnergyDetails> => {
  const prompt = `Analyze energy ${value} in position "${position}" for ${gender}. Return JSON (Russian).`;
  return retry(async () => {
    const response = await callAiProxy({
      model: 'gemini-3.1-flash-lite-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            general: { type: Type.STRING },
            positive: { type: Type.STRING },
            negative: { type: Type.STRING },
            advice: { type: Type.STRING }
          },
          required: ["general", "positive", "negative", "advice"]
        }
      }
    });
    return extractJson(response.text) as EnergyDetails;
  });
};

export const generateAstrologyAnalysis = async (
  input: UserInput,
  astroData: AstrologyData
): Promise<AstrologyResult> => {
  const cacheKey = `${input.name}:${input.birthDate}:${JSON.stringify(astroData)}`;
  const cached = astrologyCache.get(cacheKey);
  if (cached) return cached;

  const prompt = `
    You are "Chubuk", a master Astrologer. Create a deep, CONCISE, and mystical Astrology analysis for:
    User: ${input.name}, Born: ${input.birthDate}
    Zodiac: ${astroData.zodiacSign}, Element: ${astroData.element}, Planet: ${astroData.planet}, House: ${astroData.house}.
    Traits: ${astroData.traits.join(", ")}.
    
    Return JSON in Russian. Style: Mystical, Professional, Empowering. Avoid filler words and "water".
    
    Fields:
    - introduction (mystical opening about their cosmic signature, max 3 sentences)
    - natalChart (concise description of their planetary alignment and what it means for their personality)
    - aspects (array of {title, description} for life areas: Love, Career, Spirit. Each description max 3 sentences)
    - spiritualPath (deep analysis of their spiritual evolution and soul's purpose)
    - professionalPath (specific professional advice and career trajectory based on their sign)
    - karmicLessons (concise analysis of karmic challenges and lessons they must learn in this lifetime)
    - planetaryInfluences (concise breakdown of how their ruling planet and element specifically shape their daily reality and destiny)
    - advice (final spiritual guidance, max 2 sentences)
  `;

  const result = await retry(async () => {
    const response = await callAiProxy({
      model: 'gemini-3.1-flash-lite-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            introduction: { type: Type.STRING },
            natalChart: { type: Type.STRING },
            aspects: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING }
                },
                required: ["title", "description"]
              }
            },
            spiritualPath: { type: Type.STRING },
            professionalPath: { type: Type.STRING },
            karmicLessons: { type: Type.STRING },
            planetaryInfluences: { type: Type.STRING },
            advice: { type: Type.STRING }
          },
          required: ["introduction", "natalChart", "aspects", "spiritualPath", "professionalPath", "karmicLessons", "planetaryInfluences", "advice"]
        }
      }
    });
    return extractJson(response.text) as AstrologyResult;
  });
  
  astrologyCache.set(cacheKey, result);
  return result;
};

export const generateAstrologyBackground = async (sign: string): Promise<string | null> => {
  const prompt = `Cinematic cosmic background of the zodiac constellation ${sign}, nebula, stars, mystical atmosphere, high resolution, deep space aesthetic`;
  try {
    const response = await callAiProxy({
      model: 'gemini-2.5-flash-image',
      contents: { parts: [{ text: prompt }] },
    });
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) return `data:image/png;base64,${part.inlineData.data}`;
    }
    return null;
  } catch { return null; }
};

export const getSpeech = async (text: string, voiceName: string = 'Kore'): Promise<string> => {
  const cacheKey = `${voiceName}:${text}`;
  if (audioCache.has(cacheKey)) {
    return audioCache.get(cacheKey)!;
  }

  // Split text into chunks of ~1200 characters to ensure model stability and faster "time to first byte" (conceptually)
  // We split by sentence endings if possible to keep flow natural
  const chunkText = (str: string, size: number) => {
    const chunks = [];
    let current = "";
    const sentences = str.split(/([.!?]\s+)/);
    
    for (const part of sentences) {
      if ((current + part).length > size && current.length > 0) {
        chunks.push(current);
        current = part;
      } else {
        current += part;
      }
    }
    if (current) chunks.push(current);
    return chunks;
  };

  const chunks = chunkText(text, 1200);
  const audioParts: string[] = [];

  for (const chunk of chunks) {
    if (!chunk.trim()) continue;
    
    const prompt = `Read in Russian, mystical tone: "${chunk.trim()}"`;
    
    const base64Part = await retry(async () => {
      const response = await callAiProxy({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });
      const data = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!data) throw new Error("No audio data for chunk");
      return data;
    }, 5, 2000);
    
    audioParts.push(base64Part);
  }

  // Merge the chunks (RAW PCM can be simply concatenated if base64-decoded)
  const result = audioParts.join(""); // Since they are base64 strings, we can't JUST join them if we want to return a single base64
  // Actually, we NEED to decode each and merge the raw bytes, then re-encode.
  
  const mergeBase64PCM = (parts: string[]) => {
    const decoded = parts.map(p => {
      const binary = atob(p);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return bytes;
    });
    
    const totalLength = decoded.reduce((acc, curr) => acc + curr.length, 0);
    const resultBytes = new Uint8Array(totalLength);
    let offset = 0;
    for (const d of decoded) {
      resultBytes.set(d, offset);
      offset += d.length;
    }
    
    let binary = "";
    for (let i = 0; i < resultBytes.length; i++) {
      binary += String.fromCharCode(resultBytes[i]);
    }
    return btoa(binary);
  };

  const finalBase64 = mergeBase64PCM(audioParts);

  // Manage cache size
  if (audioCache.size >= MAX_CACHE_SIZE) {
    const firstKey = audioCache.keys().next().value;
    if (firstKey !== undefined) audioCache.delete(firstKey);
  }
  audioCache.set(cacheKey, finalBase64);
  
  return finalBase64;
};

export const generateMysticalBackground = async (inputName: string): Promise<string | null> => {
  const prompt = `Abstract mystical background wallpaper, sacred geometry, gold dust, deep purple, metaphysical aesthetic for "${inputName}"`;
  try {
    const response = await callAiProxy({
      model: 'gemini-2.5-flash-image',
      contents: { parts: [{ text: prompt }] },
    });
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) return `data:image/png;base64,${part.inlineData.data}`;
    }
    return null;
  } catch { return null; }
};

export const generateTarotAtmosphere = async (input: UserInput | null, matrix: MatrixNumbers | null): Promise<string | null> => {
  const energy = matrix?.destiny || 22;
  const name = input?.name || "Seeker";
  const prompt = `Mystical Tarot reading atmosphere, sacred occult desk, flickering candles, scattered cards, velvet cloth, deep indigo and gold, representing energy ${energy} for ${name}, cinematic lighting, photorealistic occult aesthetic`;
  
  try {
    const response = await callAiProxy({
      model: 'gemini-2.5-flash-image',
      contents: { parts: [{ text: prompt }] },
    });
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) return `data:image/png;base64,${part.inlineData.data}`;
    }
    return null;
  } catch { return null; }
};

export const chatWithChubuk = async (
  message: string, 
  history: { role: 'user' | 'model', text: string }[],
  context?: { userInput: UserInput | null, matrix: MatrixNumbers | null, astrology?: AstrologyData | null }
): Promise<string> => {
  let contextPrompt = "";
  if (context?.matrix) {
    contextPrompt += `Destination Matrix: Day ${context.matrix.day}, Soul ${context.matrix.center}, Destiny ${context.matrix.destiny}. `;
  }
  if (context?.astrology) {
    contextPrompt += `Astrology: Zodiac ${context.astrology.zodiacSign}, Element ${context.astrology.element}, Planet ${context.astrology.planet}. `;
  }
  
  const systemInstruction = `You are "Chubuk", a mystical Numerologist and Astrologer. Tone: Deep, warm, wise. Use the user's matrix and astrology context to answer. Russian language. ${contextPrompt} BE CONCISE. Avoid "water" and filler words. Answer directly and profoundly.`;
  const chatHistoryStr = history.map(h => `${h.role === 'user' ? 'User' : 'Chubuk'}: ${h.text}`).join('\n');
  const fullPrompt = `${systemInstruction}\n\nHistory:\n${chatHistoryStr}\n\nUser Question: ${message}\nChubuk Answer:`;

  return retry(async () => {
    const response = await callAiProxy({
      model: 'gemini-3-flash-preview',
      contents: fullPrompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
      }
    });
    return response.text || "Энергии молчат...";
  });
};

export const askChubukAboutMatrix = async (
  question: string,
  matrix: MatrixNumbers,
  userInput: UserInput
): Promise<string> => {
  const prompt = `
    You are "Chubuk", a mystical Numerologist. The user has a Matrix of Destiny with these key energies:
    Personality: ${matrix.day}, Talent: ${matrix.month}, Money: ${matrix.year}, Karma: ${matrix.bottom}, Soul: ${matrix.center}, Destiny: ${matrix.destiny}.
    User: ${userInput.name}, Gender: ${userInput.gender}.
    
    THE USER ASKS: "${question}"
    
    Provide a CONCISE, deep, mystical, and personalized answer based on their specific matrix energies. 
    Avoid "water". Use a wise and empowering tone. Russian language. Max 5 sentences.
  `;

  return retry(async () => {
    const response = await callAiProxy({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
      }
    });
    return response.text || "Энергии шепчут, но смысл ускользает... Попробуйте перефразировать вопрос.";
  });
};

export const generateCompatibilityAnalysis = async (
  user1: { name: string, matrix: MatrixNumbers, astrology: AstrologyData },
  user2: { name: string, matrix: MatrixNumbers, astrology: AstrologyData },
  relationshipType: RelationshipType = 'love',
  unionCard?: TarotCard
): Promise<CompatibilityResult> => {
  const cacheKey = `comp_v2:${relationshipType}:${user1.name}:${user1.matrix.destiny}:${user2.name}:${user2.matrix.destiny}:${unionCard?.id || 'none'}`;
  const cached = compatibilityCache.get(cacheKey);
  if (cached) return cached;

  const tarotPrompt = unionCard ? `Additionally, interpret this Tarot card for their union: "${unionCard.name}".` : "";
  const typeContext = {
    love: "romantic partnership and soulmates",
    business: "business partnership, professional synergy, and financial success",
    family: "family bonds, ancestral karma, and mutual support",
    friendship: "spiritual friendship, shared values, and long-term loyalty"
  }[relationshipType];

  const prompt = `
    You are "Chubuk", a master of Numerology, Astrology, and Tarot. Analyze the compatibility between two souls in the context of a ${typeContext}:
    
    Person 1: ${user1.name}
    Matrix 1: Personality ${user1.matrix.day}, Soul ${user1.matrix.center}, Destiny ${user1.matrix.destiny}
    Astrology 1: ${user1.astrology.zodiacSign}, Element ${user1.astrology.element}, Planet ${user1.astrology.planet}
    
    Person 2: ${user2.name}
    Matrix 2: Personality ${user2.matrix.day}, Soul ${user2.matrix.center}, Destiny ${user2.matrix.destiny}
    Astrology 2: ${user2.astrology.zodiacSign}, Element ${user2.astrology.element}, Planet ${user2.astrology.planet}
    
    ${tarotPrompt}
    
    Return JSON in Russian. Style: Mystical, Deep, Insightful. Avoid filler words and "water".
    
    Fields:
    - introduction (mystical opening about their meeting, max 3 sentences)
    - relationshipType (must be "${relationshipType}")
    - matrixCompatibility: { commonEnergy: (sum of their destiny energies reduced to 22), description: (concise interaction analysis) }
    - astrologySynergy: { score: (0-100), description: (concise astrological synergy analysis) }
    - tarotAspect: { card: (object with id and name of the union card), interpretation: (concise mystical meaning) }
    - sections: array of {title, content} for: "Common Goals", "Potential Challenges", "Spiritual Connection". Each content max 3 sentences.
    - advice (final mystical guidance, max 2 sentences)
  `;

  const result = await retry(async () => {
    const response = await callAiProxy({
      model: 'gemini-3.1-flash-lite-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            introduction: { type: Type.STRING },
            matrixCompatibility: {
              type: Type.OBJECT,
              properties: {
                commonEnergy: { type: Type.NUMBER },
                description: { type: Type.STRING }
              },
              required: ["commonEnergy", "description"]
            },
            astrologySynergy: {
              type: Type.OBJECT,
              properties: {
                score: { type: Type.NUMBER },
                description: { type: Type.STRING }
              },
              required: ["score", "description"]
            },
            tarotAspect: {
              type: Type.OBJECT,
              properties: {
                card: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.NUMBER },
                    name: { type: Type.STRING }
                  },
                  required: ["id", "name"]
                },
                interpretation: { type: Type.STRING }
              },
              required: ["card", "interpretation"]
            },
            sections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  content: { type: Type.STRING }
                },
                required: ["title", "content"]
              }
            },
            advice: { type: Type.STRING }
          },
          required: ["introduction", "matrixCompatibility", "astrologySynergy", "sections", "advice"]
        }
      }
    });
    const result = extractJson(response.text);
    if (unionCard && !result.tarotAspect) {
       // Fallback if AI missed it
       result.tarotAspect = { card: unionCard, interpretation: "Карта единства указывает на глубокую связь." };
    }
    return result as CompatibilityResult;
  });
  
  compatibilityCache.set(cacheKey, result);
  return result;
};

export const connectToChubukLive = (callbacks: LiveCallbacks, context?: { userInput: UserInput | null, matrix: MatrixNumbers | null, astrology?: AstrologyData | null }) => {
  let contextPrompt = "";
  if (context?.matrix) {
    contextPrompt += `Destination Matrix: Day ${context.matrix.day}, Soul ${context.matrix.center}, Destiny ${context.matrix.destiny}. `;
  }
  if (context?.astrology) {
    contextPrompt += `Astrology: Zodiac ${context.astrology.zodiacSign}, Element ${context.astrology.element}, Planet ${context.astrology.planet}. `;
  }

  // Live API still uses direct connection as it's a WebSocket
  // If this fails, user might need a VPN for the live feature specifically
  return ai.live.connect({
    model: "gemini-2.5-flash-native-audio-preview-09-2025",
    callbacks,
    config: {
      responseModalities: [Modality.AUDIO],
      outputAudioTranscription: {},
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
      },
      systemInstruction: `You are "Chubuk", a mystical Numerologist and Astrologer. Tone: Deep, warm, wise. Use the user's matrix and astrology context to answer. Russian language. ${contextPrompt}`,
    },
  });
};

export const transcribeAudio = async (base64Audio: string): Promise<string> => {
  const prompt = "Transcribe this audio accurately. Return only the transcription text.";
  return retry(async () => {
    const response = await callAiProxy({
      model: 'gemini-3-flash-preview',
      contents: [
        { text: prompt },
        {
          inlineData: {
            mimeType: "audio/wav",
            data: base64Audio
          }
        }
      ]
    });
    return response.text || "";
  });
};

export const analyzeVideo = async (base64Video: string, question: string): Promise<string> => {
  return retry(async () => {
    const response = await callAiProxy({
      model: 'gemini-3.1-pro-preview',
      contents: [
        { text: question },
        {
          inlineData: {
            mimeType: "video/mp4",
            data: base64Video
          }
        }
      ]
    });
    return response.text || "";
  });
};

export const generateFullAudioAnalysisText = async (
  type: 'individual' | 'compatibility',
  data: any
): Promise<string> => {
  let prompt = "";
  if (type === 'individual') {
    prompt = `
      Create a VERY DETAILED, LONG, and DEEP mystical audio script for a full life analysis of ${data.input.name}.
      Context: Matrix ${JSON.stringify(data.matrix)}, Astrology ${JSON.stringify(data.astrology)}.
      The script should be at least 4000 characters long.
      Structure:
      1. Greeting and mystical atmosphere setting.
      2. Deep dive into their character and soul's essence.
      3. Analysis of their talents and hidden potential.
      4. Detailed career and money trajectory.
      5. Karmic lessons and past life echoes.
      6. Spiritual advice and a blessing for the future.
      Language: Russian. Tone: Wise, mystical, slow-paced, profound.
    `;
  } else {
    prompt = `
      Create a VERY DETAILED, LONG, and DEEP mystical audio script for a full compatibility analysis between ${data.user1.name} and ${data.user2.name}.
      Type: ${data.relationshipType}.
      Context: Matrix 1 ${JSON.stringify(data.user1.matrix)}, Matrix 2 ${JSON.stringify(data.user2.matrix)}.
      The script should be at least 4000 characters long.
      Structure:
      1. Mystical introduction to their meeting message.
      2. Analysis of their combined energy and purpose.
      3. Detailed synergy of their characters and astrology.
      4. Challenges they will face and how to overcome them.
      5. Spiritual connection and shared karmic path.
      6. Final blessing and advice for the union.
      Language: Russian. Tone: Wise, mystical, slow-paced, profound.
    `;
  }

  return retry(async () => {
    const response = await callAiProxy({
      model: 'gemini-3.1-pro-preview',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH }
      }
    });
    return response.text || "Энергии слишком глубоки для слов...";
  });
};
