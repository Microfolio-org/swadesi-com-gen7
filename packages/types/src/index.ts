// Shared TypeScript types for Swadesi platform

// ─── Language ────────────────────────────────────────────────────────────────

export const SUPPORTED_LANGUAGES = [
  'hi', 'bn', 'te', 'mr', 'ta', 'gu', 'kn', 'ml', 'pa', 'or',
  'as', 'ur', 'mai', 'bho', 'kok', 'doi', 'sat', 'mni', 'ks', 'ne', 'si', 'en'
] as const;

export type LanguageCode = typeof SUPPORTED_LANGUAGES[number];

export const LANGUAGE_NAMES: Record<LanguageCode, string> = {
  hi: 'हिन्दी',
  bn: 'বাংলা',
  te: 'తెలుగు',
  mr: 'मराठी',
  ta: 'தமிழ்',
  gu: 'ગુજરાતી',
  kn: 'ಕನ್ನಡ',
  ml: 'മലയാളം',
  pa: 'ਪੰਜਾਬੀ',
  or: 'ଓଡ଼ିଆ',
  as: 'অসমীয়া',
  ur: 'اردو',
  mai: 'मैथिली',
  bho: 'भोजपुरी',
  kok: 'कोंकणी',
  doi: 'डोगरी',
  sat: 'ᱥᱟᱱᱛᱟᱲᱤ',
  mni: 'মৈতৈলোন্',
  ks: 'كٲشُر',
  ne: 'नेपाली',
  si: 'සිංහල',
  en: 'English',
};

export const RTL_LANGUAGES: LanguageCode[] = ['ur', 'ks'];

// ─── Auth ─────────────────────────────────────────────────────────────────────

export interface AuthUser {
  id: string;
  phone?: string;
  email?: string;
  isAnonymous: boolean;
  createdAt: string;
}

export interface JwtPayload {
  sub: string; // user ID
  role: 'anonymous' | 'user' | 'correspondent' | 'editor' | 'admin';
  iat: number;
  exp: number;
}

// ─── Translation ──────────────────────────────────────────────────────────────

export interface TranslationRequest {
  text: string;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
}

export interface TranslationResult {
  translatedText: string;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  fromCache: boolean;
  humanVerified: boolean;
  qualityScore: number;
}

export interface TranslationCache {
  id: string;
  contentHash: string;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  translatedText: string;
  humanVerified: boolean;
  qualityScore: number;
  createdAt: string;
  updatedAt: string;
}

// ─── Mandi Prices ─────────────────────────────────────────────────────────────

export interface MandiPrice {
  id: string;
  mandiId: string;
  mandiName: string;
  district: string;
  state: string;
  lat: number;
  lng: number;
  commodity: string;
  variety: string;
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
  priceDate: string;
  fetchedAt: string;
}

export interface NearbyMandi {
  mandiId: string;
  mandiName: string;
  district: string;
  state: string;
  lat: number;
  lng: number;
  distanceKm: number;
}

// ─── Stories ─────────────────────────────────────────────────────────────────

export type StoryStatus = 'ongoing' | 'update_due' | 'season_complete' | 'resolved' | 'archived';
export type StoryCategory = 'agriculture' | 'craft' | 'education' | 'livelihood' | 'diaspora' | 'knowledge' | 'other';

export interface Story {
  id: string;
  slug: string;
  centralQuestion: string;
  status: StoryStatus;
  subjectIds: string[];
  locationName: string;
  lat: number;
  lng: number;
  category: StoryCategory;
  languageOrigin: LanguageCode;
  followerCount: number;
  publishedAt: string | null;
  createdAt: string;
}

export interface StoryUpdate {
  id: string;
  storyId: string;
  bodyText: string;
  voiceUrl: string | null;
  photoUrl: string | null;
  authorId: string;
  contentHash: string;
  publishedAt: string;
  createdAt: string;
}

// ─── Yogdan Profiles ──────────────────────────────────────────────────────────

export type KnowledgeTagType = 'skill' | 'knowledge' | 'craft' | 'language' | 'other';
export type TagAddedBy = 'self' | 'community_vouched' | 'swadesi_verified';

