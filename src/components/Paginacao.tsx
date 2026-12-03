import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginacaoProps {
  paginaAtual: number;
  totalPaginas: number;
  itensPorPagina: number;
  totalItens: number;
  onMudarPagina: (pagina: number) => void;
  onMudarItensPorPagina?: (quantidade: number) => void;
}

export function Paginacao({
  paginaAtual,
  totalPaginas,
  itensPorPagina,
  totalItens,
  onMudarPagina,
  onMudarItensPorPagina,
}: PaginacaoProps) {
  const inicio = totalItens === 0 ? 0 : (paginaAtual - 1) * itensPorPagina + 1;
  const fim = Math.min(paginaAtual * itensPorPagina, totalItens);

  const gerarNumerosPaginas = () => {
    const paginas: (number | string)[] = [];
    const maxBotoes = 7;

    if (totalPaginas <= maxBotoes) {
      for (let i = 1; i <= totalPaginas; i++) {
        paginas.push(i);
      }
    } else {
      paginas.push(1);

      if (paginaAtual > 3) {
        paginas.push('...');
      }

      const inicioPaginas = Math.max(2, paginaAtual - 1);
      const fimPaginas = Math.min(totalPaginas - 1, paginaAtual + 1);

      for (let i = inicioPaginas; i <= fimPaginas; i++) {
        paginas.push(i);
      }

      if (paginaAtual < totalPaginas - 2) {
        paginas.push('...');
      }

      paginas.push(totalPaginas);
    }

    return paginas;
  };

  if (totalPaginas <= 1 && !onMudarItensPorPagina) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-stone-200 bg-white px-5 py-4">
      <div className="flex items-center gap-4">
        <p className="text-sm text-stone-600">
          Mostrando <span className="font-medium text-stone-900">{inicio}</span> a{' '}
          <span className="font-medium text-stone-900">{fim}</span> de{' '}
          <span className="font-medium text-stone-900">{totalItens}</span> resultados
        </p>

        {onMudarItensPorPagina && (
          <div className="flex items-center gap-2">
            <label htmlFor="itens-por-pagina" className="text-sm text-stone-600">
              Por página:
            </label>
            <select
              id="itens-por-pagina"
              value={itensPorPagina}
              onChange={(e) => onMudarItensPorPagina(Number(e.target.value))}
              className="rounded-lg border border-stone-200 bg-stone-50/70 px-2 py-1 text-sm text-stone-800 outline-none transition focus:border-fisk-600 focus:bg-white focus:ring-2 focus:ring-fisk-600/10"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        )}
      </div>

      <nav className="flex items-center gap-1" aria-label="Paginação">
        <button
          onClick={() => onMudarPagina(paginaAtual - 1)}
          disabled={paginaAtual === 1}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
          aria-label="Página anterior"
        >
          <ChevronLeft size={16} />
        </button>

        {gerarNumerosPaginas().map((pagina, index) =>
          pagina === '...' ? (
            <span key={`ellipsis-${index}`} className="inline-flex h-9 w-9 items-center justify-center text-sm text-stone-400">
              ...
            </span>
          ) : (
            <button
              key={pagina}
              onClick={() => onMudarPagina(pagina as number)}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border text-sm font-medium transition ${
                paginaAtual === pagina
                  ? 'border-fisk-600 bg-fisk-600 text-white'
                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
              }`}
              aria-label={`Página ${pagina}`}
              aria-current={paginaAtual === pagina ? 'page' : undefined}
            >
              {pagina}
            </button>
          )
        )}

        <button
          onClick={() => onMudarPagina(paginaAtual + 1)}
          disabled={paginaAtual === totalPaginas}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
          aria-label="Próxima página"
        >
          <ChevronRight size={16} />
        </button>
      </nav>
    </div>
  );
}
