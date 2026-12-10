import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, collection, doc, writeBatch, terminate, where, query, getAggregateFromServer, sum, count, getDoc } from 'firebase/firestore';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';

const built = await build({ entryPoints: ['src/services/paginacaoFirestore.ts'], bundle: true, write: false, platform: 'node', format: 'esm', packages: 'external' });
const modulePath = new URL('./paginacao.bundle.mjs', import.meta.url);
const { writeFile, unlink } = await import('node:fs/promises');
await writeFile(modulePath, built.outputFiles[0].contents);
const { buscarPaginaFirestore } = await import(modulePath.href);

test('percorre paginas por cursor sem duplicar ou omitir registros', async () => {
  const app = initializeApp({ projectId: 'demo-paginacao', apiKey: 'demo' });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8181);
  try {
    const batch = writeBatch(db);
    for (let i = 0; i < 27; i++) batch.set(doc(collection(db, 'alunos'), String(i).padStart(3, '0')), { nome: 'Igual', situacao: i % 2 ? 'inativo' : 'ativo' });
    await batch.commit();
    const first = await buscarPaginaFirestore(db, 'alunos');
    const second = await buscarPaginaFirestore(db, 'alunos', first.docs.at(-1));
    const third = await buscarPaginaFirestore(db, 'alunos', second.docs.at(-1));
    assert.deepEqual([first.docs.length, second.docs.length, third.docs.length], [12, 12, 3]);
    assert.deepEqual([first.proxima, second.proxima, third.proxima], [true, true, false]);
    assert.equal(new Set([...first.docs, ...second.docs, ...third.docs].map(d => d.id)).size, 27);
    const filtrosAlunos = [where('nome', '==', 'Igual'), where('situacao', '==', 'ativo')];
    const alunosAtivos = await buscarPaginaFirestore(db, 'alunos', undefined, filtrosAlunos);
    const alunosAtivosSegundaPagina = await buscarPaginaFirestore(db, 'alunos', alunosAtivos.docs.at(-1), filtrosAlunos);
    assert.deepEqual([alunosAtivos.docs.length, alunosAtivosSegundaPagina.docs.length], [12, 2]);
    assert.ok([...alunosAtivos.docs, ...alunosAtivosSegundaPagina.docs].every(d => d.data().situacao === 'ativo'));
    const despesas = writeBatch(db);
    for (let i = 0; i < 27; i++) despesas.set(doc(db, 'despesas', String(i).padStart(3, '0')), { tipo: i % 2 ? 'outra' : 'mensalidade', titulo: i % 2 ? 'Material did?tico' : 'Mensalidade', anoLetivo: '2026', valor: 100, valorPago: 25 });
    await despesas.commit();
    const executar = (...args) => JSON.parse(execFileSync(process.execPath, ['scripts/migrar-classe-cobranca.mjs', '--project', 'demo-paginacao', ...args], { encoding: 'utf8', env: { ...process.env, FIRESTORE_EMULATOR_HOST: '127.0.0.1:8181' } }).trim());
    assert.equal(executar().alteradas, 27);
    assert.equal((await getDoc(doc(db, 'despesas', '001'))).data().classeCobranca, undefined);
    assert.equal(executar('--apply').alteradas, 27);
    assert.equal(executar('--apply').alteradas, 0);
    const filtros = [where('anoLetivo', '==', '2026'), where('classeCobranca', '==', 'material')];
    const materiais = await buscarPaginaFirestore(db, 'despesas', undefined, filtros);
    const restantes = await buscarPaginaFirestore(db, 'despesas', materiais.docs.at(-1), filtros);
    assert.deepEqual([materiais.docs.length, restantes.docs.length], [12, 1]);
    const totais = (await getAggregateFromServer(query(collection(db, 'despesas'), ...filtros), { quantidade: count(), total: sum('valor'), recebido: sum('valorPago') })).data();
    assert.deepEqual(totais, { quantidade: 13, total: 1300, recebido: 325 });

  } finally { await terminate(db); await deleteApp(app); await unlink(modulePath); }
});
