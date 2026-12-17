import { Tabela } from '../components/ui/Tabela';
import { useOrdenacao } from '../hooks/useOrdenacao';
import { useEffect, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { Link } from 'react-router-dom';
import { db } from '../lib/firebase';
import { Layout } from '../components/Layout';
import LancamentoMensalidades from './LancamentoMensalidades';
import { Despesa } from '../types';
import { centavos, inconsistenciaFinanceira, pagoCentavos, saldoCentavos, vencida } from '../utils/financeiro';
import { ArrowRight, CalendarDays, CircleDollarSign, Clock3, Plus, ReceiptText, TrendingUp, GraduationCap } from 'lucide-react';

type Vencimento = Despesa & { nomeAluno?: string; nomeResponsavel?: string };

export function Dashboard() {
  const ordemDespesa = useOrdenacao<Vencimento>({
    Aluno: d => d.nomeAluno,
    Responsável: d => d.nomeResponsavel,
    'Cobrança': d => d.titulo || d.tipo,
    'Vencimento': d => d.dataVencimento,
    'Saldo': d => saldoCentavos(d),
  });

  const [despesas, setDespesas] = useState<Vencimento[]>([]);
  const [alunosAtivos, setAlunosAtivos] = useState(0);
  const [lancando, setLancando] = useState(false);
  const [versao, setVersao] = useState(0);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  
  useEffect(() => {
    Promise.all([
      getDocs(collection(db, 'despesas')),
      getDocs(collection(db, 'alunos')),
      getDocs(collection(db, 'responsaveis')),
    ]).then(([despesasSnapshot, alunosSnapshot, responsaveisSnapshot]) => {
      const alunos = new Map(alunosSnapshot.docs.map(doc => [doc.id, doc.data()]));
      const responsaveis = new Map(responsaveisSnapshot.docs.map(doc => [doc.id, doc.data().nomeCompleto]));
      const registros = despesasSnapshot.docs.map(d => ({ 
        id: d.id, 
        ...d.data(),
        nomeAluno: alunos.get(d.data().alunoId)?.nomeCompleto,
        nomeResponsavel: responsaveis.get(d.data().responsavelId),
        dataVencimento: d.data().dataVencimento?.toDate(), 
        dataPagamento: d.data().dataPagamento?.toDate() 
      } as Vencimento)).filter(d => !d.excluido && d.status !== 'cancelado');
      
      if (registros.some(d => !d.dataVencimento || inconsistenciaFinanceira(d))) {
        throw new Error('Há cobranças com dados inconsistentes que precisam de revisão administrativa.');
      }
      
      setDespesas(registros);
      setAlunosAtivos([...alunos.values()].filter(a => a.status === 'ativo').length);
    }).catch((error: unknown) => {
      setErro(error instanceof Error && !('code' in error) ? error.message : 'Não foi possível carregar os indicadores.');
    }).finally(() => setLoading(false));
  }, [versao]);
  
  const previsto = despesas.reduce((s, d) => s + centavos(d.valor), 0);
  const recebido = despesas.reduce((s, d) => s + pagoCentavos(d), 0);
  const aberto = despesas.reduce((s, d) => s + saldoCentavos(d), 0);
  const atrasado = despesas.filter(d => vencida(d)).reduce((s, d) => s + saldoCentavos(d), 0);
  const taxaRecebimento = previsto > 0 ? (recebido / previsto) * 100 : 0;
  const totalPendentes = despesas.filter(d => saldoCentavos(d) > 0).length;
  
  const moeda = (valor: number) => (valor / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const pendentes = despesas.filter(d => saldoCentavos(d) > 0).sort((a, b) => a.dataVencimento.getTime() - b.dataVencimento.getTime()).slice(0, 8);
  
  const indicadores = [
    { label: 'Previsto', valor: previsto, icon: ReceiptText, cor: 'bg-stone-100 text-stone-600', info: `${despesas.length} cobranças` },
    { label: 'Recebido', valor: recebido, icon: TrendingUp, cor: 'bg-emerald-50 text-emerald-700', info: `${taxaRecebimento.toFixed(1)}% do previsto` },
    { label: 'A receber', valor: aberto, icon: CircleDollarSign, cor: 'bg-rose-50 text-fisk-700', info: `${totalPendentes} pendentes` },
    { label: 'Vencido', valor: atrasado, icon: Clock3, cor: 'bg-amber-50 text-amber-700', info: atrasado > 0 ? 'Requer atenção' : 'Nenhum' },
  ];
  
  return <Layout>
    <div className="mx-auto max-w-[1500px]">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-fisk-600">Financeiro</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">Visão geral</h1>
        </div>
      </div>
      
      {erro ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{erro}</p>
      ) : loading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6" aria-label="Carregando indicadores">
          {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="h-28 animate-pulse rounded-2xl bg-stone-100" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
            {/* Card de Alunos Ativos */}
            <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(28,25,23,0.03)] sm:p-5">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-700">
                  <GraduationCap size={17} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <p className="text-xs font-medium text-stone-500">Alunos ativos</p>
              </div>
              <p className="mt-4 text-xl font-semibold tracking-tight tabular-nums text-stone-900">{alunosAtivos}</p>
              <p className="mt-1 text-xs text-stone-400">Matriculados</p>
            </div>
            
            {/* Cards Financeiros */}
            {indicadores.map(({ label, valor, icon: Icon, cor, info }) => (
              <div key={label} className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(28,25,23,0.03)] sm:p-5">
                <div className="flex items-center gap-2.5">
                  <span className={`grid h-9 w-9 place-items-center rounded-xl ${cor}`}>
                    <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <p className="text-xs font-medium text-stone-500">{label}</p>
                </div>
                <p className="mt-4 text-xl font-semibold tracking-tight tabular-nums text-stone-900">{moeda(valor)}</p>
                <p className="mt-1 text-xs text-stone-400">{info}</p>
              </div>
            ))}
            
            {/* Card de Cobranças */}
            <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(28,25,23,0.03)] sm:p-5">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-purple-50 text-purple-700">
                  <ReceiptText size={17} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <p className="text-xs font-medium text-stone-500">Cobranças</p>
              </div>
              <p className="mt-4 text-xl font-semibold tracking-tight tabular-nums text-stone-900">{despesas.length}</p>
            </div>
          </div>
          
          <p className="mt-3 text-xs leading-relaxed text-stone-400">
            O vencido está incluído em "a receber".
          </p>
          
          <section className="mt-7 overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-fisk-600">
                  <CalendarDays size={18} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-stone-900">Próximos vencimentos</h2>
                  <p className="mt-0.5 text-xs text-stone-500">Cobranças com saldo em aberto</p>
                </div>
              </div>
              <Link to="/financeiro/despesas" className="inline-flex items-center gap-1 text-xs font-semibold text-fisk-700 hover:text-fisk-900">
                Ver mensalidades <ArrowRight size={14} />
              </Link>
            </div>
            <div className="overflow-x-auto">
              <Tabela larguras={[200, 210, 175, 214, 130]} className="text-sm">
                <thead className="bg-stone-50/70 text-left text-[11px] font-semibold text-stone-400">
                  <tr>
                    {ordemDespesa.cabecalho('Aluno', 'px-4 py-2')}
                    {ordemDespesa.cabecalho('Responsável', 'px-4 py-2')}
                    {ordemDespesa.cabecalho('Cobrança', 'px-4 py-2')}
                    {ordemDespesa.cabecalho('Vencimento', 'px-4 py-2')}
                    {ordemDespesa.cabecalho('Saldo', 'px-4 py-2 text-right')}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {ordemDespesa.ordenar(pendentes).map(d => (
                    <tr key={d.id} className="hover:bg-stone-50/70">
                      <td className="px-4 py-2.5 font-medium" title={d.nomeAluno}>{d.nomeAluno || '—'}</td>
                      <td className="px-4 py-2.5 text-stone-600" title={d.nomeResponsavel}>{d.nomeResponsavel || '—'}</td>
                      <td className="px-4 py-2.5" title={d.titulo}>
                        <Link className="font-medium text-stone-800 hover:text-fisk-700" to={`/financeiro/despesas/${d.id}`}>
                          {d.titulo || 'Mensalidade'}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-stone-600">
                        {d.dataVencimento.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}
                        {vencida(d) && (
                          <span className="ml-2 rounded-full bg-red-50 px-2 py-1 text-xs font-medium text-red-700">Vencido</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium tabular-nums text-stone-800">
                        {moeda(saldoCentavos(d))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Tabela>
            </div>
            {!pendentes.length && (
              <p className="px-5 py-8 text-center text-sm text-stone-500">
                Nenhuma cobrança pendente.
              </p>
            )}
          </section>
          
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={() => setLancando(true)} className="inline-flex h-11 items-center gap-2 rounded-xl bg-fisk-600 px-4 text-sm font-medium text-white hover:bg-fisk-700">
              <Plus size={16} /> Lançar mensalidades
            </button>
            <Link to="/financeiro/despesas" className="inline-flex h-11 items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 text-sm font-medium text-stone-700 hover:bg-stone-50">
              Registrar pagamento
            </Link>
          </div>
        </>
      )}
    </div>
    {lancando && <LancamentoMensalidades emModal tipoInicial="mensalidade" onClose={() => { setLancando(false); setVersao(v => v + 1); }} onSaved={() => { setLancando(false); setVersao(v => v + 1); }} />}
  </Layout>;
}
