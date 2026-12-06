import request from 'supertest';
import app from '../../src/app';
import { prisma } from '../../src/lib/prisma';

const WORD_PREFIX = `dashboardtest${Date.now()}`;
const createdWordIds: string[] = [];

const createReviewOn = async (date: Date): Promise<void> => {
  const word = await prisma.vocabularyWord.create({
    data: { word: `${WORD_PREFIX}-${createdWordIds.length}` },
  });
  createdWordIds.push(word.id);

  await prisma.reviewHistory.create({
    data: {
      wordId: word.id,
      exerciseType: 'MULTIPLE_CHOICE',
      result: 'CORRECT',
      createdAt: date,
    },
  });
};

const localDaysAgo = (days: number): Date => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(12, 0, 0, 0);
  return date;
};

describe('GET /api/dashboard', () => {
  afterAll(async () => {
    if (createdWordIds.length > 0) {
      await prisma.vocabularyWord.deleteMany({
        where: { id: { in: createdWordIds } },
      });
    }
  });

  it('returns a non-negative integer currentStreak', async () => {
    const res = await request(app).get('/api/dashboard');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Number.isInteger(res.body.data.stats.currentStreak)).toBe(true);
    expect(res.body.data.stats.currentStreak).toBeGreaterThanOrEqual(0);
  });

  it('counts a review created today toward the current streak', async () => {
    await createReviewOn(localDaysAgo(0));

    const res = await request(app).get('/api/dashboard');

    expect(res.status).toBe(200);
    expect(res.body.data.stats.currentStreak).toBeGreaterThanOrEqual(1);
  });

  it('counts consecutive days that include today and yesterday', async () => {
    await createReviewOn(localDaysAgo(0));
    await createReviewOn(localDaysAgo(1));

    const res = await request(app).get('/api/dashboard');

    expect(res.status).toBe(200);
    expect(res.body.data.stats.currentStreak).toBeGreaterThanOrEqual(2);
  });
});
