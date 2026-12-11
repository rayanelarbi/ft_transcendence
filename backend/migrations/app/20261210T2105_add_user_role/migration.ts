#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/7bde17042eb36c87c6465fa4e2feafad4522140ca0663e5cf49523f304835779/contract';
import startContract from '../../snapshots/7bde17042eb36c87c6465fa4e2feafad4522140ca0663e5cf49523f304835779/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/8a1efa5a5363a9fa1ebf7d28979135453c0e4cccc19ae1317cf032455d857dcc/contract';
import endContract from '../../snapshots/8a1efa5a5363a9fa1ebf7d28979135453c0e4cccc19ae1317cf032455d857dcc/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('role', 'text', {
          notNull: true,
          default: lit('USER'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'User',
        constraint: 'User_role_check_1954e8c0',
        expression: sql`"role" IN ('USER', 'ADMIN')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
