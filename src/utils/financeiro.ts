import type { Despesa } from '../types';

const formatoDia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
export const dataSaoPaulo = (data: Date) => formatoDia.format(data);
export const centavos = (valor: number) => Math.round(valor * 100);
export const pagoCentavos = (despesa: Despesa) => centavos(despesa.valorPago ?? (despesa.status === 'pago' ? despesa.valor : 0));
export const saldoCentavos = (despesa: Despesa) => Math.max(0, centavos(despesa.valor) - pagoCentavos(despesa));
export function inconsistenciaFinanceira(despesa: Despesa): boolean {
  const total = centavos(despesa.valor);
  const pago = pagoCentavos(despesa);
  return !Number.isSafeInteger(total) || !Number.isSafeInteger(pago) || total <= 0 || pago < 0 || pago > total || (despesa.status === 'pago' && despesa.valorPago != null && pago !== total);
}
export const vencida = (despesa: Despesa, hoje = new Date()) => saldoCentavos(despesa) > 0 && dataSaoPaulo(despesa.dataVencimento) < dataSaoPaulo(hoje);
export function situacaoFinanceira(despesa: Despesa, hoje = new Date()): 'cancelado' | 'pago' | 'parcial' | 'atrasado' | 'pendente' {
  if (despesa.status === 'cancelado') return 'cancelado';
  if (saldoCentavos(despesa) === 0) return 'pago';
  if (pagoCentavos(despesa) > 0) return 'parcial';
  return vencida(despesa, hoje) ? 'atrasado' : 'pendente';
}

const formatoMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });

export function nomePeriodo(periodo: string) {
  const mes = formatoMes.format(new Date(periodo + '-01T00:00:00Z'));
  return mes[0].toUpperCase() + mes.slice(1) + '/' + periodo.slice(0, 4);
}

/** Mantém o recebido, inclusive em registros antigos sem valorPago explícito. */
export function situacaoAposEdicao(atual: Despesa, novoValorCentavos: number) {
  const recebido = pagoCentavos(atual);
  if (novoValorCentavos === centavos(atual.valor)) return {};
  return {
    status: novoValorCentavos === recebido ? 'pago' : 'pendente',
    ...(atual.status === 'pago' && atual.valorPago == null ? { valorPago: recebido / 100 } : {}),
  };
}
