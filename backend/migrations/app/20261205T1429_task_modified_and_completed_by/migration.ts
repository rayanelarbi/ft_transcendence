#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/0b1527bba6e4c852279f6644a1f3c6d5489eac695c84898d8773160e1f1d3ab8/contract';
import startContract from '../../snapshots/0b1527bba6e4c852279f6644a1f3c6d5489eac695c84898d8773160e1f1d3ab8/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/609db01974732982f98010f833e639c301b9b5ad4ac51a49fa10f03a64d2f29d/contract';
import endContract from '../../snapshots/609db01974732982f98010f833e639c301b9b5ad4ac51a49fa10f03a64d2f29d/contract.json' with { type: 'json' };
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
