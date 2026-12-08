import assert from 'node:assert/strict';
import { signInAnonymously, signOut, connectAuthEmulator } from 'firebase/auth';
import { connectFirestoreEmulator, collection, getDocs, doc, setDoc, getDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { auth, db, registrarPagamento, estornarPagamento, excluirDespesa, criarMateriaisLote, criarMensalidadesLote } from './.emulator-build.mjs';

// Emulator only: the owner token seeds role documents without touching any real project.
globalThis.localStorage = (() => { const values = new Map(); return { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) }; })();
connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true });
connectFirestoreEmulator(db, '127.0.0.1', 8180);
const user = (await signInAnonymously(auth)).user;
const url = `http://127.0.0.1:8180/v1/projects/demo-fisk-test/databases/(default)/documents`;
const seed = async (path, fields) => {
  const response = await fetch(`${url}/${path}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) });
  assert.equal(response.ok, true, await response.text());
};
const str = stringValue => ({ stringValue });
await seed(`usuarios/${user.uid}`, { role: str('admin'), ativo: { booleanValue: true } });
await seed('responsaveis/r1', { nomeCompleto: str('Família teste') });
await seed('alunos/a1', { nomeCompleto: str('Aluno teste'), responsavelId: str('r1'), status: str('ativo') });
await seed('alunos/a2', { nomeCompleto: str('Irmão teste'), responsavelId: str('r1'), status: str('ativo') });
await assert.rejects(updateDoc(doc(db, 'usuarios', user.uid), { ativo: false }));
await assert.rejects(deleteDoc(doc(db, 'usuarios', user.uid)));
await updateDoc(doc(db, 'responsaveis', 'r1'), { ativo: false });
assert.equal((await criarMensalidadesLote('a1', 'r1', ['04'], 100, 10, '2027', user.uid)).sucesso, false);
await updateDoc(doc(db, 'responsaveis', 'r1'), { ativo: true });

const criada = await criarMensalidadesLote('a1', 'r1', ['03'], 100, 10, '2027', user.uid);
assert.equal(criada.sucesso, true, criada.mensagem);
assert.equal((await criarMensalidadesLote('a1', 'r1', ['03'], 100, 10, '2027', user.uid)).sucesso, false);
const opMaterial = '00000000-0000-4000-8000-000000000001';
const opOutro = '00000000-0000-4000-8000-000000000002';
assert.equal((await criarMateriaisLote('a1', 'r1', ['03'], 50, 10, '2027', user.uid, 'Livro', opMaterial, 'Livro de atividades')).sucesso, true);
assert.equal((await criarMateriaisLote('a1', 'r1', ['03'], 50, 10, '2027', user.uid, 'Livro', opMaterial, 'Livro de atividades')).sucesso, true);
assert.equal((await criarMateriaisLote('a1', 'r1', ['03'], 75, 10, '2027', user.uid, 'Apostila', opOutro)).sucesso, true);
assert.equal((await criarMateriaisLote('a1', 'r1', ['03'], 75, 10, '2027', user.uid, 'Outro', opMaterial)).sucesso, false);
assert.equal((await getDoc(doc(db, 'despesas', `material_${opMaterial}_2027-03`))).data().titulo, 'Livro');
assert.equal((await getDoc(doc(db, 'despesas', `material_${opMaterial}_2027-03`))).data().observacoes, 'Livro de atividades');
assert.equal((await criarMateriaisLote('a1', 'r1', ['03'], 50, 10, '2027', user.uid, 'Livro', opMaterial, 'x'.repeat(151))).sucesso, false);
assert.equal((await criarMateriaisLote('a1', 'r1', ['03'], 50, 10, '2027', user.uid, 'Livro', opMaterial, 'Outra observacao')).sucesso, false);
assert.equal((await getDoc(doc(db, 'despesas', `material_${opOutro}_2027-03`))).data().titulo, 'Apostila');
const concorrentes = await Promise.all([
  criarMensalidadesLote('a2', 'r1', ['03'], 100, 10, '2027', user.uid),
  criarMensalidadesLote('a2', 'r1', ['03'], 100, 10, '2027', user.uid),
]);
assert.equal(concorrentes.filter(r => r.sucesso).length, 1);
assert.equal((await registrarPagamento('mensalidade_a2_2027-03', 100, 'link', new Date('2026-01-01T15:00:00Z'), '', user.uid)).sucesso, true);
const id = 'mensalidade_a1_2027-03';
assert.equal((await registrarPagamento(id, 40, 'pix', new Date('2026-01-01T15:00:00Z'), '', user.uid)).sucesso, true);
assert.equal((await getDoc(doc(db, 'despesas', id))).data().valorPago, 40);
const historico = await getDocs(collection(db, 'historicoPagamentos'));
assert.equal(historico.size, 2);
const pagamentoId = historico.docs.find(d => d.data().despesaId === id).id;
localStorage.setItem(`pagamento-pendente:${user.uid}:${id}`, JSON.stringify({ id: pagamentoId, assinatura: JSON.stringify([4000, 'pix', '2026-01-01', '']) }));
assert.equal((await registrarPagamento(id, 40, 'pix', new Date('2026-01-01T15:00:00Z'), '', user.uid)).sucesso, true);
assert.equal((await getDoc(doc(db, 'despesas', id))).data().valorPago, 40);
assert.equal((await registrarPagamento(id, 61, 'pix', new Date('2026-01-01T15:00:00Z'), '', user.uid)).sucesso, false);
assert.equal((await excluirDespesa(id, user.uid, 'teste')).sucesso, false);
await assert.rejects(updateDoc(doc(db, 'despesas', id), { valorPago: 100, status: 'pago' }));
await assert.rejects(deleteDoc(doc(db, 'despesas', id)));
await assert.rejects(setDoc(doc(db, 'historicoPagamentos', 'falso'), { despesaId: id, valor: 60, registradoPor: user.uid }));
assert.equal((await estornarPagamento(id, pagamentoId, 'Correção', user.uid)).sucesso, true);
assert.equal((await getDoc(doc(db, 'despesas', id))).data().valorPago, 0);
assert.equal((await estornarPagamento(id, pagamentoId, 'Repetição', user.uid)).sucesso, false);
assert.equal((await excluirDespesa(id, user.uid, 'Cancelamento de teste')).sucesso, true);
await signOut(auth);
await assert.rejects(getDoc(doc(db, 'despesas', id)));
const funcionario = (await signInAnonymously(auth)).user;
await seed(`usuarios/${funcionario.uid}`, { role: str('funcionario'), ativo: { booleanValue: true } });
await assert.rejects(updateDoc(doc(db, 'historicoPagamentos', pagamentoId), { motivoEstorno: 'alterado' }));
console.log('Emulador: duplicidade, pagamento, repetição, estorno, cancelamento e bloqueios aprovados.');
process.exit(0);
