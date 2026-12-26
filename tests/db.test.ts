import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../server/src/core/db.ts';

test('một kho dữ liệu chỉ mở được một lần, đóng rồi thì mở lại được', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'daomay-')); const a = await openDb(undefined, dir); await a.exec('CREATE TABLE t (x INT); INSERT INTO t VALUES (7)');
  await assert.rejects(openDb(undefined, dir), /đang được chương trình khác mở/); await a.close(); const b = await openDb(undefined, dir); assert.equal((await b.one('SELECT x FROM t'))!.x, 7); await b.close(); rmSync(dir, { recursive: true, force: true });
});
