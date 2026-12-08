import { tool } from 'ai';
import { z } from 'zod';

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const TIMEOUT_MS = 15_000;

function describeWeatherCode(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code === 1) return 'Mainly clear';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'Rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Snow';
  if (code >= 95 && code <= 99) return 'Thunderstorm';
  return 'Unknown';
}

export const weatherTool = tool({
  description:
    'Get real-time current weather and 3-day forecast for any city using Open-Meteo.',
  inputSchema: z.object({
    city: z.string().min(1).describe('City name, e.g. Chennai, London, Mumbai'),
    country: z
      .string()
      .optional()
      .describe('Optional country name or code to disambiguate'),
  }),
  execute: async ({ city, country }) => {
    const geoRes = await fetch(
      `${GEOCODING_URL}?name=${encodeURIComponent(city.trim())}&count=5&language=en&format=json`,
      { signal: AbortSignal.timeout(TIMEOUT_MS) }
    );

    if (!geoRes.ok) {
      return {
        error: `Geocoding service failed with HTTP ${geoRes.status}.`,
      };
    }

    const geoData = (await geoRes.json()) as {
      results?: Array<{
        name: string;
        country?: string;
        admin1?: string;
        latitude: number;
        longitude: number;
        timezone?: string;
      }>;
    };

    const candidates = geoData.results ?? [];
    if (candidates.length === 0) {
      return {
        error: `Could not find any location matching "${city}".`,
      };
    }

    const match = country
      ? candidates.find((c) =>
          (c.country ?? '').toLowerCase().includes(country.toLowerCase())
        ) ?? candidates[0]
      : candidates[0];

    const forecastUrl =
      `${FORECAST_URL}?latitude=${match.latitude}&longitude=${match.longitude}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&timezone=auto&forecast_days=3`;

    const weatherRes = await fetch(forecastUrl, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!weatherRes.ok) {
      return {
        error: `Weather forecast service failed with HTTP ${weatherRes.status}.`,
      };
    }

    const weatherData = (await weatherRes.json()) as {
      timezone?: string;
      current?: {
        time: string;
        temperature_2m: number;
        apparent_temperature: number;
        relative_humidity_2m: number;
        precipitation: number;
        weather_code: number;
        wind_speed_10m: number;
      };
      daily?: {
        time: string[];
        weather_code: number[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_probability_max: number[];
      };
    };

    const current = weatherData.current;
    if (!current) {
      return { error: 'Weather data was unavailable for this location.' };
    }

    const forecast = (weatherData.daily?.time ?? []).map((date, idx) => ({
      date,
      condition: describeWeatherCode(
        weatherData.daily?.weather_code?.[idx] ?? -1
      ),
      tempMaxC: weatherData.daily?.temperature_2m_max?.[idx],
      tempMinC: weatherData.daily?.temperature_2m_min?.[idx],
      precipitationProbability:
        weatherData.daily?.precipitation_probability_max?.[idx],
    }));

    return {
      location: {
        city: match.name,
        region: match.admin1,
        country: match.country,
        latitude: match.latitude,
        longitude: match.longitude,
        timezone: weatherData.timezone ?? match.timezone,
      },
      current: {
        time: current.time,
        temperatureC: current.temperature_2m,
        feelsLikeC: current.apparent_temperature,
        condition: describeWeatherCode(current.weather_code),
        humidityPercent: current.relative_humidity_2m,
        windSpeedKmh: current.wind_speed_10m,
        precipitationMm: current.precipitation,
      },
      forecast,
    };
  },
});
