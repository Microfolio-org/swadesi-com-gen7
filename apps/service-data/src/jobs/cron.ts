import cron from 'node-cron';
import { fetchAndStoreMandiPrices } from '../services/agmarknet.js';

/**
 * Cron Jobs for service-data.
 * All times are IST (UTC+5:30).
 * IST = UTC + 5h30m, so IST 06:00 = UTC 00:30 (cron: 30 0)
 */
export function startCronJobs(): void {
  // AGMARKNET price updates — 4x daily
  // IST 04:45 cache warm (UTC 23:15 previous day)
  cron.schedule('15 23 * * *', async () => {
    console.log('[CRON] AGMARKNET cache warm starting at IST 04:45');
    try {
      await fetchAndStoreMandiPrices();
    } catch (err) {
      console.error('[CRON] AGMARKNET cache warm failed:', err);
    }
  });

  // IST 06:00 (UTC 00:30)
  cron.schedule('30 0 * * *', async () => {
    console.log('[CRON] AGMARKNET fetch at IST 06:00');
    try {
      await fetchAndStoreMandiPrices();
    } catch (err) {
      console.error('[CRON] AGMARKNET 06:00 fetch failed:', err);
    }
  });

  // IST 10:00 (UTC 04:30)
  cron.schedule('30 4 * * *', async () => {
    console.log('[CRON] AGMARKNET fetch at IST 10:00');
    try {
      await fetchAndStoreMandiPrices();
    } catch (err) {
      console.error('[CRON] AGMARKNET 10:00 fetch failed:', err);
    }
  });

  // IST 14:00 (UTC 08:30)
  cron.schedule('30 8 * * *', async () => {
    console.log('[CRON] AGMARKNET fetch at IST 14:00');
    try {
      await fetchAndStoreMandiPrices();
    } catch (err) {
      console.error('[CRON] AGMARKNET 14:00 fetch failed:', err);
    }
  });

  // IST 18:00 (UTC 12:30)
  cron.schedule('30 12 * * *', async () => {
    console.log('[CRON] AGMARKNET fetch at IST 18:00');
    try {
      await fetchAndStoreMandiPrices();
    } catch (err) {
      console.error('[CRON] AGMARKNET 18:00 fetch failed:', err);
    }
  });

  console.log('[CRON] All cron jobs registered for service-data');
}
