import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const SERVICES = ['S3', 'EC2', 'Lambda', 'DynamoDB', 'RDS', 'CloudFront', 'SQS', 'API Gateway'];
const REGIONS = ['us-east-1', 'us-west-2', 'eu-west-1', 'ap-southeast-1'];

const ACCOUNTS = [
  { id: '111122223333', name: 'Production Core', environment: 'prod' },
  { id: '444455556666', name: 'Production Data', environment: 'prod' },
  { id: '777788889999', name: 'Staging', environment: 'staging' },
  { id: '000011112222', name: 'Dev Team A', environment: 'dev' },
  { id: '333344445555', name: 'Dev Team B', environment: 'dev' },
];

const BASE_COSTS: Record<string, number> = {
  S3: 120, EC2: 850, Lambda: 45, DynamoDB: 200,
  RDS: 400, CloudFront: 80, SQS: 15, 'API Gateway': 60,
};

function randomVariance(base: number, pct = 0.2): number {
  return base * (1 + (Math.random() - 0.5) * 2 * pct);
}

async function main() {
  console.log('Seeding database...');

  // Create demo user
  await prisma.user.upsert({
    where: { email: 'demo@nihanthi.dev' },
    update: {},
    create: {
      email: 'demo@nihanthi.dev',
      username: 'nihanthi',
      password: await bcrypt.hash('Demo@12345', 10),
      role: 'ADMIN',
    },
  });

  // Create accounts
  for (const account of ACCOUNTS) {
    await prisma.account.upsert({
      where: { id: account.id },
      update: {},
      create: account,
    });
  }

  // Generate 6 months of daily billing events
  const events = [];
  const today = new Date();
  const sixMonthsAgo = new Date(today);
  sixMonthsAgo.setMonth(today.getMonth() - 6);

  for (let d = new Date(sixMonthsAgo); d <= today; d.setDate(d.getDate() + 1)) {
    for (const account of ACCOUNTS) {
      const accountMultiplier = account.environment === 'prod' ? 1 :
        account.environment === 'staging' ? 0.3 : 0.1;

      for (const service of SERVICES) {
        // Skip some services for dev accounts to look realistic
        if (account.environment === 'dev' && Math.random() < 0.4) continue;

        const baseCost = BASE_COSTS[service] / 30; // daily
        const cost = randomVariance(baseCost * accountMultiplier);

        events.push({
          accountId: account.id,
          service,
          operation: `${service}:${['GetObject', 'PutObject', 'Invoke', 'Query', 'Scan'][Math.floor(Math.random() * 5)]}`,
          costUsd: Math.round(cost * 1000) / 1000,
          usageQty: Math.round(randomVariance(1000) * 100) / 100,
          usageUnit: service === 'S3' ? 'GB-Month' : service === 'Lambda' ? 'GB-seconds' : 'Hrs',
          eventDate: new Date(d),
          region: REGIONS[Math.floor(Math.random() * REGIONS.length)],
        });
      }
    }
  }

  // Batch insert in chunks of 500
  const chunkSize = 500;
  for (let i = 0; i < events.length; i += chunkSize) {
    await prisma.billingEvent.createMany({
      data: events.slice(i, i + chunkSize),
      skipDuplicates: true,
    });
    console.log(`Inserted ${Math.min(i + chunkSize, events.length)} / ${events.length} events`);
  }

  console.log(`Done. Seeded ${events.length} billing events.`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
