#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/2710246298e5a362d646df68238b0411b1894c4b951c3cd4219a7ffe99bd0afb/contract';
import startContract from '../../snapshots/2710246298e5a362d646df68238b0411b1894c4b951c3cd4219a7ffe99bd0afb/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/7fc3bc8fce51e295b47677f706bbc164cc6735e8ce69975b8bb71f8afdd24c3f/contract';
import endContract from '../../snapshots/7fc3bc8fce51e295b47677f706bbc164cc6735e8ce69975b8bb71f8afdd24c3f/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Tasks',
        column: col('owner', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Tasks',
        column: col('ownerId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
