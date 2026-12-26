// Sổ cái kép. Đây là nơi DUY NHẤT được đổi số dư. Mọi giao dịch có tổng bút toán bằng 0 và có thể chống lặp bằng khóa idem.
import { randomBytes } from 'node:crypto';
import type { Currency } from '../../../shared/catalog.ts';
import type { Q, Row } from '../core/db.ts';
import { GameError } from '../core/rpc.ts';

export const SYS = { pi: 'sys:pi', mint: 'sys:mint', sink: 'sys:sink', fee: 'sys:fee', hold: 'sys:hold', swap: 'sys:swap', admin: 'sys:admin' } as const;
export const acc = (pid: number) => `p:${pid}`;
export interface Move { from: string; to: string; cur: Currency; n: number }
export interface TxInfo { kind: string; pid?: number; admin?: number; idem?: string; meta?: Row; now: number }

export async function transfer(q: Q, moves: Move[], t: TxInfo): Promise<{ id: number; code: string } | null> {
  moves = moves.filter((m) => m.n !== 0); if (!moves.length) return null;
  for (const m of moves) if (!Number.isSafeInteger(m.n) || m.n < 0) throw new GameError('Số tiền không hợp lệ', 'amount');
  const code = `DM${new Date(t.now).toISOString().slice(2, 10).replaceAll('-', '')}${randomBytes(4).toString('hex').toUpperCase()}`;
  const tx = await q.one<{ id: number }>('INSERT INTO ledger_tx (code, kind, idem_key, player_id, admin_id, meta, at) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (idem_key) DO NOTHING RETURNING id', [code, t.kind, t.idem ?? null, t.pid ?? null, t.admin ?? null, t.meta ?? {}, new Date(t.now)]);
  if (!tx) throw new GameError('Giao dịch này đã được xử lý', 'duplicate', 409);
  const net = new Map<string, number>();
  for (const m of moves) { net.set(`${m.from}|${m.cur}`, (net.get(`${m.from}|${m.cur}`) ?? 0) - m.n); net.set(`${m.to}|${m.cur}`, (net.get(`${m.to}|${m.cur}`) ?? 0) + m.n); }
  // Cập nhật theo thứ tự cố định để không khóa chéo.
  for (const [key, d] of [...net].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (!d) continue; const [owner, cur] = key.split('|');
    await q.run('INSERT INTO ledger_accounts (owner, currency) VALUES ($1,$2) ON CONFLICT DO NOTHING', [owner, cur]);
    const a = await q.one<{ id: number; balance: number }>("UPDATE ledger_accounts SET balance = balance + $1 WHERE owner = $2 AND currency = $3 AND (balance + $1 >= 0 OR owner LIKE 'sys:%') RETURNING id, balance", [d, owner, cur]);
    if (!a) throw new GameError(cur === 'H' ? 'Bạn không đủ H' : 'Bạn không đủ Xu', 'funds');
    await q.run('INSERT INTO ledger_entries (tx_id, account_id, amount, balance_after) VALUES ($1,$2,$3,$4)', [tx.id, a.id, d, a.balance]);
  }
  return { id: tx.id, code };
}
export async function balances(q: Q, pid: number): Promise<{ H: number; XU: number }> { const r = await q.rows('SELECT currency, balance FROM ledger_accounts WHERE owner = $1', [acc(pid)]); return { H: r.find((x) => x.currency === 'H')?.balance ?? 0, XU: r.find((x) => x.currency === 'XU')?.balance ?? 0 }; }
/** Người chơi trả tiền cho game (tiền ra khỏi lưu thông). */
export const pay = (q: Q, pid: number, cur: Currency, n: number, kind: string, now: number, meta?: Row) => transfer(q, [{ from: acc(pid), to: SYS.sink, cur, n }], { kind, pid, now, meta });
/** Thưởng Xu từ hoạt động chơi. H không bao giờ được phát theo đường này. */
export const mintXu = (q: Q, pid: number, n: number, kind: string, now: number, meta?: Row) => transfer(q, [{ from: SYS.mint, to: acc(pid), cur: 'XU', n }], { kind, pid, now, meta });

/** Đối soát: tổng mọi tài khoản phải bằng 0 và số dư phải khớp tổng bút toán. */
export async function reconcile(q: Q) {
  const sums = await q.rows('SELECT currency, SUM(balance)::bigint AS total FROM ledger_accounts GROUP BY currency');
  const bad = await q.rows('SELECT a.owner, a.currency, a.balance, COALESCE(SUM(e.amount),0)::bigint AS entries FROM ledger_accounts a LEFT JOIN ledger_entries e ON e.account_id = a.id GROUP BY a.id HAVING a.balance <> COALESCE(SUM(e.amount),0)');
  const unbalanced = await q.rows('SELECT e.tx_id, a.currency, SUM(e.amount)::bigint AS s FROM ledger_entries e JOIN ledger_accounts a ON a.id = e.account_id GROUP BY e.tx_id, a.currency HAVING SUM(e.amount) <> 0 LIMIT 20');
  return { ok: sums.every((s) => Number(s.total) === 0) && !bad.length && !unbalanced.length, sums, bad, unbalanced };
}
