#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/030c7f8fd50b4a0f2c241b087c6241b82dd917dc0c184ddfa6807c3b32d8ebb1/contract';
import startContract from '../../snapshots/030c7f8fd50b4a0f2c241b087c6241b82dd917dc0c184ddfa6807c3b32d8ebb1/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/27ffdfb4c83c9659b357488d22814fa99384ac4cdd61ef122a8cd0b73dde2c4f/contract';
import endContract from '../../snapshots/27ffdfb4c83c9659b357488d22814fa99384ac4cdd61ef122a8cd0b73dde2c4f/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropConstraint({
        schema: 'public',
        table: 'Conversation',
        constraint: 'Conversation_createdById_fkey',
        kind: 'foreignKey',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'Conversation',
        index: 'Conversation_createdById_idx_8bf640ed',
      }),
      this.dropColumn({ schema: 'public', table: 'Conversation', column: 'createdById' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
