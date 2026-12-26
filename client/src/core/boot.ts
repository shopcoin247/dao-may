// Khôi phục phiên đã lưu khi mở game.
import { ApiError, enter, notify, store, toast } from './game.ts';
export * from './game.ts';
export async function connectSaved(tries = 0): Promise<void> {
  if (!store.token) { notify(); return; }
  try { await enter(store.token); } catch (e) { if ((e as ApiError).code === 'auth' || (e as ApiError).code === 'banned') { toast((e as Error).message, 'bad'); return; } if (tries === 0) toast('Đang kết nối lại máy chủ', 'bad'); setTimeout(() => void connectSaved(tries + 1), Math.min(8000, 1500 * (tries + 1))); }
}
