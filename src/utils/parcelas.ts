import type { Aluno, Despesa, Responsavel } from '../types';
import { inconsistenciaFinanceira, saldoCentavos } from './financeiro.ts';

export function aceitaBaixa<T extends Despesa>(d: T): d is T & { id: string } {
  return !!d.id && !d.excluido && d.status !== 'cancelado' && d.status !== 'pago'
    && !inconsistenciaFinanceira(d) && saldoCentavos(d) > 0;
}

export type Cobranca = Despesa & { aluno?: Aluno; responsavel?: Responsavel };

export function parcelasSelecionadas<T extends Despesa>(despesas: T[], ids: string[]) {
  const porId = new Map(despesas.filter(d => d.id && !d.excluido && d.status !== 'cancelado').map(d => [d.id!, d]));
  return ids.flatMap(id => porId.get(id) ?? []);
}
