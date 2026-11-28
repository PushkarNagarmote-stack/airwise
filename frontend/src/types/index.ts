export type AQICategory = 'Good' | 'Satisfactory' | 'Moderate' | 'Poor' | 'Very Poor' | 'Severe';

export type PollutantName = 'pm25' | 'pm10' | 'no2';
export type HouseholdMember = 'child' | 'adult' | 'elder';
export type Sensitivity = 'asthma' | 'heart_condition' | 'pregnancy' | 'none';
export type CommuteMode = 'walk' | 'cycle' | 'two_wheeler' | 'car' | 'bus' | 'metro' | 'wfh';
export type CookingFuel = 'lpg' | 'induction' | 'other';
export type LanguageCode = 'en' | 'hi' | 'mr';

export interface Pollutants {
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
}

export interface AirReading {
  station: string;
  distance_km: number;
  source: string;
  measured_at: string;
  is_stale: boolean;
  pollutants: Pollutants;
  aqi: number;
  category: AQICategory;
  dominant: PollutantName;
}

export interface LocationInput {
  city: string;
  locality: string;
  lat: number | null;
  lon: number | null;
}

export interface HomeSetup {
  ac: boolean;
  purifier: boolean;
  cooking: CookingFuel;
}

export interface HouseholdProfile {
  members: HouseholdMember[];
  sensitive: Sensitivity[];
  commute: CommuteMode;
  commute_km: number;
  home: HomeSetup;
  language: LanguageCode;
}

export interface PlanRequest {
  location: LocationInput;
  profile: HouseholdProfile;
}

export interface PlanItem {
  title: string;
  action: string;
  why: string;
  impact: string;
  impact_basis: string;
}

export interface DailyPlan {
  summary: string;
  routine: PlanItem[];
  indoor_air: PlanItem[];
  swaps: PlanItem[];
  caution: string;
}

export interface PlanResponse {
  air: AirReading;
  plan: DailyPlan;
  generated_by: 'gemini' | 'fallback';
}

export interface ChatRequest {
  message: string;
  profile: HouseholdProfile;
  air: AirReading;
}

export interface ChatResponse {
  reply: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

export type ViewState = 'onboarding' | 'loading' | 'dashboard';

export type BannerTone = 'info' | 'warning' | 'error';

export interface BannerState {
  tone: BannerTone;
  message: string;
  code?: string;
}
