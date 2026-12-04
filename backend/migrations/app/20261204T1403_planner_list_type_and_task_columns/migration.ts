#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/27ffdfb4c83c9659b357488d22814fa99384ac4cdd61ef122a8cd0b73dde2c4f/contract';
import startContract from '../../snapshots/27ffdfb4c83c9659b357488d22814fa99384ac4cdd61ef122a8cd0b73dde2c4f/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/94396437b59c7b5841840b26afbf6f78398279fe1e9b638090c3d7d87031ffc2/contract';
import endContract from '../../snapshots/94396437b59c7b5841840b26afbf6f78398279fe1e9b638090c3d7d87031ffc2/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'Tasks',
        constraint: 'Tasks_position_elem_not_null_320c0075',
      }),
      this.addColumn({
        schema: 'public',
        table: 'Tasks',
        column: col('column', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Tasks',
        column: col('private', 'bool', {
          notNull: true,
          default: lit(true),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'TasksList',
        column: col('type', 'text', {
          notNull: true,
          default: lit('To-Do'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.alterColumnType({
        schema: 'public',
        table: 'Tasks',
        column: 'position',
        type: 'int4',
        // develop stored position as int4[]; keep its first element
        using: sql`"position"[1]`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
