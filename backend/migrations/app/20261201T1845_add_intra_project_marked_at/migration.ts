#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/0d75ac283c114f3a4454b33bbc40b8e6b8dba96f64f7f1bf7ab2f992ed8fb0f3/contract';
import startContract from '../../snapshots/0d75ac283c114f3a4454b33bbc40b8e6b8dba96f64f7f1bf7ab2f992ed8fb0f3/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/1cac5919f4499b8641fcef34b9e9f773e70113e2701769cf21327af505109c16/contract';
import endContract from '../../snapshots/1cac5919f4499b8641fcef34b9e9f773e70113e2701769cf21327af505109c16/contract.json' with { type: 'json' };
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
