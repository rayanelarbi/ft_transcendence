#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/6a358122a5c2ac8a7ed36ba8e436bef98c00173a1df5cac1e6853fede6f19f9e/contract';
import endContract from '../../snapshots/6a358122a5c2ac8a7ed36ba8e436bef98c00173a1df5cac1e6853fede6f19f9e/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/b06dbcb5310efce1f435078b5cf452c493893dba58f2e15b05fa487d90fda9eb/contract';
import startContract from '../../snapshots/b06dbcb5310efce1f435078b5cf452c493893dba58f2e15b05fa487d90fda9eb/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'Tasks',
        column: 'author',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'TasksList',
        column: 'author',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
