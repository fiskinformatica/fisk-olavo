export function PaginacaoFirestore({ pagina, quantidade, temProxima, anterior, proxima }: { pagina: number; quantidade: number; temProxima: boolean; anterior: () => void; proxima: () => void }) {
  return <nav aria-label="Paginação" className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 px-5 py-4 text-sm text-stone-500">
    <span>{quantidade} registro(s) nesta página</span>
    <div className="flex items-center gap-3"><button type="button" disabled={pagina === 0} onClick={anterior} className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40">Anterior</button><span className="text-xs">Página {pagina + 1}</span><button type="button" disabled={!temProxima} onClick={proxima} className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40">Próxima</button></div>
  </nav>;
}
