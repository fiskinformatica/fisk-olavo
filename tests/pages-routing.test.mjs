import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script = path => readFileSync(path, 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];

function simular(hostname, pathname, search = '', hash = '') {
  const storage = new Map();
  let destino;
  const sessionStorage = { setItem: (key, value) => storage.set(key, value), getItem: key => storage.get(key) ?? null, removeItem: key => storage.delete(key) };
  runInNewContext(script('public/404.html'), { sessionStorage, window: { location: { hostname, pathname, search, hash, origin: `https://${hostname}`, replace: value => { destino = value; } } } });
  const url = new URL(destino);
  const document = { documentElement: { dataset: {} }, head: { appendChild: element => { document.base = element.href; } }, createElement: () => ({}) };
  let rota;
  runInNewContext(script('index.html'), { sessionStorage, document, window: { location: url, history: { replaceState: (_state, _title, value) => { rota = value; } } } });
  return { rota, base: document.base, basename: document.documentElement.dataset.routerBase };
}

test('restaura rota de repositório no GitHub Pages', () => {
  assert.deepEqual(simular('escola.github.io', '/fisk/alunos/123', '?ano=2027', '#historico'), { rota: '/fisk/alunos/123?ano=2027#historico', base: '/fisk/', basename: '/fisk/' });
});

test('restaura rota em domínio próprio', () => {
  assert.deepEqual(simular('escola.exemplo.com', '/financeiro/despesas', '?status=pago'), { rota: '/financeiro/despesas?status=pago', base: '/', basename: '/' });
});
