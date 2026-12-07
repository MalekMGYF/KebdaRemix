import { GameEvent, GameState, WeatherType } from './types';

export const WEATHER_SEQUENCE: readonly WeatherType[] = ['sunny', 'dusty', 'rainy'] as const;

export const WEATHER_CYCLE_SECONDS = 28;

export interface WeatherAtmosphereSpec {
  skyHex: number;
  sunHex: number;
  sunIntensityScale: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensityScale: number;
  ambientIntensityScale: number;
  fillIntensityScale: number;
  envIntensityScale: number;
  fogDensity: number;
  windSwayMultiplier: number;
}

export interface WeatherConfig {
  id: WeatherType;
  arabicName: string;
  shortEffect: string;
  toastMessage: string;
  patienceDrainMultiplier: number;
  cookSpeedMultiplier: number;
  atmosphere: WeatherAtmosphereSpec;
}

export const WEATHER_CONFIG: Record<WeatherType, WeatherConfig> = {
  sunny: {
    id: 'sunny',
    arabicName: 'مشمس',
    shortEffect: 'جو رايق',
    toastMessage: 'الجو راق وبقى مشمس! ☀️',
    patienceDrainMultiplier: 1.0,
    cookSpeedMultiplier: 1.0,
    atmosphere: {
      skyHex: 0x87ceeb,
      sunHex: 0xfff4d6,
      sunIntensityScale: 1.0,
      hemiSkyHex: 0xdbeeff,
      hemiGroundHex: 0xd8b88a,
      hemiIntensityScale: 1.0,
      ambientIntensityScale: 1.0,
      fillIntensityScale: 1.0,
      envIntensityScale: 1.0,
      fogDensity: 0.016,
      windSwayMultiplier: 1.0,
    },
  },
  dusty: {
    id: 'dusty',
    arabicName: 'خماسين',
    shortEffect: 'طبخ +20% · صبر -25%',
    toastMessage: 'هبت رياح الخماسين! 🌪️ طبخ أسرع لكن الزباين مستعجلين',
    patienceDrainMultiplier: 1.25,
    cookSpeedMultiplier: 1.2,
    atmosphere: {
      skyHex: 0xd9a466,
      sunHex: 0xffcf82,
      sunIntensityScale: 0.86,
      hemiSkyHex: 0xf4cfa0,
      hemiGroundHex: 0xb98249,
      hemiIntensityScale: 0.9,
      ambientIntensityScale: 0.94,
      fillIntensityScale: 0.85,
      envIntensityScale: 0.78,
      fogDensity: 0.056,
      windSwayMultiplier: 2.85,
    },
  },
  rainy: {
    id: 'rainy',
    arabicName: 'ممطر',
    shortEffect: 'طبخ -20% · صبر +15%',
    toastMessage: 'الجو بيمطر! 🌧️ الزباين أهدى لكن الطبخ أبطأ',
    patienceDrainMultiplier: 0.85,
    cookSpeedMultiplier: 0.8,
    atmosphere: {
      skyHex: 0x627890,
      sunHex: 0xb7cfe8,
      sunIntensityScale: 0.56,
      hemiSkyHex: 0x9ab3cd,
      hemiGroundHex: 0x6d747d,
      hemiIntensityScale: 0.82,
      ambientIntensityScale: 0.84,
      fillIntensityScale: 0.72,
      envIntensityScale: 0.68,
      fogDensity: 0.036,
      windSwayMultiplier: 1.65,
    },
  },
};

export function isValidWeather(value: string | null | undefined): value is WeatherType {
  return value === 'sunny' || value === 'dusty' || value === 'rainy';
}

export function getNextWeather(current: WeatherType): WeatherType {
  const idx = WEATHER_SEQUENCE.indexOf(current);
  return WEATHER_SEQUENCE[(idx + 1) % WEATHER_SEQUENCE.length];
}

export function getWeatherModifiers(weather: WeatherType): WeatherConfig {
  return WEATHER_CONFIG[weather] ?? WEATHER_CONFIG.sunny;
}

export function setGameWeather(state: GameState, weather: WeatherType): GameEvent[] {
  state.weather = weather;
  state.weatherTimer = WEATHER_CYCLE_SECONDS;
  const cfg = getWeatherModifiers(weather);
  return [
    {
      type: 'weather_change',
      weather,
      message: cfg.toastMessage,
    },
  ];
}

export function stepWeatherCycle(state: GameState, dt: number): GameEvent[] {
  if (dt <= 0) return [];
  state.weatherTimer -= dt;
  if (state.weatherTimer > 0) return [];
  const next = getNextWeather(state.weather);
  state.weather = next;
  state.weatherTimer = WEATHER_CYCLE_SECONDS;
  const cfg = getWeatherModifiers(next);
  return [
    {
      type: 'weather_change',
      weather: next,
      message: cfg.toastMessage,
    },
  ];
}
