import { useEffect, useState } from 'react';

export function usePaginacao<T>(itens: T[], filtros: string) {
  const [pagina, setPagina] = useState(0);
  useEffect(() => { setPagina(0); }, [filtros]);
  const totalPaginas = Math.max(1, Math.ceil(itens.length / 12));
  const paginaAtual = Math.min(pagina, totalPaginas - 1);
  return { itensPagina: itens.slice(paginaAtual * 12, paginaAtual * 12 + 12), pagina: paginaAtual, totalPaginas, setPagina };
}

export function Paginacao({ pagina, totalPaginas, total, onChange }: { pagina: number; totalPaginas: number; total: number; onChange: (pagina: number) => void }) {
  if (!total) return null;
  return <nav aria-label="Paginação" className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 px-5 py-4 text-sm text-stone-500">
    <span>{pagina * 12 + 1}–{Math.min((pagina + 1) * 12, total)} de {total}</span>
    <div className="flex items-center gap-3"><button type="button" disabled={pagina === 0} onClick={() => onChange(pagina - 1)} className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40">Anterior</button><span className="text-xs">Página {pagina + 1} de {totalPaginas}</span><button type="button" disabled={pagina + 1 >= totalPaginas} onClick={() => onChange(pagina + 1)} className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40">Próxima</button></div>
  </nav>;
}
