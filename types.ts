
export interface UserInput {
  name: string;
  birthDate: string; // YYYY-MM-DD
  gender: 'male' | 'female';
}

export interface MatrixNumbers {
  day: number;    // A (Left) - Personal Qualities
  month: number;  // B (Top) - Spiritual Connection / Talent
  year: number;   // C (Right) - Material Karma / Health
  bottom: number; // D (Bottom) - Past Life Karma
  center: number; // E (Center) - Comfort Zone / Soul
  sky: number;    // Diagonal sum
  earth: number;  // Diagonal sum
  destiny: number;// Final sum
}

export interface AnalysisSection {
  title: string;
  content: string;
}

export interface AnalysisResult {
  introduction: string;
  sections: AnalysisSection[];
  forecast: string; // Yearly forecast
}

export interface EnergyDetails {
  general: string;
  positive: string;
  negative: string;
  advice: string;
}

export interface TarotCard {
  id: number;
  name: string;
  image?: string;
  meaning: string;
}

export interface TarotCardAnalysis {
  cardName: string;
  analysis: string;
}

export interface TarotReading {
  question: string;
  cards: TarotCard[];
  cardAnalyses: TarotCardAnalysis[];
  interactionAnalysis: string;
  interpretation: string;
  advice: string;
  timeFrame?: string;
}

export interface AstrologyData {
  zodiacSign: string;
  element: string;
  planet: string;
  house: number;
  traits: string[];
}

export interface AstrologyResult {
  introduction: string;
  sections: AnalysisSection[];
  natalChart: string;
  aspects: {
    title: string;
    description: string;
  }[];
  spiritualPath: string;
  professionalPath: string;
  karmicLessons: string; // New: Deeper karmic insights
  planetaryInfluences: string; // New: Detailed planetary breakdown
  advice: string;
}

export interface SavedCalculation {
  id: string;
  timestamp: number;
  input: UserInput;
  matrix: MatrixNumbers;
  astrology: AstrologyData;
  analysis?: AnalysisResult;
  astrologyResult?: AstrologyResult;
  compatibilityResult?: CompatibilityResult;
  tarotReading?: TarotReading;
}

export type RelationshipType = 'love' | 'business' | 'family' | 'friendship';

export interface CompatibilityResult {
  introduction: string;
  relationshipType: RelationshipType;
  matrixCompatibility: {
    commonEnergy: number;
    description: string;
  };
  astrologySynergy: {
    score: number;
    description: string;
  };
  tarotAspect?: {
    card: TarotCard;
    interpretation: string;
  };
  sections: {
    title: string;
    content: string;
  }[];
  advice: string;
}

export interface HoraryResult {
  question: string;
  interpretation: string;
  advice: string;
  timeFrame?: string;
}
