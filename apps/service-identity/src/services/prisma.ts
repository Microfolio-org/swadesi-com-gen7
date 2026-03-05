import { PrismaClient } from '@prisma/identity-client';

let prisma: PrismaClient;

export async function initPrisma(): Promise<void> {
  prisma = new PrismaClient({
    datasources: { db: { url: process.env['DATABASE_URL_IDENTITY'] } },
  });
  await prisma.$connect();
}

export function getPrisma(): PrismaClient {
  if (!prisma) throw new Error('Prisma not initialized');
  return prisma;
}
