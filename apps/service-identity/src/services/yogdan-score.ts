/**
 * Yogdan Score Worker
 * Computes the Yogdan score for each profile every 24 hours.
 * Score is a measure of contribution to India's knowledge commons.
 */

import cron from 'node-cron';
import { getPrisma } from './prisma.js';

const SCORE_CAPS = {
  timeline_entries: 150,   // Max +150 from timeline entries
  knowledge_tags_self: 100, // Max +100 from self-added tags
  connections: 500,        // Max +500/year from connections
};

export async function computeYogdanScore(profileId: string): Promise<number> {
  const prisma = getPrisma();

  const [profile, timelineCount, tagCounts, scoreLog] = await Promise.all([
    prisma.yogdanProfile.findUnique({
      where: { id: profileId },
      select: { verified: true, createdAt: true },
    }),
    prisma.timelineEntry.count({ where: { profileId } }),
    prisma.knowledgeTag.groupBy({
      by: ['addedBy'],
      where: { profileId },
      _count: { id: true },
    }),
    prisma.yogdanScoreLog.findMany({
      where: { profileId },
      select: { action: true, points: true },
    }),
  ]);

  if (!profile) return 0;

  let score = 10; // Profile created

  // Timeline entries
  score += Math.min(timelineCount * 15, SCORE_CAPS.timeline_entries);

  // Knowledge tags
  for (const group of tagCounts) {
    if (group.addedBy === 'self') {
      score += Math.min(group._count.id * 5, SCORE_CAPS.knowledge_tags_self);
    } else if (group.addedBy === 'community_vouched') {
      score += group._count.id * 20;
    }
  }

  // Special milestones from score log
  const storySubjectPoints = scoreLog
    .filter((l) => l.action === 'story_subject')
    .reduce((sum, l) => sum + l.points, 0);
  const knowledgeArchivedPoints = scoreLog
    .filter((l) => l.action === 'knowledge_archived')
    .reduce((sum, l) => sum + l.points, 0);

  score += storySubjectPoints;
  score += knowledgeArchivedPoints;

  // Aadhaar verification
  if (profile.verified) score += 200;

  // Connections (capped at 500/year from log)
  const thisYear = new Date().getFullYear();
  const connectionPoints = scoreLog
    .filter((l) => l.action === 'connection_made' && new Date(l.createdAt as unknown as string).getFullYear() === thisYear)
    .reduce((sum, l) => sum + l.points, 0);
  score += Math.min(connectionPoints, SCORE_CAPS.connections);

  return score;
}

export function startScoreWorker(): void {
  // Run daily at 02:00 IST (UTC 20:30 previous day)
  cron.schedule('30 20 * * *', async () => {
    console.log('[CRON] Yogdan score computation starting');
    const prisma = getPrisma();

    const profiles = await prisma.yogdanProfile.findMany({
      select: { id: true },
    });

    let updated = 0;
    for (const profile of profiles) {
      try {
        const score = await computeYogdanScore(profile.id);
        await prisma.yogdanProfile.update({
          where: { id: profile.id },
          data: { yogdanScore: score },
        });
        updated++;
      } catch (err) {
        console.error(`Score computation failed for profile ${profile.id}:`, err);
      }
    }

    console.log(`[CRON] Yogdan scores updated for ${updated}/${profiles.length} profiles`);
  });

  console.log('[CRON] Yogdan score worker registered');
}
