import { Router } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

// GET /api/billing/summary — total cost per service for a date range
router.get('/summary', async (req, res) => {
  try {
    const { from, to, accountId } = req.query;
    const fromDate = from ? new Date(from as string) : new Date(Date.now() - 30 * 86400000);
    const toDate = to ? new Date(to as string) : new Date();

    const where: any = { eventDate: { gte: fromDate, lte: toDate } };
    if (accountId) where.accountId = accountId as string;

    const rows = await prisma.billingEvent.groupBy({
      by: ['service'],
      where,
      _sum: { costUsd: true },
      orderBy: { _sum: { costUsd: 'desc' } },
    });

    const totalCost = rows.reduce((sum, r) => sum + Number(r._sum.costUsd ?? 0), 0);

    res.json({
      from: fromDate,
      to: toDate,
      totalCost: Math.round(totalCost * 100) / 100,
      byService: rows.map(r => ({
        service: r.service,
        cost: Math.round(Number(r._sum.costUsd ?? 0) * 100) / 100,
        pct: totalCost > 0 ? Math.round((Number(r._sum.costUsd ?? 0) / totalCost) * 1000) / 10 : 0,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch billing summary' });
  }
});

// GET /api/billing/trends — daily cost over time
router.get('/trends', async (req, res) => {
  try {
    const { from, to, accountId } = req.query;
    const fromDate = from ? new Date(from as string) : new Date(Date.now() - 30 * 86400000);
    const toDate = to ? new Date(to as string) : new Date();

    const where: any = { eventDate: { gte: fromDate, lte: toDate } };
    if (accountId) where.accountId = accountId as string;

    const rows = await prisma.billingEvent.groupBy({
      by: ['eventDate'],
      where,
      _sum: { costUsd: true },
      orderBy: { eventDate: 'asc' },
    });

    res.json({
      data: rows.map(r => ({
        date: r.eventDate,
        cost: Math.round(Number(r._sum.costUsd ?? 0) * 100) / 100,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch trends' });
  }
});

// GET /api/billing/events — paginated billing event list
router.get('/events', async (req, res) => {
  try {
    const { from, to, accountId, service, page = '0', size = '20' } = req.query;
    const fromDate = from ? new Date(from as string) : new Date(Date.now() - 30 * 86400000);
    const toDate = to ? new Date(to as string) : new Date();
    const skip = parseInt(page as string) * parseInt(size as string);

    const where: any = { eventDate: { gte: fromDate, lte: toDate } };
    if (accountId) where.accountId = accountId as string;
    if (service) where.service = service as string;

    const [events, total] = await Promise.all([
      prisma.billingEvent.findMany({
        where,
        skip,
        take: parseInt(size as string),
        orderBy: { eventDate: 'desc' },
      }),
      prisma.billingEvent.count({ where }),
    ]);

    res.json({
      content: events,
      total,
      page: parseInt(page as string),
      size: parseInt(size as string),
      totalPages: Math.ceil(total / parseInt(size as string)),
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch billing events' });
  }
});

// GET /api/billing/accounts — all accounts with total spend
router.get('/accounts', async (req, res) => {
  try {
    const { from, to } = req.query;
    const fromDate = from ? new Date(from as string) : new Date(Date.now() - 30 * 86400000);
    const toDate = to ? new Date(to as string) : new Date();

    const rows = await prisma.billingEvent.groupBy({
      by: ['accountId'],
      where: { eventDate: { gte: fromDate, lte: toDate } },
      _sum: { costUsd: true },
      orderBy: { _sum: { costUsd: 'desc' } },
    });

    const accounts = await prisma.account.findMany();
    const accountMap = Object.fromEntries(accounts.map(a => [a.id, a]));

    res.json(rows.map(r => ({
      accountId: r.accountId,
      accountName: accountMap[r.accountId]?.name ?? r.accountId,
      environment: accountMap[r.accountId]?.environment ?? 'unknown',
      totalCost: Math.round(Number(r._sum.costUsd ?? 0) * 100) / 100,
    })));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch accounts' });
  }
});

export { router as billingRouter };
