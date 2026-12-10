import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundled = await build({ entryPoints: ['src/utils/dataCivil.ts'], bundle: true, write: false, platform: 'node', format: 'esm' });
const { deslocarMesesCivil } = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].contents).toString('base64')}`);

test('desloca vencimentos através de anos e ajusta fevereiro', () => {
  assert.deepEqual(deslocarMesesCivil('2027-12-15', 1), { data: '2028-01-15', ajustada: false });
  assert.deepEqual(deslocarMesesCivil('2024-01-31', 1), { data: '2024-02-29', ajustada: true });
  assert.deepEqual(deslocarMesesCivil('2023-01-31', 1), { data: '2023-02-28', ajustada: true });
  assert.deepEqual(deslocarMesesCivil('2027-01-31', -1), { data: '2026-12-31', ajustada: false });
});

test('rejeita datas e intervalos inválidos', () => {
  assert.throws(() => deslocarMesesCivil('2023-02-29', 1));
  assert.throws(() => deslocarMesesCivil('2024-01-01', 0.5));
  assert.throws(() => deslocarMesesCivil('9999-12-01', 1));
});
