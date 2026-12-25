// Creates an administrator, or gives one a new temporary password when nobody can sign in.
// Run with:  npm run admin
// With --if-none it does nothing when there already is one: the launch scripts use it.
import { PrismaClient } from '@prisma/client';
import { createInterface } from 'readline/promises';
import { hashPassword, temporaryPassword } from '../apps/api/src/auth/password';

const prisma = new PrismaClient();

async function main() {
  const hasAdmin = (await prisma.user.count({ where: { role: 'ADMIN', isActive: true } })) > 0;
  if (process.argv.includes('--if-none')) {
    if (hasAdmin) return;
    if (!process.stdin.isTTY) {
      console.log('No administrator yet. Create one with:  npm run admin');
      return;
    }
    console.log('\nWelcome to Meridian. Create the first administrator account:');
  }

  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  let email = '';
  while (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    email = (await terminal.question('Email: ')).trim().toLowerCase();
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  let name = existing?.name ?? '';
  while (!name) name = (await terminal.question('Full name: ')).trim();

  const password = temporaryPassword();
  const access = {
    role: 'ADMIN' as const,
    isActive: true,
    mustChangePassword: true,
    passwordHash: await hashPassword(password),
  };
  await prisma.user.upsert({
    where: { email },
    create: { email, name, ...access },
    update: { ...access, sessions: { deleteMany: {} } },
  });
  console.log(`\nTemporary password for ${email}:  ${password}`);
  console.log('It is shown once. You choose your own password when you sign in.');
  await terminal.question('Press Enter when you have copied it. ');
  terminal.close();
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
