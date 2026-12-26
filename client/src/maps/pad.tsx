// Điều khiển đi lại dùng chung: cần gạt ảo, bàn phím WASD, nút xoay và thu phóng (Q, R, −, +), nút gợi ý việc khi lại gần (phím E).
import { useEffect, useRef, useState } from 'preact/hooks';
import { stage } from '../engine/stage.ts';
import { sfx } from '../core/audio.ts';
import { Icon } from '../ui/kit.tsx';
import type { Hint, WalkView } from './walk.ts';

const view = () => { const v = stage.view as WalkView | null; return v?.stick ? v : null; }, typing = (e: KeyboardEvent) => ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName);
const K: Record<string, [number, number]> = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
export function useWalkKeys() {
  useEffect(() => {
    const d = new Set<string>(), upd = () => { const v = view(); if (!v) return; let x = 0, y = 0; d.forEach((c) => { x += K[c][0]; y += K[c][1]; }); v.stick = { x, y }; };
    const cam: Record<string, (v: WalkView) => void> = { KeyQ: (v) => v.turn(-Math.PI / 6), KeyR: (v) => v.turn(Math.PI / 6), Minus: (v) => v.pinch(1.25), NumpadSubtract: (v) => v.pinch(1.25), Equal: (v) => v.pinch(0.8), NumpadAdd: (v) => v.pinch(0.8), Home: (v) => v.turn() };
    const a = (e: KeyboardEvent) => { if (cam[e.code] && !typing(e) && !e.ctrlKey && !e.metaKey) { const v = view(); if (v) { e.preventDefault(); cam[e.code](v); } return; } if (!K[e.code] || typing(e)) return; e.preventDefault(); d.add(e.code); upd(); }, b = (e: KeyboardEvent) => { if (d.delete(e.code)) upd(); }, off = () => { d.clear(); upd(); };
    addEventListener('keydown', a); addEventListener('keyup', b); addEventListener('blur', off); return () => { off(); removeEventListener('keydown', a); removeEventListener('keyup', b); removeEventListener('blur', off); };
  }, []);
}
export function Pad() {
  useWalkKeys(); const rot = useRef<[number, number] | null>(null), box = useRef<HTMLDivElement>(null), far = useRef(0), [k, setK] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null), R = 46;
  const move = (e: PointerEvent) => { if (rot.current) { view()?.drag(e.clientX - rot.current[0], e.clientY - rot.current[1]); rot.current = [e.clientX, e.clientY]; return; } if (!k) return; let dx = e.clientX - k.x, dy = e.clientY - k.y; const d = Math.hypot(dx, dy); far.current = Math.max(far.current, d); if (d > R) { dx *= R / d; dy *= R / d; } const v = view(); if (v) v.stick = far.current > 8 ? { x: dx / R, y: dy / R } : { x: 0, y: 0 }; setK({ ...k, dx, dy }); };
  // Chạm nhẹ không kéo thì coi như chạm vào cảnh 3D bên dưới.
  const end = (e: PointerEvent) => { if (rot.current) { rot.current = null; return; } if (!k) return; setK(null); const v = view(); if (v) v.stick = { x: 0, y: 0 }; if (e.type === 'pointerup' && far.current <= 8) stage.tapAt(e.clientX, e.clientY); };
  const r = box.current?.getBoundingClientRect();
  return <div class="padzone" ref={box} onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); if (e.button === 2) { rot.current = [e.clientX, e.clientY]; return; } far.current = 0; setK({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); }} onPointerMove={move} onPointerUp={end} onPointerCancel={end}><div class="stick" style={k && r ? { left: `${k.x - r.left}px`, top: `${k.y - r.top}px` } : {}}><i style={{ transform: `translate(${k?.dx ?? 0}px, ${k?.dy ?? 0}px)` }} /></div></div>;
}
const Ic = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" /></svg>;
/** Nút xoay và thu phóng cho người chưa quen cử chỉ. Giữ để làm liên tục. */
export function CamBtns() {
  const t = useRef(0), stop = () => clearInterval(t.current), hold = (f: (v: WalkView) => void) => ({ onPointerDown: () => { const run = () => { const v = view(); if (v) f(v); }; sfx('tap'); run(); stop(); t.current = window.setInterval(run, 220); }, onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop, onClick: (e: MouseEvent) => { if (e.detail === 0) { const v = view(); if (v) f(v); } } }); useEffect(() => stop, []);
  return <div class="cambtns"><button type="button" aria-label="Nhìn xa hơn" {...hold((v) => v.pinch(1.3))}><Ic d="M5 12h14" /></button><button type="button" aria-label="Nhìn gần hơn" {...hold((v) => v.pinch(0.77))}><Ic d="M12 5v14M5 12h14" /></button><button type="button" aria-label="Xoay sang trái" {...hold((v) => v.turn(-Math.PI / 6))}><Ic d="M4 5v5h5M4.6 10a8 8 0 1 1-.4 4" /></button><button type="button" aria-label="Xoay sang phải" {...hold((v) => v.turn(Math.PI / 6))}><Ic d="M20 5v5h-5M19.4 10a8 8 0 1 0 .4 4" /></button></div>;
}
export function HintBtn({ act, off }: { act: (id: string) => void; off?: boolean }) {
  const [h, setH] = useState<Hint | null>(null), run = useRef(act); run.current = act;
  useEffect(() => { const t = setInterval(() => { const n = view()?.near ?? null; setH((o) => (o?.id === n?.id && o?.text === n?.text ? o : n)); }, 120); return () => clearInterval(t); }, []);
  useEffect(() => { if (!h || off) return; const f = (e: KeyboardEvent) => { if (e.code !== 'KeyE' || e.repeat || typing(e)) return; sfx('tap'); run.current(h.id); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [h, off]);
  return h && !off ? <button type="button" class="hintbtn" onClick={() => { sfx('tap'); act(h.id); }}><Icon n={h.icon} s={34} /><span>{h.text}</span><kbd>E</kbd></button> : null;
}
