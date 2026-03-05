/**
 * Agricultural Guidance Engine — Rule-Based
 *
 * Generates crop-specific actionable guidance from weather forecast data.
 * This is intentionally rule-based (not AI) for reliability and auditability.
 * All rules must be reviewed and approved by an agronomist before deployment.
 *
 * IMPORTANT: Incorrect agricultural advice has direct economic consequences for farmers.
 * Every rule change must go through agronomist review.
 */

export interface WeatherData {
  rainfallMm: unknown;
  tempMaxC: unknown;
  tempMinC: unknown;
  condition: string;
  forecastDate: Date;
  district?: string;
  state?: string;
}

export interface GuidanceOutput {
  crop: string;
  message: string;
  severity: 'info' | 'warning' | 'alert';
  ruleId: string;
}

type GuidanceRule = {
  id: string;
  condition: (w: WeatherData) => boolean;
  crop: string;
  message: string;
  severity: 'info' | 'warning' | 'alert';
};

// ─── Agronomist-Approved Rules ────────────────────────────────────────────────
// Last reviewed: [PENDING AGRONOMIST REVIEW — do not deploy to production without sign-off]

const GUIDANCE_RULES: GuidanceRule[] = [
  {
    id: 'R001',
    condition: (w) => Number(w.rainfallMm) > 30 && isWithinDays(w.forecastDate, 2),
    crop: 'Wheat (rabi)',
    message: 'Heavy rain expected in 48 hours. Harvest any standing wheat by this evening.',
    severity: 'alert',
  },
  {
    id: 'R002',
    condition: (w) => Number(w.tempMaxC) > 42,
    crop: 'All crops',
    message: 'Heatwave conditions. Water crops only in early morning (before 7am). Do not spray pesticides in heat.',
    severity: 'alert',
  },
  {
    id: 'R003',
    condition: (w) => w.condition === 'fog',
    crop: 'Mustard',
    message: 'Fog increases white rust risk for mustard. Inspect crop daily. Contact your KVK if symptoms appear.',
    severity: 'warning',
  },
  {
    id: 'R004',
    condition: (w) => Number(w.rainfallMm) === 0 && Number(w.tempMaxC) > 35,
    crop: 'Kharif crops',
    message: 'Dry and hot conditions. Check soil moisture. Consider irrigation if available.',
    severity: 'warning',
  },
  {
    id: 'R005',
    condition: (w) => Number(w.tempMinC) < 5,
    crop: 'Vegetables',
    message: 'Frost risk overnight. Cover sensitive vegetable crops with cloth or mulch.',
    severity: 'alert',
  },
  {
    id: 'R006',
    condition: (w) => Number(w.rainfallMm) > 50,
    crop: 'All crops',
    message: 'Very heavy rain expected. Ensure field drainage channels are clear to prevent waterlogging.',
    severity: 'alert',
  },
  {
    id: 'R007',
    condition: (w) => w.condition === 'thunderstorm',
    crop: 'All crops',
    message: 'Thunderstorm expected. Do not operate farm equipment outdoors. Secure loose materials.',
    severity: 'alert',
  },
  {
    id: 'R008',
    condition: (w) => Number(w.rainfallMm) > 5 && Number(w.rainfallMm) <= 30,
    crop: 'Sugarcane',
    message: 'Light to moderate rain beneficial for sugarcane. Good time for fertilizer application after rain.',
    severity: 'info',
  },
  {
    id: 'R009',
    condition: (w) => w.condition === 'clear' && Number(w.tempMaxC) > 25 && Number(w.tempMaxC) < 35,
    crop: 'Rice',
    message: 'Good conditions for rice transplanting today.',
    severity: 'info',
  },
  {
    id: 'R010',
    condition: (w) => Number(w.humidityPct as number) > 85 && Number(w.tempMaxC) > 28,
    crop: 'Onion',
    message: 'High humidity + warmth increases purple blotch disease risk in onion. Monitor closely.',
    severity: 'warning',
  },
];

interface WeatherDataWithHumidity extends WeatherData {
  humidityPct?: number;
}

export function generateAgriculturalGuidance(weather: WeatherDataWithHumidity): GuidanceOutput[] {
  return GUIDANCE_RULES
    .filter((rule) => rule.condition(weather))
    .map((rule) => ({
      crop: rule.crop,
      message: rule.message,
      severity: rule.severity,
      ruleId: rule.id,
    }));
}

function isWithinDays(date: Date, days: number): boolean {
  const now = new Date();
  const diff = (date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  return diff >= 0 && diff <= days;
}
