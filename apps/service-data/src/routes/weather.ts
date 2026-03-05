import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getPrisma } from '../services/prisma.js';
import { getCachedWeather, setCachedWeather, weatherCacheKey } from '../cache/redis.js';
import { generateAgriculturalGuidance } from '../services/weather-guidance.js';

const WeatherQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  days: z.coerce.number().min(1).max(7).default(7),
});

const TalukaWeatherSchema = z.object({
  taluka_code: z.string().max(20),
  days: z.coerce.number().min(1).max(7).default(7),
});

export const weatherRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * GET /weather/forecast
   * Returns 7-day crop-specific weather forecast with agricultural guidance.
   */
  fastify.get('/forecast', async (request, reply) => {
    const query = WeatherQuerySchema.safeParse(request.query);
    if (!query.success) {
      return reply.status(400).send({ error: query.error.flatten() });
    }

    const { lat, lng, days } = query.data;
    const today = new Date().toISOString().split('T')[0];
    const cacheKey = weatherCacheKey(`geo_${lat}_${lng}`, today ?? '');

    const cached = await getCachedWeather(cacheKey);
    if (cached) return reply.send({ data: cached, fromCache: true });

    const prisma = getPrisma();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + days);

    // Find nearest taluka using approximate distance
    const forecasts = await prisma.weatherForecast.findMany({
      where: {
        forecastDate: { gte: new Date(), lte: endDate },
      },
      orderBy: { forecastDate: 'asc' },
      take: days * 10, // Get multiple talukas, filter by proximity
    });

    // Filter nearest
    const nearest = forecasts
      .map((f) => ({
        ...f,
        distKm: haversineKm(lat, lng, Number(f.lat), Number(f.lng)),
      }))
      .filter((f) => f.distKm < 50)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, days);

    // Add agricultural guidance to each forecast
    const withGuidance = nearest.map((f) => ({
      ...f,
      guidance: generateAgriculturalGuidance(f),
    }));

    await setCachedWeather(cacheKey, withGuidance);
    return reply.send({ data: withGuidance, fromCache: false });
  });

  /**
   * GET /weather/taluka
   * Returns forecast for a specific taluka by code.
   */
  fastify.get('/taluka', async (request, reply) => {
    const query = TalukaWeatherSchema.safeParse(request.query);
    if (!query.success) {
      return reply.status(400).send({ error: query.error.flatten() });
    }

    const { taluka_code, days } = query.data;
    const today = new Date().toISOString().split('T')[0];
    const cacheKey = weatherCacheKey(taluka_code, today ?? '');

    const cached = await getCachedWeather(cacheKey);
    if (cached) return reply.send({ data: cached, fromCache: true });

    const prisma = getPrisma();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + days);

    const forecasts = await prisma.weatherForecast.findMany({
      where: {
        talukaCode: taluka_code,
        forecastDate: { gte: new Date(), lte: endDate },
      },
      orderBy: { forecastDate: 'asc' },
    });

    const withGuidance = forecasts.map((f) => ({
      ...f,
      guidance: generateAgriculturalGuidance(f),
    }));

    await setCachedWeather(cacheKey, withGuidance);
    return reply.send({ data: withGuidance, fromCache: false, lastUpdated: new Date().toISOString() });
  });
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
