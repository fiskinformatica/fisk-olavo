import type { Despesa } from '../types';
import { dataCivilParaCampo } from './dataCivil.ts';

export function tituloCobranca(d: Despesa) {
  return d.titulo || (d.tipo === 'material' ? 'Material didático' : d.tipo === 'mensalidade' ? 'Mensalidade' : d.tipo === 'adesao' ? 'Adesão' : 'Cobrança');
}

// undefined indica dados diferentes. Uma string vazia é um campo comum sem conteúdo.
export function camposComuns(despesas: Despesa[]) {
  function comum(ler: (d: Despesa) => string) {
    if (!despesas.length) return undefined;
    const primeiro = ler(despesas[0]);
    return despesas.every(d => ler(d) === primeiro) ? primeiro : undefined;
  }
  return {
    ano: comum(d => d.anoLetivo || dataCivilParaCampo(d.dataVencimento).slice(0, 4)),
    titulo: comum(tituloCobranca),
    valor: comum(d => d.valor.toFixed(2)),
    observacoes: comum(d => d.observacoes || ''),
    vencimento: comum(d => dataCivilParaCampo(d.dataVencimento)),
  };
}

export type Rascunho = Partial<ReturnType<typeof camposComuns>>;

export function preencherEdicao(despesas: Despesa[], edicao: Rascunho) {
  const primeira = camposComuns(despesas.slice(0, 1));
  return {
    ano: edicao.ano ?? primeira.ano ?? '',
    titulo: edicao.titulo ?? primeira.titulo ?? '',
    valor: edicao.valor ?? primeira.valor ?? '',
    vencimento: edicao.vencimento ?? primeira.vencimento ?? '',
    observacoes: edicao.observacoes ?? primeira.observacoes ?? '',
  };
}

export function alteracoesEdicao(atuais: ReturnType<typeof camposComuns>, edicao: Rascunho, meses: number, limpar: boolean) {
  const mudou = (campo: keyof Rascunho) => edicao[campo] !== undefined && edicao[campo] !== atuais[campo];
  return {
    meses,
    anoLetivo: mudou('ano') ? edicao.ano || undefined : undefined,
    titulo: mudou('titulo') ? edicao.titulo?.trim() || undefined : undefined,
    valor: edicao.valor && Number(edicao.valor) !== Number(atuais.valor) ? Number(edicao.valor) : undefined,
    observacoes: limpar ? '' : mudou('observacoes') ? edicao.observacoes?.trim() : undefined,
    dataFixa: !meses && mudou('vencimento') ? edicao.vencimento || undefined : undefined,
  };
}
