import { migrationRunner } from '@forge/sql';

export const CREATE_SPRINT_TASKS_TABLE = `CREATE TABLE IF NOT EXISTS sprint_tasks (
  id INT PRIMARY KEY AUTO_INCREMENT,
  issue_key VARCHAR(50) NOT NULL,
  title VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL,
  priority VARCHAR(50) NOT NULL,
  assignee VARCHAR(100),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)`;

const migrations = migrationRunner.enqueue(
  'v001_create_sprint_tasks',
  CREATE_SPRINT_TASKS_TABLE,
);

let migrationPromise = null;

/** Idempotent — safe to call before DML; scheduledTrigger still runs hourly as backup. */
export const ensureSchema = () => {
  if (!migrationPromise) {
    migrationPromise = migrations.run().catch((error) => {
      migrationPromise = null;
      throw error;
    });
  }
  return migrationPromise;
};

export const applyMigrations = async () => {
  const successfulMigrations = await ensureSchema();
  console.log('Migrations applied:', successfulMigrations);

  console.log('Migrations checkpoint:');
  const list = await migrationRunner.list();
  list.forEach((entry) => {
    console.log(`${entry.name} migrated at ${entry.migratedAt?.toUTCString?.() ?? 'pending'}`);
  });

  return successfulMigrations;
};

export const runMigration = async () => {
  try {
    await applyMigrations();
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  }
};
