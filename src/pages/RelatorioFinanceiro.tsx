import { DataNascimento } from '../components/DataNascimento';
import { useEffect, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { Layout } from '../components/Layout';
import { db } from '../lib/firebase';
import { Despesa, HistoricoPagamento } from '../types';
import { dataSaoPaulo, saldoCentavos } from '../utils/financeiro';

export function RelatorioFinanceiro() {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const [inicio, setInicio] = useState(hoje.slice(0, 8) + '01');
  const [fim, setFim] = useState(hoje);
  const [despesas, setDespesas] = useState<Despesa[]>([]);
  const [pagamentos, setPagamentos] = useState<HistoricoPagamento[]>([]);
  const [erro, setErro] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => { Promise.all([getDocs(collection(db, 'despesas')), getDocs(collection(db, 'historicoPagamentos'))]).then(([ds, ps]) => {
    setDespesas(ds.docs.map(d => ({ ...d.data(), id: d.id, dataVencimento: d.data().dataVencimento?.toDate() } as Despesa)).filter(d => !d.excluido && d.status !== 'cancelado' && d.dataVencimento));
    setPagamentos(ps.docs.map(d => ({ ...d.data(), id: d.id, dataPagamento: d.data().dataPagamento?.toDate() } as HistoricoPagamento)).filter(p => !p.estornadoEm && p.dataPagamento));
  }).catch(() => setErro('Não foi possível carregar o relatório.')).finally(() => setLoading(false)); }, []);
  const noPeriodo = (data: Date) => { const dia = dataSaoPaulo(data); return (!inicio || dia >= inicio) && (!fim || dia <= fim); };
  const receber = despesas.filter(d => noPeriodo(d.dataVencimento) && saldoCentavos(d) > 0);
  const recebidos = pagamentos.filter(p => noPeriodo(p.dataPagamento));
  const totalReceber = receber.reduce((s, d) => s + saldoCentavos(d), 0) / 100;
  const totalRecebido = recebidos.reduce((s, p) => s + p.valor, 0);
  const moeda = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const card = 'overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)]';
  const dataFormatada = (data: Date) => data.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

  return (
    <Layout>
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-6">
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-fisk-700">Financeiro</p>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">Relatório financeiro</h1>
          <p className="mt-1 text-sm text-neutral-500">Acompanhe valores a receber e pagamentos por período.</p>
        </div>

        <section aria-label="Período do relatório" className={card}>
          <div className="grid gap-4 p-4 sm:grid-cols-2 lg:max-w-xl lg:p-5">
            <DataNascimento label="Data inicial" value={inicio} onChange={setInicio} />
            <DataNascimento label="Data final" value={fim} onChange={setFim} />
          </div>
        </section>

        {loading ? <div className="mt-5 h-32 animate-pulse rounded-2xl bg-stone-100" /> : erro ? <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{erro}</p> : <>
          <div className="my-5 grid gap-4 sm:grid-cols-2">
            <div className={`${card} p-5`}><p className="text-xs font-medium text-stone-500">A receber</p><p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900">{moeda(totalReceber)}</p><p className="mt-1 text-xs text-stone-500">{receber.length} cobrança(s) por vencimento</p></div>
            <div className={`${card} p-5`}><p className="text-xs font-medium text-stone-500">Recebido</p><p className="mt-2 text-2xl font-semibold tabular-nums text-emerald-700">{moeda(totalRecebido)}</p><p className="mt-1 text-xs text-stone-500">{recebidos.length} pagamento(s) no período</p></div>
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <section className={card}>
              <div className="border-b border-stone-100 px-5 py-4"><h2 className="text-sm font-semibold text-stone-900">Cobranças a receber</h2><p className="mt-0.5 text-xs text-stone-500">Saldos com vencimento no período</p></div>
              {receber.length ? <div className="divide-y divide-stone-100">{receber.sort((a, b) => a.dataVencimento.getTime() - b.dataVencimento.getTime()).map(d => <div key={d.id} className="flex items-center justify-between gap-4 px-5 py-4 text-sm"><div><p className="font-medium text-stone-800">{d.titulo || d.tipo}</p><p className="mt-0.5 text-xs text-stone-500">Vencimento {dataFormatada(d.dataVencimento)}</p></div><span className="shrink-0 font-semibold tabular-nums text-stone-900">{moeda(saldoCentavos(d) / 100)}</span></div>)}</div> : <p className="p-8 text-center text-sm text-stone-500">Nenhuma cobrança a receber neste período.</p>}
            </section>
            <section className={card}>
              <div className="border-b border-stone-100 px-5 py-4"><h2 className="text-sm font-semibold text-stone-900">Pagamentos recebidos</h2><p className="mt-0.5 text-xs text-stone-500">Pagamentos registrados no período</p></div>
              {recebidos.length ? <div className="divide-y divide-stone-100">{recebidos.sort((a, b) => a.dataPagamento.getTime() - b.dataPagamento.getTime()).map(p => <div key={p.id} className="flex items-center justify-between gap-4 px-5 py-4 text-sm"><div><p className="font-medium text-stone-800">{despesas.find(d => d.id === p.despesaId)?.titulo || 'Cobrança'}</p><p className="mt-0.5 text-xs text-stone-500">Pagamento {dataFormatada(p.dataPagamento)}</p></div><span className="shrink-0 font-semibold tabular-nums text-emerald-700">{moeda(p.valor)}</span></div>)}</div> : <p className="p-8 text-center text-sm text-stone-500">Nenhum pagamento recebido neste período.</p>}
            </section>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-stone-500">Os valores recebidos consideram os pagamentos registrados no histórico, inclusive parciais, descontados os estornados.</p>
        </>}
      </div>
    </Layout>
  );
}
