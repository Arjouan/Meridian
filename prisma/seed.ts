import { PrismaClient } from '@prisma/client';
import { containers, ports, vessels, voyages } from './sample-data';

// Seed script: inserts a few real vessels so the app has data to show.
// Run with:  npm run db:seed
// It uses `upsert` (keyed on the unique IMO) so it's safe to run repeatedly.
const prisma = new PrismaClient();

async function main() {
  for (const v of vessels) {
    await prisma.vessel.upsert({
      where: { imo: v.imo },
      update: { ...v },
      create: { ...v },
    });
  }
  
  console.log(`Seeded ${vessels.length} vessels.`);

  for (const p of ports) {
    await prisma.port.upsert({
      where: { locode: p.locode },
      update: { ...p },
      create: { ...p },
    });
  }
  
  console.log(`Seeded ${ports.length} ports.`);

  for (const { vesselImo, portLocode, ...c } of containers) {
    const vessel = vesselImo ? await prisma.vessel.findUnique({ where: { imo: vesselImo } }) : null;
    const port = portLocode ? await prisma.port.findUnique({ where: { locode: portLocode } }) : null;
    const data = { ...c, vesselId: vessel?.id ?? null, currentPortId: port?.id ?? null };
    await prisma.container.upsert({
      where: { isoNumber: c.isoNumber },
      update: data,
      create: data,
    });
  }

  console.log(`Seeded ${containers.length} containers.`);

  for (const { vesselImo, portCalls, ...v } of voyages) {
    const vessel = await prisma.vessel.findUniqueOrThrow({ where: { imo: vesselImo } });

    const calls = [];
    for (const { portLocode, ...pc } of portCalls) {
      const port = await prisma.port.findUniqueOrThrow({ where: { locode: portLocode } }) ;
      calls.push({ ...pc, portId: port.id });
    }

    await prisma.voyage.upsert({
      where: { reference: v.reference },
      create: { ...v, vesselId: vessel.id, portCalls: { create: calls } },
      update: { ...v, vesselId: vessel.id, portCalls: { deleteMany: {} ,create: calls } },
    });
  }

  console.log(`Seeded ${voyages.length} voyages.`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
