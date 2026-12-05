#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/2dfc6f0503a5f43d4ed58c16da43db4726e151efd2c604a5589f71f017861442/contract';
import startContract from '../../snapshots/2dfc6f0503a5f43d4ed58c16da43db4726e151efd2c604a5589f71f017861442/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/6441544a1357170d22fcdb625d1d834a1b5a9aadfa6b141fc9d4862ca01a4d27/contract';
import endContract from '../../snapshots/6441544a1357170d22fcdb625d1d834a1b5a9aadfa6b141fc9d4862ca01a4d27/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'IntraProject',
        column: col('markedAt', 'timestamptz', {
          codecRef: { codecId: 'pg/timestamptz-temporal@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
