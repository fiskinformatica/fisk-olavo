import { BarraBusca } from '../components/BarraBusca';
﻿import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { Layout } from '../components/Layout';
import { Tabela } from '../components/ui/Tabela';
import { Paginacao, usePaginacao } from '../components/Paginacao';
import { useOrdenacao } from '../hooks/useOrdenacao';
import { db } from '../lib/firebase';
import type { Despesa, HistoricoPagamento } from '../types';
import { dataSaoPaulo, inconsistenciaFinanceira, nomePeriodo } from '../utils/financeiro';
import { deslocarMesesCivil } from '../utils/dataCivil';
import { dataCurta, limites, movimentosFinanceiros, resumir, type Modo, type Movimento, type Visao } from '../utils/relatorioFinanceiro';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const moeda = (valor: number) => brl.format(valor / 100);
const painel = 'overflow-hidden rounded-2xl border border-stone-200 bg-white';
const campo = 'h-11 rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-800';
const botao = 'inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-3 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50';
const direita = 'px-4 py-3 text-right';
const normalizar = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

async function carregar(hoje: string) {
  const [ds, ps, alunos, responsaveis] = await Promise.all(
    ['despesas', 'historicoPagamentos', 'alunos', 'responsaveis'].map(nome => getDocs(collection(db, nome)))
  );
  const despesas = ds.docs.map(doc => {
    const dados = doc.data();
    return { ...dados, id: doc.id, dataVencimento: dados.dataVencimento?.toDate() } as Despesa;
  });
  const pagamentos = ps.docs.map(doc => {
    const dados = doc.data();
    return { ...dados, id: doc.id, dataPagamento: dados.dataPagamento?.toDate() } as HistoricoPagamento;
  });
  const nomes = (dados: typeof alunos) => new Map(dados.docs.map(doc => [doc.id, String(doc.data().nomeCompleto || '')]));
  const movimentos = movimentosFinanceiros(despesas, pagamentos, nomes(alunos), nomes(responsaveis), hoje);
  const inconsistentes = despesas.filter(d => !d.excluido && d.status !== 'cancelado' && (!d.dataVencimento || inconsistenciaFinanceira(d))).length
    + pagamentos.filter(p => !p.estornadoEm && (!p.dataPagamento || !Number.isFinite(p.valor) || p.valor <= 0)).length;
  return { movimentos, inconsistentes };
}

