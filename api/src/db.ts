import knex, { type Knex } from 'knex';

export function createDb(connectionString: string): Knex {
  return knex({
    client: 'pg',
    connection: connectionString,
    pool: { min: 0, max: 10 },
  });
}
