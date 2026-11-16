#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/05e6cecfa08e54894da58658b12b43cb3b0f827df6af8bc14485853d59321081/contract';
import endContract from '../../snapshots/05e6cecfa08e54894da58658b12b43cb3b0f827df6af8bc14485853d59321081/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/c8c307f806cd352aa16f609d8999b5a108e6a22031b2e0c36755b00f785ba861/contract';
import startContract from '../../snapshots/c8c307f806cd352aa16f609d8999b5a108e6a22031b2e0c36755b00f785ba861/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'test',
        columns: [
          col('author', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
