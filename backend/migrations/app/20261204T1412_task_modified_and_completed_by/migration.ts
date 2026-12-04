#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/2915a503cf23b031d8394fe3895f381579685c526aef3cbc4e4b40060904323a/contract';
import endContract from '../../snapshots/2915a503cf23b031d8394fe3895f381579685c526aef3cbc4e4b40060904323a/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/94396437b59c7b5841840b26afbf6f78398279fe1e9b638090c3d7d87031ffc2/contract';
import startContract from '../../snapshots/94396437b59c7b5841840b26afbf6f78398279fe1e9b638090c3d7d87031ffc2/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Tasks',
        column: col('completedBy', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Tasks',
        column: col('modifiedBy', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
