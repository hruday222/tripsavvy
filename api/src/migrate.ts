import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Knex } from 'knex';

/**
 * Migrations run from `src/*.ts` in dev (tsx) and `dist/*.js` in production. Knex stores file names including the
 * extension, so switching between the two against one database would look like a "corrupt" history. This source
 * strips the extension so `001_create_places.ts` and `001_create_places.js` are the same migration.
 */
class MigrationSource implements Knex.MigrationSource<string> {
  constructor(
    private readonly dir: string,
    private readonly ext: string,
  ) {}

  async getMigrations(): Promise<string[]> {
    return (await readdir(this.dir)).filter((f) => f.endsWith(this.ext) && !f.endsWith('.d.ts')).sort();
  }

  getMigrationName(file: string): string {
    return file.slice(0, -this.ext.length);
  }

  getMigration(file: string): Promise<Knex.Migration> {
    return import(pathToFileURL(path.join(this.dir, file)).href);
  }
}

export async function runMigrations(db: Knex): Promise<string[]> {
  const here = fileURLToPath(import.meta.url);
  const source = new MigrationSource(path.join(path.dirname(here), 'migrations'), path.extname(here));
  const [, applied] = await db.migrate.latest({ migrationSource: source });
  return applied as string[];
}
