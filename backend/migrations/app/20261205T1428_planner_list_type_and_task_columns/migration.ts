#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0b1527bba6e4c852279f6644a1f3c6d5489eac695c84898d8773160e1f1d3ab8/contract';
import endContract from '../../snapshots/0b1527bba6e4c852279f6644a1f3c6d5489eac695c84898d8773160e1f1d3ab8/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/e7fc425531ba479e1cb2e2fa6ec6b8500e273ceae8f482c1670ebd304c18ea75/contract';
import startContract from '../../snapshots/e7fc425531ba479e1cb2e2fa6ec6b8500e273ceae8f482c1670ebd304c18ea75/contract.json' with { type: 'json' };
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
