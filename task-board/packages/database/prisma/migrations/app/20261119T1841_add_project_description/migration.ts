#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/518f79d59ebe3ed7d871ed006f788079416d1da9cdafa9b9ff66b18457871881/contract';
import startContract from '../../snapshots/518f79d59ebe3ed7d871ed006f788079416d1da9cdafa9b9ff66b18457871881/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/5dcf341e5673d3e29c2f761b6edc223d985ab8e9b9678ca9f12524c493f96e1d/contract';
import endContract from '../../snapshots/5dcf341e5673d3e29c2f761b6edc223d985ab8e9b9678ca9f12524c493f96e1d/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'projects',
        column: col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
