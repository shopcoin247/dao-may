// Chụp 5 Anh Hùng ở bệ trưng bày: đứng yên, quay nghiêng, tung đòn. Dùng để soát hình dáng.
import { join } from 'node:path';
import sharp from 'sharp';
import { ELS } from '../../shared/catalog.ts';
import { dir, start } from './lib.ts';
const t = await start(), out: Buffer[] = [];
try {
  const a = await t.player('kim', 30), p = await t.page(a.token, { width: 412, height: 892 }, 'high'); await p.getByText('Lực chiến').waitFor(); await t.go(p, 'hero', null, 1200); await p.addStyleTag({ content: '.page,.nav,.toasts{display:none!important}' });
  for (const [k, e] of ELS.entries()) {
    if (k) { await p.evaluate((i) => (document.querySelectorAll('.elpick')[i] as HTMLElement).click(), k); await p.waitForTimeout(1300); }
    for (const [y, anim] of [[0, ''], [0.75, ''], [2.7, ''], [0.35, e === 'tho' ? 'heavy' : e === 'hoa' || e === 'thuy' ? 'skill' : 'chop']] as const) { await p.evaluate(([r, an]) => { const v = (window as any).dm.stage.view; v.spin = r; v.a.root.rotation.y = r; if (an) v.show(an); }, [y, anim] as const); await p.waitForTimeout(anim ? 480 : 160); out.push(await sharp(await p.screenshot({ clip: { x: 0, y: 0, width: 412, height: 400 } })).resize(412, 400).toBuffer()); }
  }
  await sharp({ create: { width: 412 * 4, height: 400 * 5, channels: 3, background: '#222' } }).composite(out.map((input, i) => ({ input, left: (i % 4) * 412, top: Math.floor(i / 4) * 400 }))).jpeg({ quality: 85 }).toFile(process.env.SHEET ?? join(dir, 'anh-hung.jpg')); console.log('đã chụp', out.length, t.errors.slice(0, 5));
} catch (e) { console.error(e); process.exitCode = 1; } finally { await t.stop(); } process.exit();
