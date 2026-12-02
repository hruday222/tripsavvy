import { loadConfig } from './config.js';
import { createDb } from './db.js';
import { runMigrations } from './migrate.js';

const config = loadConfig();
const db = createDb(config.databaseUrl);
try {
  const applied = await runMigrations(db);
  console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database already up to date');
} finally {
  await db.destroy();
}
