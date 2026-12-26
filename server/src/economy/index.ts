// Ví: đổi H sang Xu, yêu cầu nạp, yêu cầu rút, lịch sử. Game không giữ khóa ví và không tự gửi Pi.
import { DAY } from '../../../shared/balance.ts';
import { action, need, query, z, type Ctx } from '../core/rpc.ts';
import { acc, SYS, transfer } from './ledger.ts';

const Idem = z.string().min(8).max(64);
action('wallet.swap', 'Đổi H sang Xu, một chiều', z.object({ h: z.number().int().min(1).max(1e6), key: Idem }), async (c, i) => { const xu = i.h * c.cfg.economy.xuPerH; await transfer(c.q, [{ from: acc(c.pid), to: SYS.swap, cur: 'H', n: i.h }, { from: SYS.swap, to: acc(c.pid), cur: 'XU', n: xu }], { kind: 'swap', pid: c.pid, idem: `swap:${c.pid}:${i.key}`, now: c.now, meta: { h: i.h, xu } }); return { xu }; });
query('wallet.history', 'Lịch sử số dư', z.object({ cur: z.enum(['H', 'XU']), before: z.number().int().optional() }), async (c, i) => c.q.rows('SELECT e.id, e.amount, e.balance_after, t.code, t.kind, t.meta, t.at FROM ledger_entries e JOIN ledger_tx t ON t.id = e.tx_id JOIN ledger_accounts a ON a.id = e.account_id WHERE a.owner = $1 AND a.currency = $2 AND ($3::bigint IS NULL OR e.id < $3) ORDER BY e.id DESC LIMIT 30', [acc(c.pid), i.cur, i.before ?? null]));
query('wallet.requests', 'Các lệnh nạp và rút của tôi', z.object({}), async (c) => ({
  deposits: await c.q.rows('SELECT id, h_amount, txid, status, note, created_at, done_at FROM deposits WHERE player_id = $1 ORDER BY id DESC LIMIT 20', [c.pid]), withdrawals: await c.q.rows('SELECT id, h_amount, wallet, status, note, pi_txid, created_at, done_at FROM withdrawals WHERE player_id = $1 ORDER BY id DESC LIMIT 20', [c.pid]),
  rules: { ...c.cfg.economy.withdraw, minDeposit: c.cfg.economy.deposit.minPi * c.cfg.economy.hPerPi, depositEnabled: c.cfg.economy.deposit.enabled }
}));

action('deposit.request', 'Báo đã chuyển ở bên ngoài, chờ quản trị xác nhận. Số H tính theo tỷ lệ tại thời điểm gửi', z.object({ h: z.number().int().min(1).max(1e7), txid: z.string().trim().regex(/^[A-Za-z0-9-]{8,80}$/) }), async (c, i) => {
  const e = c.cfg.economy; need(e.deposit.enabled, 'Cổng nạp đang tạm đóng'); need(i.h >= e.deposit.minPi * e.hPerPi, `Nạp tối thiểu ${e.deposit.minPi * e.hPerPi} H`);
  need((await c.q.one("SELECT COUNT(*)::int AS n FROM deposits WHERE player_id = $1 AND status = 'pending'", [c.pid]))!.n < e.deposit.maxOpen, 'Bạn đang có nhiều lệnh nạp chờ duyệt'); need(!(await c.q.one("SELECT 1 AS x FROM deposits WHERE txid = $1 AND status <> 'rejected'", [i.txid])), 'Mã giao dịch này đã được gửi', 'duplicate');
  return c.q.one('INSERT INTO deposits (player_id, pi_amount, h_amount, rate, rate_version, txid, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id', [c.pid, i.h / e.hPerPi, i.h, e.hPerPi, c.w.cfgVersion, i.txid, new Date(c.now)]);
});

