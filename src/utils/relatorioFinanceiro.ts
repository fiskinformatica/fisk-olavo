import type { Despesa, HistoricoPagamento, MetodoPagamento } from '../types';
import { centavos, dataSaoPaulo, inconsistenciaFinanceira, saldoCentavos } from './financeiro';
import { dataCivilParaCampo } from './dataCivil';
import { tituloCobranca } from './camposEdicao';

export type Modo = 'Dia' | 'Mês' | 'Ano' | 'Intervalo';
export type Visao = 'Resumo' | 'A receber' | 'Recebido';
export type Movimento = {
  id: string;
  despesaId: string;
  dia: string;
  origem: Exclude<Visao, 'Resumo'>;
  aluno: string;
  responsavel: string;
  titulo: string;
  detalhe: string;
  valor: number;
};

export function limites(modo: Modo, data: string, inicio: string, fim: string) {
  if (modo === 'Intervalo') return { inicio, fim };
  const ano = data.slice(0, 4);
  if (modo === 'Ano') return { inicio: ano + '-01-01', fim: ano + '-12-31' };
  if (modo === 'Mês') {
    const ultimo = new Date(Date.UTC(Number(ano), Number(data.slice(5, 7)), 0));
    return { inicio: data.slice(0, 7) + '-01', fim: ultimo.toISOString().slice(0, 10) };
  }
  return { inicio: data, fim: data };
}

const metodos: Record<MetodoPagamento, string> = {
  boleto: 'Boleto', cartao_credito: 'Cartão de crédito', cartao_debito: 'Cartão de débito',
  dinheiro: 'Dinheiro', link: 'Link', outros: 'Outros', pix: 'PIX', transferencia: 'Transferência',
};

export function movimentosFinanceiros(despesas: Despesa[], pagamentos: HistoricoPagamento[],
  alunos: Map<string, string>, responsaveis: Map<string, string>, hoje: string) {
  const movimentos: Movimento[] = [];
  const cadastro = new Map(despesas.map(d => [d.id, d]));
  const identificar = (d?: Despesa) => ({
    aluno: d && alunos.get(d.alunoId) || '—',
    responsavel: d && responsaveis.get(d.responsavelId) || '—',
    titulo: d ? tituloCobranca(d) : 'Cobrança sem cadastro',
  });
  for (const d of despesas) {
    if (!d.id || d.excluido || d.status === 'cancelado' || !d.dataVencimento || inconsistenciaFinanceira(d)) continue;
    const valor = saldoCentavos(d);
    if (!valor) continue;
    const dia = dataCivilParaCampo(d.dataVencimento);
    movimentos.push({ ...identificar(d), id: 'c-' + d.id, despesaId: d.id, dia, origem: 'A receber',
      valor, detalhe: dia < hoje ? 'Vencido' : dia === hoje ? 'Vence hoje' : 'A vencer' });
  }
  for (const p of pagamentos) {
    if (p.estornadoEm || !p.dataPagamento || !Number.isFinite(p.valor) || p.valor <= 0) continue;
    const despesa = cadastro.get(p.despesaId);
    movimentos.push({ ...identificar(despesa), id: 'p-' + p.id, despesaId: p.despesaId,
      dia: dataSaoPaulo(p.dataPagamento), origem: 'Recebido', valor: centavos(p.valor),
      detalhe: metodos[p.metodoPagamento] || 'Não informado' });
  }
  return movimentos;
}

export function resumir(movimentos: Movimento[], porMes: boolean) {
  const grupos = new Map<string, { periodo: string; aberto: number; recebido: number }>();
  for (const item of movimentos) {
    const periodo = porMes ? item.dia.slice(0, 7) : item.dia;
    const grupo = grupos.get(periodo) ?? { periodo, aberto: 0, recebido: 0 };
    if (item.origem === 'Recebido') grupo.recebido += item.valor;
    else grupo.aberto += item.valor;
    grupos.set(periodo, grupo);
  }
  return [...grupos.values()];
}

export const dataCurta = (dia: string) => dia.split('-').reverse().join('/');