export interface YogdanProfile {
  id: string;
  userId: string;
  displayName: string;
  livelihoodTitle: string;
  locationName: string;
  lat: number;
  lng: number;
  languages: LanguageCode[];
  bioText: string | null;
  bioVoiceUrl: string | null;
  yogdanScore: number;
  verified: boolean;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TimelineEntry {
  id: string;
  profileId: string;
  entryDate: string;
  title: string;
  body: string;
  isCurrent: boolean;
  contentHash: string;
  isPrivate: boolean;
  createdAt: string;
}

export interface KnowledgeTag {
  id: string;
  profileId: string;
  tag: string;
  tagType: KnowledgeTagType;
  featured: boolean;
  addedBy: TagAddedBy;
}

// ─── Opportunities ────────────────────────────────────────────────────────────

export type OpportunityType = 'salaried' | 'seasonal' | 'apprenticeship' | 'gig' | 'craft_commission' | 'cooperative' | 'government';
export type WagePeriod = 'hour' | 'day' | 'week' | 'month' | 'task' | 'season';
export type OpportunityStatus = 'open' | 'filled' | 'expired' | 'withdrawn';

export interface Opportunity {
  id: string;
  type: OpportunityType;
  title: string;
  body: string;
  posterId: string;
  locationName: string;
  lat: number;
  lng: number;
  wageMin: number | null;
  wageMax: number | null;
  wagePeriod: WagePeriod | null;
  startDate: string | null;
  endDate: string | null;
  skillsRequired: string[];
  languagesOk: LanguageCode[];
  applications: number;
  status: OpportunityStatus;
  expiresAt: string;
  createdAt: string;
}

export interface OpportunityMatch {
  opportunity: Opportunity;
  matchScore: number;
  isRecommended: boolean;
}

// ─── Weather ─────────────────────────────────────────────────────────────────

export type WeatherCondition = 'clear' | 'cloudy' | 'rain' | 'heavy_rain' | 'thunderstorm' | 'fog' | 'heatwave' | 'cold_wave';

export interface WeatherForecast {
  id: string;
  talukaCode: string;
  talukaName: string;
  district: string;
  state: string;
  lat: number;
  lng: number;
  forecastDate: string;
  tempMinC: number;
  tempMaxC: number;
  rainfallMm: number;
  humidityPct: number;
  windKmh: number;
  condition: WeatherCondition;
  agrometAdvice: string | null;
  fetchedAt: string;
}

export interface WeatherGuidance {
  condition: string;
  crop: string;
  guidanceText: string;
  severity: 'info' | 'warning' | 'alert';
}

// ─── Schemes ─────────────────────────────────────────────────────────────────

export type SchemeCategory = 'agriculture' | 'education' | 'health' | 'livelihood' | 'housing' | 'women' | 'tribal' | 'disability' | 'other';
export type BenefitType = 'cash' | 'subsidy' | 'insurance' | 'training' | 'equipment' | 'loan' | 'other';

export interface Scheme {
  id: string;
  schemeCode: string;
  name: string;
  plainName: string;
  ministry: string;
  state: string | null;
  category: SchemeCategory;
  benefitType: BenefitType;
  benefitAmount: string;
  eligibilityRules: Record<string, unknown>;
  applyUrl: string;
  documentsNeeded: string[];
  deadline: string | null;
  humanVerified: boolean;
  updatedAt: string;
}

// ─── Knowledge Archive ────────────────────────────────────────────────────────

export type KnowledgeCategory = 'craft' | 'agriculture' | 'medicine' | 'ecology' | 'architecture' | 'food' | 'music' | 'other';

export interface KnowledgeEntry {
  id: string;
  title: string;
  body: string;
  category: KnowledgeCategory;
  contributorId: string;
  recordedById: string;
  locationName: string;
  lat: number;
  lng: number;
  voiceUrl: string | null;
  mediaUrls: string[];
  contentHash: string;
  languageOrigin: LanguageCode;
  practitionersRemaining: number | null;
  publishedAt: string;
  createdAt: string;
}

// ─── API Response Wrappers ────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T;
  error: null;
}

export interface ApiError {
  data: null;
  error: {
    code: string;
    message: string;
  };
}

export type ApiResult<T> = ApiResponse<T> | ApiError;

// ─── Pagination ───────────────────────────────────────────────────────────────

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  perPage: number;
  hasMore: boolean;
}