/** Tín hiệu rủi ro đính kèm lệnh rút để quản trị xem trước khi chuyển Pi. */
async function risk(c: Ctx) {
  const dep = await c.q.one("SELECT COALESCE(SUM(h_amount),0)::bigint AS n FROM deposits WHERE player_id = $1 AND status = 'approved'", [c.pid]), out = await c.q.one("SELECT COALESCE(SUM(h_amount),0)::bigint AS n FROM withdrawals WHERE player_id = $1 AND status = 'paid'", [c.pid]);
  const sold = await c.q.one("SELECT COALESCE(SUM(total - fee),0)::bigint AS n, COUNT(DISTINCT buyer)::int AS buyers FROM trades WHERE seller = $1 AND currency = 'H'", [c.pid]), flags = await c.q.one("SELECT COALESCE(SUM(score),0)::int AS s, COUNT(*)::int AS n FROM fraud_flags WHERE player_id = $1 AND status <> 'cleared'", [c.pid]), ip = await c.q.one('SELECT COUNT(*)::int AS n FROM players WHERE created_ip = $1', [c.me.created_ip]);
  return { deposited: dep!.n, withdrawn: out!.n, soldH: sold!.n, buyers: sold!.buyers, flags: flags!.n, flagScore: flags!.s, sameIp: ip!.n - 1, ageDays: Math.floor((c.now - +new Date(c.me.created_at)) / DAY), level: c.me.level };
}
action('withdraw.request', 'Đặt lệnh rút H. H bị giữ ngay, quản trị chuyển Pi thủ công', z.object({ h: z.number().int().min(1).max(1e7), wallet: z.string().trim().regex(/^G[A-Z2-7]{55}$/), key: Idem }), async (c, i) => {
  const e = c.cfg.economy, w = e.withdraw; need(w.enabled, 'Cổng rút đang tạm đóng'); need(!c.me.trade_locked, 'Tài khoản đang bị khóa giao dịch'); need(i.h >= w.min, `Rút tối thiểu ${w.min} H`); need(c.now - +new Date(c.me.created_at) >= w.minAccountDays * DAY, `Tài khoản phải tạo đủ ${w.minAccountDays} ngày`); need(c.me.level >= w.minLevel, `Cần anh hùng cấp ${w.minLevel}`);
  need(!(await c.q.one("SELECT 1 AS x FROM withdrawals WHERE player_id = $1 AND status IN ('pending','processing')", [c.pid])), 'Bạn đang có một lệnh rút chờ xử lý'); const day = await c.q.one("SELECT COALESCE(SUM(h_amount),0)::bigint AS n FROM withdrawals WHERE player_id = $1 AND status IN ('pending','processing','paid') AND created_at > $2", [c.pid, new Date(c.now - DAY)]); need(day!.n + i.h <= w.dailyMax, `Mỗi ngày rút tối đa ${w.dailyMax} H`);
  const r = (await c.q.one('INSERT INTO withdrawals (player_id, h_amount, pi_amount, rate, rate_version, wallet, risk, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id', [c.pid, i.h, i.h / e.hPerPi, e.hPerPi, c.w.cfgVersion, i.wallet, await risk(c), new Date(c.now)]))!;
  const t = await transfer(c.q, [{ from: acc(c.pid), to: SYS.hold, cur: 'H', n: i.h }], { kind: 'withdraw.hold', pid: c.pid, idem: `wd:${c.pid}:${i.key}`, now: c.now, meta: { withdrawal: r.id } }); return { id: r.id, code: t!.code };
});
action('withdraw.cancel', 'Hủy lệnh rút khi chưa được nhận xử lý', z.object({ id: z.number().int() }), async (c, i) => { const r = await c.q.one("UPDATE withdrawals SET status = 'cancelled', done_at = $3 WHERE id = $1 AND player_id = $2 AND status = 'pending' RETURNING h_amount", [i.id, c.pid, new Date(c.now)]); need(r, 'Lệnh này không hủy được nữa'); await transfer(c.q, [{ from: SYS.hold, to: acc(c.pid), cur: 'H', n: r.h_amount }], { kind: 'withdraw.refund', pid: c.pid, idem: `wdback:${i.id}`, now: c.now, meta: { withdrawal: i.id } }); });
