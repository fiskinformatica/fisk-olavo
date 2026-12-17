import { useState } from 'react';
import { BarraBusca } from './BarraBusca';
import { nomePeriodo } from '../utils/financeiro';
import { Dialog } from './ui/Dialog';

type Grupo = 'nenhum' | 'aluno' | 'mes' | 'responsavel';
export const filtrosIniciais = {
  filtroStatus: 'todos', filtroNota: 'todos', filtroBoleto: 'todos', categoria: '',
  agruparPor: 'nenhum' as Grupo, modoFiltroData: 'mes' as 'mes' | 'intervalo',
  filtroMes: '', vencimentoInicio: '', vencimentoFim: '',
};
type Filtros = typeof filtrosIniciais;
type Props = {
  busca: string;
  buscar: (texto: string) => void;
  filtros: Filtros;
  aplicar: (filtros: Filtros) => void;
  meses: string[];
  material: boolean;
};

const campo = 'mt-1.5 block h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm font-normal text-stone-900 focus:border-fisk-600 focus:outline-none';

export function FiltrosCobrancas({ busca, buscar, filtros, aplicar, meses, material }: Props) {
  const [aberto, setAberto] = useState(false);
  const [rascunho, setRascunho] = useState(filtros);
  const mudar = (dados: Partial<Filtros>) => setRascunho(atual => ({ ...atual, ...dados }));
  const ativos = [filtros.filtroStatus !== 'todos', filtros.filtroNota !== 'todos', filtros.filtroBoleto !== 'todos',
    filtros.categoria, filtros.agruparPor !== 'nenhum', filtros.filtroMes || filtros.vencimentoInicio || filtros.vencimentoFim].filter(Boolean).length;
  const intervalo = rascunho.modoFiltroData === 'intervalo';
  const invalido = intervalo && rascunho.vencimentoInicio && rascunho.vencimentoFim && rascunho.vencimentoInicio > rascunho.vencimentoFim;

  return <section aria-label="Filtros de cobranças">
    <BarraBusca busca={busca} buscar={buscar} placeholder="Buscar por aluno ou responsável" ativos={ativos}
      abrir={() => { setRascunho(filtros); setAberto(true); }} limpar={() => aplicar(filtrosIniciais)} />
    {aberto && <Dialog titulo="Filtros avançados" onClose={() => setAberto(false)} largura="max-w-xl">
      <form onSubmit={e => { e.preventDefault(); if (!invalido) { aplicar(rascunho); setAberto(false); } }}>
        <div className="grid gap-4 text-sm font-medium text-stone-700 sm:grid-cols-2">
          <label>Situação<select className={campo} value={rascunho.filtroStatus} onChange={e => mudar({ filtroStatus: e.target.value })}>
            <option value="todos">Todas</option><option value="cancelado">Cancelado</option><option value="pago">Pago</option><option value="parcial">Parcial</option><option value="pendente">Pendente</option><option value="atrasado">Vencido</option>
          </select></label>
          <label>Agrupar por<select className={campo} value={rascunho.agruparPor} onChange={e => mudar({ agruparPor: e.target.value as Grupo })}>
            <option value="nenhum">Sem agrupamento</option><option value="aluno">Aluno</option><option value="mes">Mês</option><option value="responsavel">Responsável</option>
          </select></label>
          {!material && <label>Categoria<select className={campo} value={rascunho.categoria} onChange={e => mudar({ categoria: e.target.value })}>
            <option value="">Todas</option><option value="adesao">Adesão</option><option value="mensalidade">Mensalidade</option><option value="outra">Outra</option>
          </select></label>}
          <label>Nota fiscal<select className={campo} value={rascunho.filtroNota} onChange={e => mudar({ filtroNota: e.target.value })}>
            <option value="todos">Todas</option><option value="sim">Emitida</option><option value="nao">Não emitida</option>
          </select></label>
          {!material && <label>Boleto<select className={campo} value={rascunho.filtroBoleto} onChange={e => mudar({ filtroBoleto: e.target.value })}>
            <option value="todos">Todos</option><option value="sim">Emitido</option><option value="nao">Não emitido</option>
          </select></label>}
          <label>Vencimento<select className={campo} value={intervalo ? 'intervalo' : rascunho.filtroMes} onChange={e => mudar(e.target.value === 'intervalo'
            ? { modoFiltroData: 'intervalo', filtroMes: '' }
            : { modoFiltroData: 'mes', filtroMes: e.target.value, vencimentoInicio: '', vencimentoFim: '' })}>
            <option value="">Todos os meses</option><option value="intervalo">Intervalo de datas</option>
            {meses.map(m => <option key={m} value={m}>{nomePeriodo(m)}</option>)}
          </select></label>
          {intervalo && <>
            <label>Data inicial<input type="date" className={campo} value={rascunho.vencimentoInicio} onChange={e => mudar({ vencimentoInicio: e.target.value })} /></label>
            <label>Data final<input type="date" className={campo} value={rascunho.vencimentoFim} onChange={e => mudar({ vencimentoFim: e.target.value })} /></label>
            {invalido && <p className="text-fisk-600 sm:col-span-2" role="alert">A data inicial deve ser anterior ou igual à final.</p>}
          </>}
        </div>
        <div className="mt-5 flex items-center justify-between border-t border-stone-200 pt-4">
          <button type="button" className="text-sm font-medium text-stone-600 hover:underline" onClick={() => setRascunho(filtrosIniciais)}>Limpar filtros</button>
          <button type="submit" disabled={!!invalido} className="rounded-xl bg-fisk-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-fisk-700 disabled:opacity-50">Aplicar filtros</button>
        </div>
      </form>
    </Dialog>}
  </section>;
}
