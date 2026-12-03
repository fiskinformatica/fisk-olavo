import { useEffect, useState } from 'react';
import { Layout } from '../components/Layout';
import { calcularEstatisticasFinanceiras } from '../services/pagamentosService';

export function DashboardFinanceiro() {
  const dataAtual = new Date();
  const anoAtual = dataAtual.getFullYear().toString();
  const mesAtual = (dataAtual.getMonth() + 1).toString().padStart(2, '0');

  const [stats, setStats] = useState({
    totalRecebido: 0,
    totalPendente: 0,
    totalVencido: 0,
    quantidadePagas: 0,
    quantidadePendentes: 0,
    quantidadeVencidas: 0,
  });
  const [filtroAnoLetivo, setFiltroAnoLetivo] = useState(anoAtual);
  const [filtroMes, setFiltroMes] = useState(mesAtual);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, [filtroAnoLetivo, filtroMes]);

  const loadStats = async () => {
    setLoading(true);
    try {
      const estatisticas = await calcularEstatisticasFinanceiras(
        filtroMes || undefined,
        filtroAnoLetivo
      );
      setStats(estatisticas);
    } catch (error) {
      console.error('Erro ao carregar estatísticas:', error);
    } finally {
      setLoading(false);
    }
  };

  const meses = [
    { valor: '', label: 'Todos os meses' },
    { valor: '01', label: 'Janeiro' },
    { valor: '02', label: 'Fevereiro' },
    { valor: '03', label: 'Março' },
    { valor: '04', label: 'Abril' },
    { valor: '05', label: 'Maio' },
    { valor: '06', label: 'Junho' },
    { valor: '07', label: 'Julho' },
    { valor: '08', label: 'Agosto' },
    { valor: '09', label: 'Setembro' },
    { valor: '10', label: 'Outubro' },
    { valor: '11', label: 'Novembro' },
    { valor: '12', label: 'Dezembro' },
  ];

  return (
    <Layout>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-neutral-900">Financeiro</h1>
        <p className="text-neutral-600 mt-1">Resumo financeiro do programa</p>
      </div>

      {/* Filtros */}
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:w-96">
        <div>
          <label htmlFor="filtro-ano" className="mb-1.5 block text-xs font-semibold text-stone-500">Ano</label>
          <select
            id="filtro-ano"
            value={filtroAnoLetivo}
            onChange={(e) => setFiltroAnoLetivo(e.target.value)}
            className="h-11 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 text-sm text-stone-800 outline-none transition focus:border-fisk-600 focus:bg-white focus:ring-4 focus:ring-fisk-600/10"
          >
            {Array.from({ length: 11 }, (_, i) => new Date().getFullYear() - 5 + i).map(ano => (
              <option key={ano} value={ano}>{ano}</option>
            ))}
          </select>
        </div>
        
        <div>
          <label htmlFor="filtro-mes" className="mb-1.5 block text-xs font-semibold text-stone-500">Mês</label>
          <select
            id="filtro-mes"
            value={filtroMes}
            onChange={(e) => setFiltroMes(e.target.value)}
            className="h-11 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 text-sm text-stone-800 outline-none transition focus:border-fisk-600 focus:bg-white focus:ring-4 focus:ring-fisk-600/10"
          >
            {meses.map(mes => (
              <option key={mes.valor} value={mes.valor}>{mes.label}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-fisk-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* Cards principais */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white border border-neutral-200 rounded-lg p-4">
              <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">Recebido</p>
              <p className="text-2xl font-bold text-neutral-900 mt-2">
                R$ {stats.totalRecebido.toFixed(2)}
              </p>
              <p className="text-xs text-neutral-500 mt-1">
                {stats.quantidadePagas} {stats.quantidadePagas === 1 ? 'despesa' : 'despesas'}
              </p>
            </div>

            <div className="bg-white border border-neutral-200 rounded-lg p-4">
              <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">Pendente</p>
              <p className="text-2xl font-bold text-neutral-900 mt-2">
                R$ {stats.totalPendente.toFixed(2)}
              </p>
              <p className="text-xs text-neutral-500 mt-1">
                {stats.quantidadePendentes} {stats.quantidadePendentes === 1 ? 'despesa' : 'despesas'}
              </p>
            </div>

            <div className="bg-white border border-neutral-200 rounded-lg p-4">
              <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">Atrasado</p>
              <p className="text-2xl font-bold text-neutral-900 mt-2">
                R$ {stats.totalVencido.toFixed(2)}
              </p>
              <p className="text-xs text-neutral-500 mt-1">
                {stats.quantidadeVencidas} {stats.quantidadeVencidas === 1 ? 'despesa' : 'despesas'}
              </p>
            </div>
          </div>

          {/* Resumo */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div className="bg-white border border-neutral-200 rounded-lg p-4">
              <h2 className="text-sm font-medium text-neutral-900 mb-3">Resumo</h2>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-neutral-600">Total de despesas</span>
                  <span className="font-medium text-neutral-900">
                    {stats.quantidadePagas + stats.quantidadePendentes + stats.quantidadeVencidas}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-neutral-600">Valor esperado</span>
                  <span className="font-medium text-neutral-900">
                    R$ {(stats.totalRecebido + stats.totalPendente).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-sm pt-2 border-t border-neutral-200">
                  <span className="text-neutral-600">Taxa de recebimento</span>
                  <span className="font-medium text-fisk-600">
                    {((stats.totalRecebido / (stats.totalRecebido + stats.totalPendente)) * 100 || 0).toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-lg p-4">
              <h2 className="text-sm font-medium text-neutral-900 mb-3">Por Status</h2>
              <div className="space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                    <span className="text-neutral-600">Pagas</span>
                  </div>
                  <span className="font-medium text-neutral-900">
                    R$ {stats.totalRecebido.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-yellow-500" />
                    <span className="text-neutral-600">Pendentes</span>
                  </div>
                  <span className="font-medium text-neutral-900">
                    R$ {stats.totalPendente.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-red-500" />
                    <span className="text-neutral-600">Atrasadas</span>
                  </div>
                  <span className="font-medium text-neutral-900">
                    R$ {stats.totalVencido.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Ações */}
          <div className="bg-white border border-neutral-200 rounded-lg p-4">
            <a
              href="/financeiro/despesas"
              className="flex items-center justify-between p-3 hover:bg-neutral-50 rounded-md transition-colors"
            >
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                <span className="text-sm font-medium text-neutral-900">Ver todas as despesas</span>
              </div>
              <svg className="w-5 h-5 text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </a>
          </div>
        </>
      )}
    </Layout>
  );
}
