
import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
    await knex.schema.alterTable('places', (t) => {
        t.timestamp('orphaned_at', { useTz: true }).nullable();
    });

    await knex.raw(`
    CREATE INDEX places_orphaned_at_idx
    ON places (orphaned_at)
    WHERE orphaned_at IS NOT NULL
  `);

    await knex.schema.createTable('tile_places', (t) => {
        t.text('type').notNullable();
        t.integer('tile_x').notNullable();
        t.integer('tile_y').notNullable();
        t.text('place_id').notNullable();

        t.primary(['type', 'tile_x', 'tile_y', 'place_id']);

        t.foreign(['type', 'tile_x', 'tile_y'])
            .references(['type', 'tile_x', 'tile_y'])
            .inTable('fetched_tiles')
            .onDelete('CASCADE');

        t.foreign('place_id')
            .references('id')
            .inTable('places')
            .onDelete('CASCADE');
    });

    await knex.raw(`
    CREATE INDEX tile_places_place_id_idx
    ON tile_places (place_id)
  `);
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTableIfExists('tile_places');
    await knex.raw('DROP INDEX IF EXISTS places_orphaned_at_idx');

    await knex.schema.alterTable('places', (t) => {
        t.dropColumn('orphaned_at');
    });
}
