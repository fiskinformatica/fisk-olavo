import { useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Dialog } from './ui/Dialog';

type Busca = {
  busca: string;
  buscar: (valor: string) => void;
  placeholder: string;
};

const botao = 'inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-3 text-sm font-medium text-stone-700 hover:bg-stone-50';

export function BarraBusca({ busca, buscar, placeholder, ativos = 0, abrir, limpar }: Busca & {
  ativos?: number;
  abrir?: () => void;
  limpar?: () => void;
}) {
  return <div className="flex flex-wrap items-center gap-2">
    <div className="relative w-full sm:w-auto sm:min-w-48 sm:flex-1">
      <Search aria-hidden="true" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
      <input type="search" aria-label={placeholder} placeholder={placeholder} value={busca}
        onChange={e => buscar(e.target.value)} className="h-11 w-full rounded-xl py-2 pr-3 text-sm" style={{ paddingLeft: '2.5rem' }} />
    </div>
    {abrir && <div className="flex flex-1 items-center gap-2 sm:flex-none">
      <button type="button" aria-haspopup="dialog" className={botao + ' flex-1 whitespace-nowrap'} onClick={abrir}>
        <SlidersHorizontal size={16} />Filtros avançados
        {ativos > 0 && <span className="rounded-full bg-fisk-600 px-1.5 text-xs text-white">{ativos}</span>}
      </button>
      {ativos > 0 && <button type="button" title="Limpar filtros" aria-label="Limpar filtros" className={botao} onClick={limpar}><X size={16} /></button>}
    </div>}
  </div>;
}

export function BuscaComFiltro({ valor, aplicar, opcoes, rotulo = 'Situação', ...busca }: Busca & {
  valor: string;
  aplicar: (valor: string) => void;
  opcoes: Record<string, string>;
  rotulo?: string;
}) {
  const [rascunho, setRascunho] = useState<string | null>(null);
  return <>
    <BarraBusca {...busca} ativos={valor === 'todos' ? 0 : 1} abrir={() => setRascunho(valor)} limpar={() => aplicar('todos')} />
    {rascunho !== null && <Dialog titulo="Filtros avançados" onClose={() => setRascunho(null)} largura="max-w-md">
      <form onSubmit={e => { e.preventDefault(); aplicar(rascunho); setRascunho(null); }}>
        <label className="block text-sm font-medium text-stone-700">{rotulo}
          <select className="mt-1.5 block h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm font-normal" value={rascunho} onChange={e => setRascunho(e.target.value)}>
            <option value="todos">Todos</option>
            {Object.entries(opcoes).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </select>
        </label>
        <div className="mt-5 flex items-center justify-between border-t border-stone-200 pt-4">
          <button type="button" className="text-sm font-medium text-stone-600 hover:underline" onClick={() => setRascunho('todos')}>Limpar filtros</button>
          <button type="submit" className="rounded-xl bg-fisk-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-fisk-700">Aplicar filtros</button>
        </div>
      </form>
    </Dialog>}
  </>;
}
