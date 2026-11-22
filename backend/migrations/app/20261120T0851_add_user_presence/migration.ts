#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/ac313f39571483ef7f59fe70f78f251c0c24ff40c7dc451c988e084805d1fce3/contract';
import startContract from '../../snapshots/ac313f39571483ef7f59fe70f78f251c0c24ff40c7dc451c988e084805d1fce3/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/cee4b8aa1011c7e69494fcbddf4943dad2796797f0ae1b74b25f42a065e5de81/contract';
import endContract from '../../snapshots/cee4b8aa1011c7e69494fcbddf4943dad2796797f0ae1b74b25f42a065e5de81/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('lastSeenAt', 'timestamptz', {
          codecRef: { codecId: 'pg/timestamptz-temporal@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
