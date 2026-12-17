import test from 'node:test';
import assert from 'node:assert/strict';
import { aceitaBaixa, parcelasSelecionadas } from '../src/utils/parcelas.ts';
import { nomePeriodo, saldoCentavos } from '../src/utils/financeiro.ts';

const dados = Array.from({length: 120}, (_, i) => ({
  id: String(i), alunoId: String(Math.floor(i / 12)), responsavelId: String(Math.floor(i / 24)),
  dataVencimento: new Date(Date.UTC(2026, i % 12, 10)), valor: 100,
  boletoEmitido: i % 2 === 0, status: 'pendente'
}));

test('mantém alunos marcados em pesquisas e páginas distintas, na ordem da seleção', () => {
  const selecionadas = [dados[112].id, dados[0].id, dados[35].id];
  const lote = parcelasSelecionadas(dados, selecionadas);
  assert.deepEqual(lote.map(d => d.id), selecionadas);
  assert.equal(new Set(lote.map(d => d.alunoId)).size, 3);
});

test('remove cobranças canceladas, excluídas ou inexistentes e preserva quitadas para edição', () => {
  const lista = [{...dados[0],status:'cancelado'}, {...dados[1],excluido:true}, {...dados[2],status:'pago'}, {...dados[3],valorPago:45.75}];
  const lote = parcelasSelecionadas(lista, ['0','1','2','3','4']);
  assert.deepEqual(lote.map(d => d.id), ['2','3']);
  assert.deepEqual(lote.filter(aceitaBaixa).map(saldoCentavos), [5425]);
});

test('distingue meses iguais de anos diferentes', () => {
  assert.equal(nomePeriodo('2026-01'), 'Janeiro/2026');
  assert.equal(nomePeriodo('2027-01'), 'Janeiro/2027');
});
