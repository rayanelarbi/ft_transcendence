import { db } from './db.ts';
import bcrypt from "bcrypt"

const developmentPassword = '12345678';
const SALT_ROUNDS = 12;

const users = [
  {
    email: 'alice@peerly.local',
    username: 'alice',
    firstName: 'Alice',
    lastName: 'Martin',
  },
  {
    email: 'bob@peerly.local',
    username: 'bob',
    firstName: 'Bob',
    lastName: 'Dupont',
  },
  {
    email: 'cedric@peerly.local',
    username: 'cedric',
    firstName: 'Cedric',
    lastName: 'Martin',
  },
  {
    email: 'admin@peerly.local',
    username: 'admin',
    firstName: 'Admin',
    lastName: 'Peerly',
    role: 'ADMIN' as const,
  },
];

async function seed() {
  for (const user of users) {
    const password = await bcrypt.hash(developmentPassword, SALT_ROUNDS);

    const seededUser = await db.orm.public.User.upsert({
      conflictOn: { email: user.email },
      create: {
        ...user,
        password,
        registrationCompleted: true,
      },
      update: {
        username: user.username,
        role: user.role ?? 'USER',
        firstName: user.firstName,
        lastName: user.lastName,
        password,
        registrationCompleted: true,
      },
    });

    console.log(`Seeded user: ${seededUser.email}`);
  }
}

try {
  await seed();
  console.log('Database seeded successfully.');
} catch (error) {
  console.error('Database seed failed:', error);
  process.exitCode = 1;
} finally {
  await db.close();
}
