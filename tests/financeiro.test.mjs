import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dataSaoPaulo, inconsistenciaFinanceira, pagoCentavos, saldoCentavos, situacaoFinanceira, vencida } from '../src/utils/financeiro.ts';

const cobranca = (campos = {}) => ({ valor: 100, status: 'pendente', dataVencimento: new Date('2027-03-10T15:00:00Z'), ...campos });
const hoje = new Date('2027-03-10T23:30:00Z');

test('vencimento considera o dia civil em São Paulo', () => {
  assert.equal(dataSaoPaulo(new Date('2027-03-11T02:00:00Z')), '2027-03-10');
  assert.equal(situacaoFinanceira(cobranca(), hoje), 'pendente');
  assert.equal(situacaoFinanceira(cobranca(), new Date('2027-03-11T03:00:00Z')), 'atrasado');
});
test('pagamento parcial mantém saldo e indica vencimento separadamente', () => {
  const d = cobranca({ valorPago: 37.25 });
  assert.equal(pagoCentavos(d), 3725);
  assert.equal(saldoCentavos(d), 6275);
  assert.equal(situacaoFinanceira(d, new Date('2027-03-11T15:00:00Z')), 'parcial');
  assert.equal(vencida(d, new Date('2027-03-11T15:00:00Z')), true);
});
test('registros antigos quitados e cobranças canceladas conservam sua situação', () => {
  assert.equal(situacaoFinanceira(cobranca({ status: 'pago' }), hoje), 'pago');
  assert.equal(saldoCentavos(cobranca({ status: 'pago' })), 0);
  assert.equal(situacaoFinanceira(cobranca({ status: 'cancelado' }), hoje), 'cancelado');
});
test('valores incompatíveis exigem revisão', () => {
  assert.equal(inconsistenciaFinanceira(cobranca({ valorPago: 101 })), true);
  assert.equal(inconsistenciaFinanceira(cobranca({ status: 'pago', valorPago: 50 })), true);
  assert.equal(inconsistenciaFinanceira(cobranca({ status: 'pago' })), false);
});
