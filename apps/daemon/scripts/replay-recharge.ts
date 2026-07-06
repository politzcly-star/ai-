import path from 'node:path';

import {
  addRechargePoints,
  closeDatabase,
  getAppConfig,
  openDatabase,
  type SqliteDb,
} from '../src/db.js';

export interface ReplayResult {
  ordersProcessed: number;
  totalCredit: number;
  dryRun: boolean;
}

interface OrderRow {
  id: string;
  user_id: string;
  amount: number;
}

function replayInternal(db: SqliteDb, dryRun: boolean): ReplayResult {
  const rate = Number(getAppConfig(db, 'points_per_cny') ?? 100);
  const bonus = rate - 1;
  const orders = db.prepare(
    `SELECT id, user_id, amount FROM recharge_orders
     WHERE status='paid' AND replayed_at IS NULL`,
  ).all() as OrderRow[];

  let totalCredit = 0;

  if (dryRun) {
    for (const o of orders) {
      totalCredit += Math.round(o.amount * bonus);
    }
  } else {
    db.transaction(() => {
      for (const o of orders) {
        const extra = Math.round(o.amount * bonus);
        addRechargePoints(
          db,
          o.user_id,
          extra,
          '汇率修正补发',
          { orderId: o.id, oldAmount: o.amount, replayRate: bonus },
        );
        db.prepare(
          `UPDATE recharge_orders
           SET replayed_at = ?, replay_notes = ?
           WHERE id = ?`,
        ).run(Date.now(), `补发 ${bonus} 倍`, o.id);
        db.prepare(
          `INSERT INTO notification_queue (id, user_id, kind, title, body, created_at)
           VALUES (?, ?, 'system', ?, ?, ?)`,
        ).run(
          `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          o.user_id,
          '积分汇率修复说明',
          `亲爱的用户，淘龙修复了积分与人民币的换算比例（1 元 = 100 积分）。系统已自动为您补发 ${extra} 积分。如有疑问请联系客服。`,
          Date.now(),
        );
        totalCredit += extra;
      }
    })();
  }

  return { ordersProcessed: orders.length, totalCredit, dryRun };
}

export function replayRecharge(opts: { dataDir: string; dryRun: boolean }): ReplayResult {
  const db = openDatabase('/tmp/replay-root', { dataDir: opts.dataDir });
  try {
    return replayInternal(db, opts.dryRun);
  } finally {
    closeDatabase();
  }
}

// CLI entry
async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  const dataDir = process.env.OD_DATA_DIR
    ?? path.join(process.cwd(), '.od');
  const result = replayRecharge({ dataDir, dryRun });
  console.log(
    `[replay] orders=${result.ordersProcessed} total_credit=${result.totalCredit} dry_run=${result.dryRun} data_dir=${dataDir}`,
  );
}

const isDirect = process.argv[1]?.endsWith('replay-recharge.ts');
if (isDirect) {
  main().catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  });
}