export function RelatorioFinanceiro() {
  const hoje = dataSaoPaulo(new Date());
  const [modo, setModo] = useState<Modo>('Mês');
  const [data, setData] = useState(hoje);
  const [de, setDe] = useState(hoje.slice(0, 7) + '-01');
  const [ate, setAte] = useState(hoje);
  const [visao, setVisao] = useState<Visao>('Resumo');
  const [busca, setBusca] = useState('');
  const [dados, setDados] = useState<Awaited<ReturnType<typeof carregar>>>();
  const [erro, setErro] = useState(false);
  const [revisao, setRevisao] = useState(0);
  useEffect(() => {
    let ativo = true;
    setErro(false);
    carregar(hoje).then(resultado => { if (ativo) setDados(resultado); })
      .catch(() => { if (ativo) setErro(true); });
    return () => { ativo = false; };
  }, [hoje, revisao]);

  const { inicio, fim } = limites(modo, data, de, ate);
  const valido = !!inicio && !!fim && inicio <= fim;
  const porMes = modo === 'Ano' || (modo === 'Intervalo' && inicio.slice(0, 7) !== fim.slice(0, 7));
  const filtrados = useMemo(() => {
    const texto = normalizar(busca.trim());
    return (dados?.movimentos || []).filter(m => valido && m.dia >= inicio && m.dia <= fim &&
      (!texto || normalizar([m.aluno, m.responsavel, m.titulo].join(' ')).includes(texto)));
  }, [dados, busca, inicio, fim, valido]);
  const abertos = filtrados.filter(m => m.origem === 'A receber');
  const recebidos = filtrados.filter(m => m.origem === 'Recebido');
  const total = (lista: Movimento[]) => lista.reduce((soma, item) => soma + item.valor, 0);
  const vencido = total(abertos.filter(m => m.dia < hoje));
  const grupos = resumir(filtrados, porMes);
  const resumo = useOrdenacao<typeof grupos[number]>({
    Período: g => g.periodo, 'A receber': g => g.aberto, Recebido: g => g.recebido,
  }, 'Período');
  const detalhe = useOrdenacao<Movimento>({
    Data: m => m.dia, Aluno: m => m.aluno, Responsável: m => m.responsavel,
    Cobrança: m => m.titulo, Detalhe: m => m.detalhe, Valor: m => m.valor,
  }, 'Data');
  const lista = detalhe.ordenar(visao === 'Recebido' ? recebidos : visao === 'A receber' ? abertos : filtrados);
  const chave = JSON.stringify([inicio, fim, visao, busca]);
  const pg = usePaginacao(lista, chave + detalhe.ordem + detalhe.inversa);
  const rg = usePaginacao(resumo.ordenar(grupos), chave + resumo.ordem + resumo.inversa);
  const anos = useMemo(() => {
    const ano = Number(hoje.slice(0, 4));
    const opcoes = new Set(Array.from({length: 11}, (_, i) => String(ano - 5 + i)));
    dados?.movimentos.forEach(m => opcoes.add(m.dia.slice(0, 4)));
    opcoes.add(data.slice(0, 4));
    return [...opcoes].sort();
  }, [dados, data, hoje]);
  const navegar = (passo: number) => {
    if (modo === 'Dia') {
      const dia = new Date(data + 'T12:00:00Z');
      dia.setUTCDate(dia.getUTCDate() + passo);
      setData(dia.toISOString().slice(0, 10));
    } else setData(deslocarMesesCivil(data, passo * (modo === 'Ano' ? 12 : 1)).data);
  };
  const abrirPeriodo = (periodo: string) => {
    if (periodo.length === 7 && modo === 'Intervalo') {
      const mes = limites('Mês', periodo + '-01', '', '');
      setDe(mes.inicio > inicio ? mes.inicio : inicio);
      setAte(mes.fim < fim ? mes.fim : fim);
    } else if (periodo.length === 7) {
      setData(periodo + '-01');
      setModo('Mês');
    } else {
      setData(periodo);
      setModo('Dia');
    }
  };

  return <Layout>
    <div className="mx-auto max-w-[1500px] space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1>Relatório financeiro</h1>
      </header>
      <section aria-label="Período do relatório" className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1">
          {(['Dia','Mês','Ano','Intervalo'] as const).map(opcao =>
            <button key={opcao} aria-pressed={modo === opcao} onClick={() => setModo(opcao)}
              className={'rounded-lg px-3 py-2 text-sm font-medium ' + (modo === opcao ? 'bg-fisk-600 text-white' : 'text-stone-600 hover:bg-stone-50')}>
              {opcao}
            </button>)}
        </div>
        {modo === 'Intervalo' ? <div className="flex flex-wrap items-center gap-2">
          <input aria-label="Data inicial" type="date" value={de} onChange={e => setDe(e.target.value)} className={campo} />
          <span className="text-sm text-stone-500">até</span>
          <input aria-label="Data final" type="date" value={ate} onChange={e => setAte(e.target.value)} className={campo} />
        </div> : <div className="flex flex-wrap items-center gap-1.5">
          <button className={botao} aria-label="Período anterior" disabled={inicio <= '1000-01-01'} onClick={() => navegar(-1)}><ChevronLeft size={16} /></button>
          {modo === 'Ano' ? <select aria-label="Ano" className={campo} value={data.slice(0, 4)}
            onChange={e => setData(deslocarMesesCivil(data, 12 * (Number(e.target.value) - Number(data.slice(0, 4)))).data)}>
            {anos.map(ano => <option key={ano}>{ano}</option>)}
          </select> : <input className={campo + ' max-w-[13rem]'} lang="pt-BR" type={modo === 'Dia' ? 'date' : 'month'} aria-label={modo}
            value={modo === 'Dia' ? data : data.slice(0, 7)}
            onChange={e => { if (e.target.value && Number(e.target.value.slice(0, 4)) >= 1000 && e.target.value.length === (modo === 'Dia' ? 10 : 7)) setData(e.target.value + (modo === 'Mês' ? '-01' : '')); }} />}
          <button className={botao} aria-label="Próximo período" disabled={fim >= '9999-12-31'} onClick={() => navegar(1)}><ChevronRight size={16} /></button>
          <button className="px-2 py-2 text-sm font-medium text-fisk-600" onClick={() => setData(hoje)}>{modo === 'Dia' ? 'Hoje' : modo + ' atual'}</button>
        </div>}
        <div className="min-w-[220px] flex-1">
          <BarraBusca busca={busca} buscar={setBusca} placeholder="Buscar por aluno, responsável ou cobrança" />
        </div>
      </section>
      {!valido ? <p role="alert" className="text-sm text-fisk-600">Informe um intervalo válido, com a data inicial anterior ou igual à final.</p>
        : erro ? <p role="alert" className="text-sm text-fisk-600">Não foi possível carregar os dados. <button className="underline" onClick={() => setRevisao(n => n + 1)}>Tentar novamente</button></p>
        : !dados ? <div aria-label="Carregando relatório" className="h-32 animate-pulse rounded-xl bg-stone-100" />
        : <>
          {dados.inconsistentes > 0 && <p role="alert" className="text-sm text-amber-800">Há {dados.inconsistentes} registro(s) com dados inválidos fora do cálculo. Os totais podem estar incompletos.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {(['A receber', 'Recebido'] as const).map(nome => {
              const entrada = nome === 'Recebido';
              const itens = entrada ? recebidos : abertos;
              return <button key={nome} aria-pressed={visao === nome} onClick={() => setVisao(nome)}
                className={painel + ' p-4 text-left transition-colors hover:border-stone-400 ' + (visao === nome ? 'ring-1 ring-fisk-600' : '')}>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-stone-700">{nome}</span>
                  <span className="text-xs text-stone-500">{entrada ? 'Por pagamento' : 'Por vencimento'}</span>
                </div>
                <p className={'my-1 text-2xl font-semibold tracking-tight tabular-nums ' + (entrada ? 'text-emerald-700' : 'text-stone-900')}>{moeda(total(itens))}</p>
                <p className="text-xs text-stone-500">
                  {itens.length} {entrada ? 'pagamento' : 'cobrança'}{itens.length === 1 ? '' : 's'}
                  {!entrada && vencido > 0 && <span className="text-fisk-600"> · {moeda(vencido)} em atraso</span>}
                </p>
              </button>;
            })}
          </div>
          <section className={painel} aria-label="Movimentação financeira">
            <div className="flex items-center gap-5 border-b border-stone-100 px-4">
              {(['Resumo','A receber','Recebido'] as const).map(opcao =>
                <button key={opcao} aria-pressed={visao === opcao} onClick={() => setVisao(opcao)}
                  className={'border-b-2 py-3 text-sm font-semibold ' + (visao === opcao ? 'border-fisk-600 text-fisk-600' : 'border-transparent text-stone-500 hover:text-stone-900')}>
                  {opcao}
                </button>)}
            </div>
            {!lista.length ? <p className="p-10 text-center text-sm text-stone-500">
              {visao === 'Resumo' ? 'Nenhum movimento' : visao === 'Recebido' ? 'Nenhum pagamento' : 'Nenhuma cobrança em aberto'} para os filtros selecionados.
            </p> : visao === 'Resumo' ? <>
              <div className="overflow-x-auto">
                <Tabela larguras={[175,158,158]} className="text-left text-sm">
                  <thead className="bg-stone-50"><tr>
                    {resumo.cabecalho('Período')}{resumo.cabecalho('A receber', direita)}{resumo.cabecalho('Recebido', direita)}
                  </tr></thead>
                  <tbody className="divide-y divide-stone-100">
                    {rg.itensPagina.map(g => <tr key={g.periodo} className="hover:bg-stone-50">
                      <td className="px-4 py-3 font-medium">{modo === 'Dia' ? dataCurta(g.periodo) :
                        <button className="text-fisk-600 hover:underline" onClick={() => abrirPeriodo(g.periodo)}>
                          {porMes ? nomePeriodo(g.periodo) : dataCurta(g.periodo)}
                        </button>}
                      </td>
                      <td className={direita + ' tabular-nums'}>{moeda(g.aberto)}</td>
                      <td className={direita + ' tabular-nums text-emerald-700'}>{moeda(g.recebido)}</td>
                    </tr>)}
                  </tbody>
                </Tabela>
              </div>
              {rg.totalPaginas > 1 && <Paginacao pagina={rg.pagina} totalPaginas={rg.totalPaginas} total={grupos.length} onChange={rg.setPagina} />}
            </> : <>
              <div className="overflow-x-auto">
                <Tabela larguras={[128,210,210,190,188,140]} className="text-left text-sm">
                  <thead className="bg-stone-50"><tr>
                    {detalhe.cabecalho('Data', undefined, visao === 'Recebido' ? 'Pagamento' : 'Vencimento')}{detalhe.cabecalho('Aluno')}{detalhe.cabecalho('Responsável')}
                    {detalhe.cabecalho('Cobrança')}{detalhe.cabecalho('Detalhe', undefined, visao === 'Recebido' ? 'Forma de pagamento' : 'Situação')}{detalhe.cabecalho('Valor', direita)}
                  </tr></thead>
                  <tbody className="divide-y divide-stone-100">
                    {pg.itensPagina.map(m => <tr key={m.id} className="hover:bg-stone-50">
                      <td className="px-4 py-3 tabular-nums">{dataCurta(m.dia)}</td>
                      <td className="px-4 py-3" title={m.aluno}>{m.aluno}</td>
                      <td className="px-4 py-3 text-stone-600" title={m.responsavel}>{m.responsavel}</td>
                      <td className="px-4 py-3" title={m.titulo}><Link className="font-medium hover:text-fisk-600 hover:underline" to={'/financeiro/despesas/' + m.despesaId}>{m.titulo}</Link></td>
                      <td className={'px-4 py-3 ' + (m.detalhe === 'Vencido' ? 'text-fisk-600' : 'text-stone-600')}>{m.detalhe}</td>
                      <td className={direita + ' font-semibold tabular-nums ' + (m.origem === 'Recebido' ? 'text-emerald-700' : '')}>{moeda(m.valor)}</td>
                    </tr>)}
                  </tbody>
                </Tabela>
              </div>
              {pg.totalPaginas > 1 && <Paginacao pagina={pg.pagina} totalPaginas={pg.totalPaginas} total={lista.length} onChange={pg.setPagina} />}
            </>}
          </section>
        </>}
    </div>
  </Layout>;
}
