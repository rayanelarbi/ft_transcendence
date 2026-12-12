#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0abfcf27b9813703544d959e719ff1a4db8f04de4ff7dc0a3ea26ef1389c91f0/contract';
import endContract from '../../snapshots/0abfcf27b9813703544d959e719ff1a4db8f04de4ff7dc0a3ea26ef1389c91f0/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/a84b6f8127576444d4a5ac3da5955134f27ba822d3a4049e1a3041849376713f/contract';
import startContract from '../../snapshots/a84b6f8127576444d4a5ac3da5955134f27ba822d3a4049e1a3041849376713f/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropColumn({ schema: 'public', table: 'Tasks', column: 'author' }),
      this.dropColumn({ schema: 'public', table: 'Tasks', column: 'owner' }),
      this.dropColumn({ schema: 'public', table: 'TasksList', column: 'author' }),
      this.dropColumn({ schema: 'public', table: 'TasksList', column: 'owner' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
