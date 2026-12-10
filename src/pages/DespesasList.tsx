import { Paginacao, usePaginacao } from '../components/Paginacao';
import { BaixaEmLote } from '../components/BaixaEmLote';
import { useEffect, useState } from 'react';
import { Layout } from '../components/Layout';
import { DocumentosCobranca } from '../components/DocumentosCobranca';
import LancamentoMensalidades from './LancamentoMensalidades';
import { ModalEditarCobranca } from '../components/ModalEditarCobranca';
import { ehMaterial } from '../utils/classificacaoCobranca';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Despesa, Aluno, Responsavel } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { excluirDespesa } from '../services/pagamentosService';
import { inconsistenciaFinanceira, situacaoFinanceira, vencida } from '../utils/financeiro';
import { capitalizarPalavrasLongas } from '../utils/formatters';
import { ModalPagamento } from '../components/ModalPagamento';
import { ModalCancelamento } from '../components/ModalCancelamento';
import { DataNascimento } from '../components/DataNascimento';
import { ChevronDown, Download, Eye, Pencil, Plus, Search, SlidersHorizontal, ReceiptText, CircleDollarSign, XCircle } from 'lucide-react';
import { AcaoBotao, AcaoLink } from '../components/ui/Acao';

export function DespesasList() {
  const [selecionadas, setSelecionadas] = useState<string[]>([]);
  const [ordem, setOrdem] = useState<'nome' | 'tipo' | 'valor' | 'vencimento' | 'situacao' | 'pagamento'>('nome');
  const [inversa, setInversa] = useState(false);
  const ordenar = (campo: typeof ordem) => { if (campo === ordem) setInversa(!inversa); else { setOrdem(campo); setInversa(false); } };
  const [despesas, setDespesas] = useState<(Despesa & { aluno?: Aluno; responsavel?: Responsavel })[]>([]);
  const [lancando, setLancando] = useState(false);
  const [editando, setEditando] = useState<Despesa | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [pagamento, setPagamento] = useState<(Despesa & { aluno?: Aluno; responsavel?: Responsavel }) | null>(null);
  const [despesaParaCancelar, setDespesaParaCancelar] = useState<Despesa | null>(null);
  const [filtroStatus, setFiltroStatus] = useState<string>('todos');
  const [filtroNota, setFiltroNota] = useState('todos');
  const [filtroBoleto, setFiltroBoleto] = useState('todos');
  const [filtroAnoLetivo, setFiltroAnoLetivo] = useState<string>(String(new Date().getFullYear()));
  const [searchTerm, setSearchTerm] = useState('');
  const [categoria, setCategoria] = useState('');
  const [modoFiltroData, setModoFiltroData] = useState<'mes' | 'intervalo'>('mes');
  const [filtroMes, setFiltroMes] = useState<string>('');
  const [vencimentoInicio, setVencimentoInicio] = useState('');
  const [vencimentoFim, setVencimentoFim] = useState('');
  const [agruparPor, setAgruparPor] = useState<'nenhum' | 'aluno' | 'mes' | 'responsavel'>('nenhum');
  const { isAdmin, usuario } = useAuth();

  const loadDespesas = async () => {
    try {
      setLoading(true); setErro('');
      const [snapshot, alunosSnapshot, responsaveisSnapshot] = await Promise.all([
        getDocs(query(collection(db, 'despesas'), where('anoLetivo', '==', filtroAnoLetivo))),
        getDocs(collection(db, 'alunos')),
        getDocs(collection(db, 'responsaveis')),
      ]);
      const alunosMap = new Map(alunosSnapshot.docs.map(d => [d.id, { id: d.id, ...d.data() } as Aluno]));
      const responsaveisMap = new Map(responsaveisSnapshot.docs.map(d => [d.id, { id: d.id, ...d.data() } as Responsavel]));
      const despesasData = snapshot.docs.map(docSnap => {
        const data = docSnap.data();
        return {
          ...data, id: docSnap.id,
          dataVencimento: data.dataVencimento?.toDate() || new Date(),
          dataPagamento: data.dataPagamento?.toDate(),
          criadoEm: data.criadoEm?.toDate() || new Date(),
          atualizadoEm: data.atualizadoEm?.toDate() || new Date(),
          aluno: alunosMap.get(data.alunoId),
          responsavel: responsaveisMap.get(data.responsavelId),
        } as Despesa & { aluno?: Aluno; responsavel?: Responsavel };
      }).sort((a, b) => b.dataVencimento.getTime() - a.dataVencimento.getTime());

      setDespesas(despesasData.filter(d => !d.excluido && !ehMaterial(d)));
    } catch (error) {
      console.error('Erro ao carregar despesas:', error);
      setErro('Não foi possível carregar as cobranças. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDespesas();
  }, [filtroAnoLetivo]);

  const handleDelete = async (motivo: string) => {
    if (!despesaParaCancelar || !usuario) return;

    const resultado = await excluirDespesa(despesaParaCancelar.id!, usuario.uid, motivo);
    if (resultado.sucesso) {
      await loadDespesas();
      alert(resultado.mensagem);
      setDespesaParaCancelar(null);
    } else {
      alert(resultado.mensagem);
    }
  };

  const situacao = situacaoFinanceira;
  const exibirResultados = true || Boolean(searchTerm.trim() || filtroStatus !== 'todos' || filtroNota !== 'todos' || filtroBoleto !== 'todos' ||  filtroAnoLetivo !== String(new Date().getFullYear()) || categoria || filtroMes || vencimentoInicio || vencimentoFim || agruparPor !== 'nenhum');
  const filteredDespesas = despesas.filter(d => {
    const matchStatus = filtroStatus === 'todos' || situacao(d) === filtroStatus;
    const busca = searchTerm.trim().toLowerCase();
    const matchSearch = !busca ||
      d.aluno?.nomeCompleto.toLowerCase().includes(busca) ||
      d.responsavel?.nomeCompleto.toLowerCase().includes(busca);
    const data = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d.dataVencimento);
    
    // Filtro de data por mês ou intervalo
    let matchData = true;
    if (modoFiltroData === 'mes' && filtroMes) {
      matchData = data.slice(0, 7) === filtroMes;
    } else if (modoFiltroData === 'intervalo') {
      matchData = (!vencimentoInicio || data >= vencimentoInicio) && (!vencimentoFim || data <= vencimentoFim);
    }
    
    return (filtroNota === 'todos' || (d.notaFiscalEmitida === true) === (filtroNota === 'sim')) && (filtroBoleto === 'todos' || (d.boletoEmitido === true) === (filtroBoleto === 'sim')) && matchStatus && matchSearch && (!categoria || d.tipo === categoria) && matchData;
  }).sort((a, b) => {
    const chave = (d: typeof a) => ordem === 'nome' ? d.aluno?.nomeCompleto || '' : ordem === 'tipo' ? d.titulo || d.tipo : ordem === 'valor' ? d.valor : ordem === 'vencimento' ? d.dataVencimento.getTime() : ordem === 'situacao' ? situacao(d) : d.dataPagamento?.getTime() || 0;
    const x = chave(a), y = chave(b);
    return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR')) * (inversa ? -1 : 1);
  });
  const paginacao = usePaginacao(filteredDespesas, JSON.stringify([searchTerm, filtroStatus, filtroNota, filtroAnoLetivo, filtroMes, modoFiltroData, vencimentoInicio, vencimentoFim, agruparPor, ordem, inversa, filtroBoleto, categoria]));
  const podeSelecionar = (d: Despesa) => !!d.id;
  const elegiveis = paginacao.itensPagina.filter(podeSelecionar);
  const despesasSelecionadas = despesas.filter(d => podeSelecionar(d) && selecionadas.includes(d.id!));

  // Calcular totalizadores
  const totalValor = filteredDespesas.filter(d => d.status !== 'cancelado').reduce((sum, d) => sum + d.valor, 0);
  const totalPago = filteredDespesas.filter(d => d.status !== 'cancelado').reduce((sum, d) => sum + (d.valorPago ?? (d.status === 'pago' ? d.valor : 0)), 0);
  const haInconsistencias = filteredDespesas.some(inconsistenciaFinanceira);
  const exportarCsv = () => {
    const celula = (valor: unknown) => {
      let texto = String(valor ?? '');
      if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
      return `"${texto.replace(/"/g, '""')}"`;
    };
    const linhas = [
      ['Responsável', 'Aluno', 'Título', 'Competência', 'Valor', 'Recebido', 'Vencimento', 'Situação', 'Pagamento'],
      ...filteredDespesas.map(d => [d.responsavel?.nomeCompleto, d.aluno?.nomeCompleto, d.titulo || getTipoLabel(d.tipo), d.valor.toFixed(2).replace('.', ','), (d.valorPago ?? (d.status === 'pago' ? d.valor : 0)).toFixed(2).replace('.', ','), d.dataVencimento.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }), getStatusLabel(situacao(d)), d.dataPagamento?.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })]),
    ];
    const url = URL.createObjectURL(new Blob(['\ufeff' + linhas.map(l => l.map(celula).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'mensalidades.csv'; link.click(); URL.revokeObjectURL(url);
  };

  // Agrupar despesas
  const despesasAgrupadas = () => {
    if (agruparPor === 'nenhum') {
      return { 'Todas': paginacao.itensPagina };
    }
    
    const grupos: { [key: string]: typeof filteredDespesas } = {};
    
    paginacao.itensPagina.forEach(d => {
      let chave: string;
      
      if (agruparPor === 'responsavel') {
        chave = d.responsavelId;
      } else if (agruparPor === 'aluno') {
        chave = d.aluno?.nomeCompleto || 'Sem aluno';
      } else { // mes
        const mes = String(d.dataVencimento.getMonth() + 1).padStart(2, '0');
        const meses: { [key: string]: string } = {
          '01': 'Janeiro', '02': 'Fevereiro', '03': 'Março', '04': 'Abril',
          '05': 'Maio', '06': 'Junho', '07': 'Julho', '08': 'Agosto',
          '09': 'Setembro', '10': 'Outubro', '11': 'Novembro', '12': 'Dezembro'
        };
        chave = meses[mes] || 'Outros';
      }
      
      if (!grupos[chave]) {
        grupos[chave] = [];
      }
      grupos[chave].push(d);
    });
    
    return grupos;
  };

  const grupos = despesasAgrupadas();

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pago':
        return 'bg-emerald-50 text-emerald-700 ring-emerald-600/15';
      case 'atrasado':
        return 'bg-red-50 text-red-700 ring-red-600/15';
      case 'cancelado':
        return 'bg-neutral-100 text-neutral-600 ring-neutral-500/15';
      case 'parcial':
        return 'bg-blue-50 text-blue-700 ring-blue-600/15';
      default:
        return 'bg-amber-50 text-amber-700 ring-amber-600/15';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'pago':
        return 'Pago';
      case 'atrasado':
        return 'Vencido';
      case 'parcial':
        return 'Parcial';
      case 'cancelado':
        return 'Cancelado';
      default:
        return 'Pendente';
    }
  };

  const getTipoLabel = (tipo: string) => {
    switch (tipo) {
      case 'adesao':
        return 'Adesão';
      case 'mensalidade':
        return 'Mensalidade';
      case 'material':
        return 'Material didático';
      default:
        return 'Outra';
    }
  };

  const campo = 'h-11 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 text-sm text-stone-800 outline-none transition focus:border-fisk-600 focus:bg-white focus:ring-4 focus:ring-fisk-600/10';
  const rotulo = 'mb-1.5 block text-xs font-semibold text-stone-500';
  const moeda = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <Layout>
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-fisk-700">Financeiro</p>
            <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">Mensalidades</h1>
            <p className="mt-1 text-sm text-neutral-500">Acompanhe cobranças e registre pagamentos.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={exportarCsv} className="inline-flex h-10 items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 text-sm font-medium text-stone-700 hover:bg-stone-50"><Download size={16} /> Exportar CSV</button>
            <button type="button" onClick={() => setLancando(true)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-fisk-600 px-4 text-sm font-medium text-white hover:bg-fisk-700"><Plus size={17} /> Lançar mensalidades</button>
          </div>
        </div>

        <section aria-label="Filtros de cobranças" className="rounded-2xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)]">
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-12 lg:p-5">
            <div className="lg:col-span-3">
              <label htmlFor="busca-cobranca" className={rotulo}>Buscar</label>
              <div className="relative">
                <Search size={16} className="pointer-events-none absolute left-3 top-3.5 text-stone-400" />
                <input id="busca-cobranca" type="search" placeholder="Responsável ou aluno" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className={`${campo} pl-9 placeholder:text-neutral-400`} />
              </div>
            </div>
            <div className="lg:col-span-2">
              <label htmlFor="situacao-cobranca" className={rotulo}>Situação</label>
              <select id="situacao-cobranca" value={filtroStatus} onChange={e => setFiltroStatus(e.target.value)} className={campo}>
                <option value="todos">Todas</option><option value="pendente">Pendente</option><option value="pago">Pago</option><option value="atrasado">Vencido</option><option value="parcial">Parcial</option><option value="cancelado">Cancelado</option>
              </select>
            </div>
            <div className="lg:col-span-2">
              <label htmlFor="ano-cobranca" className={rotulo}>Ano letivo</label>
              <select id="ano-cobranca" value={filtroAnoLetivo} onChange={e => setFiltroAnoLetivo(e.target.value)} className={campo}>
                {Array.from({ length: 11 }, (_, i) => new Date().getFullYear() - 5 + i).map(ano => <option key={ano} value={ano}>{ano}</option>)}
              </select>
            </div>
            <div className="lg:col-span-3">
              <label htmlFor="grupo-cobranca" className={rotulo}>Visualização</label>
              <select id="grupo-cobranca" value={agruparPor} onChange={e => setAgruparPor(e.target.value as 'nenhum' | 'aluno' | 'mes' | 'responsavel')} className={campo}>
                <option value="nenhum">Todas as cobranças</option><option value="responsavel">Por responsável</option><option value="aluno">Por aluno</option><option value="mes">Por mês</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 border-t border-neutral-100 px-4 py-4 sm:grid-cols-2 lg:px-5">
              <label className={rotulo}>Nota fiscal<select aria-label="Filtrar nota fiscal" className={`${campo} mt-1.5`} value={filtroNota} onChange={e => setFiltroNota(e.target.value)}><option value="todos">Todas</option><option value="sim">Emitida</option><option value="nao">Não emitida</option></select></label>
              <label className={rotulo}>Boleto<select aria-label="Filtrar boleto" className={`${campo} mt-1.5`} value={filtroBoleto} onChange={e => setFiltroBoleto(e.target.value)}><option value="todos">Todos</option><option value="sim">Emitido</option><option value="nao">Não emitido</option></select></label>
          </div>
          <details className="group border-t border-neutral-100">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium text-neutral-600 hover:text-neutral-900 lg:px-5 [&::-webkit-details-marker]:hidden">
              <SlidersHorizontal size={15} /> Filtros avançados <ChevronDown size={15} className="ml-1 transition-transform group-open:rotate-180" />
            </summary>
            <div className="grid grid-cols-1 gap-4 px-4 pb-5 sm:grid-cols-2 lg:grid-cols-4 lg:px-5">
              <label className={rotulo}>Categoria<select className={`${campo} mt-1.5`} value={categoria} onChange={e => setCategoria(e.target.value)}><option value="">Todas</option><option value="mensalidade">Mensalidade</option><option value="adesao">Adesão</option><option value="outra">Outra</option></select></label>
              
              <div className="sm:col-span-2 lg:col-span-3">
                <label className={rotulo}>Filtro de vencimento</label>
                <div className="mt-1.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => { setModoFiltroData('mes'); setVencimentoInicio(''); setVencimentoFim(''); }}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium transition ${modoFiltroData === 'mes' ? 'bg-fisk-600 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}
                  >
                    Por mês
                  </button>
                  <button
                    type="button"
                    onClick={() => { setModoFiltroData('intervalo'); setFiltroMes(''); }}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium transition ${modoFiltroData === 'intervalo' ? 'bg-fisk-600 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}
                  >
                    Por intervalo
                  </button>
                </div>
                
                {modoFiltroData === 'mes' ? (
                  <select className={`${campo} mt-2`} value={filtroMes} onChange={e => setFiltroMes(e.target.value)}>
                    <option value="">Todos os meses</option>
                    {Array.from({ length: 12 }, (_, i) => {
                      const mes = String(i + 1).padStart(2, '0');
                      const ano = filtroAnoLetivo;
                      return <option key={mes} value={`${ano}-${mes}`}>{['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'][i]}/{ano}</option>;
                    })}
                  </select>
                ) : (
                  <div className="mt-2 grid grid-cols-1 gap-4 xl:grid-cols-2">
                    <DataNascimento
                      value={vencimentoInicio}
                      onChange={setVencimentoInicio}
                      label="Data inicial"
                      id="data-inicio"
                      required={false}
                    />
                    <DataNascimento
                      value={vencimentoFim}
                      onChange={setVencimentoFim}
                      label="Data final"
                      id="data-fim"
                      required={false}
                    />
                  </div>
                )}
              </div>
            </div>
          </details>
        </section>

        <div className="my-5 flex flex-wrap items-end justify-between gap-4 px-1">
          {exibirResultados && <div><h2 className="text-base font-semibold text-neutral-900">Cobranças</h2><p className="mt-0.5 text-xs text-neutral-500">{filteredDespesas.length} {filteredDespesas.length === 1 ? 'cobrança encontrada' : 'cobranças encontradas'}</p></div>}
          {erro ? <p role="alert" className="text-sm text-red-700">{erro} <button onClick={() => void loadDespesas()} className="font-medium underline">Tentar novamente</button></p> : loading ? <p className="text-sm text-neutral-500">Carregando totais...</p> : haInconsistencias ? <p role="alert" className="text-sm text-red-700">Totais indisponíveis: existem cobranças que precisam de revisão.</p> : (
            <div className="flex flex-wrap gap-x-7 gap-y-2 text-sm">
              <div><span className="text-neutral-500">Total </span><span className="font-semibold text-neutral-900">{moeda(totalValor)}</span></div>
              <div><span className="text-neutral-500">Recebido </span><span className="font-semibold text-emerald-700">{moeda(totalPago)}</span></div>
              <div><span className="text-neutral-500">A receber </span><span className="font-semibold text-neutral-900">{moeda(totalValor - totalPago)}</span></div>
            </div>
          )}
        </div>

        {exibirResultados && !erro && <section aria-label="Lista de cobranças" className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)]">
          {usuario && <BaixaEmLote despesas={despesasSelecionadas} usuarioId={usuario.uid} onSaved={idsConcluidos => { setSelecionadas(atual => idsConcluidos ? atual.filter(id => !idsConcluidos.includes(id)) : []); void loadDespesas(); }} />}
          {erro ? <div role="alert" className="p-5 text-sm text-red-700">{erro} <button onClick={() => void loadDespesas()} className="font-medium underline">Tentar novamente</button></div> : loading ? (
            <div className="space-y-3 p-5" aria-label="Carregando cobranças">{[1, 2, 3].map(i => <div key={i} className="h-10 animate-pulse rounded-lg bg-neutral-100" />)}</div>
          ) : filteredDespesas.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-14 text-center"><div className="mb-3 rounded-full bg-neutral-100 p-3 text-neutral-400"><ReceiptText size={22} /></div><p className="text-sm font-semibold text-neutral-800">Nenhuma cobrança encontrada</p><p className="mt-1 text-sm text-neutral-500">Tente ajustar os filtros ou faça um novo lançamento.</p></div>
          ) : (
            <div className="overflow-x-auto">
              {Object.entries(grupos).map(([nomeGrupo, despesasGrupo]) => {
                const validas = despesasGrupo.filter(d => d.status !== 'cancelado');
                const subtotal = validas.reduce((sum, d) => sum + Math.round(d.valor * 100), 0) / 100;
                const recebido = validas.reduce((sum, d) => sum + Math.round((d.valorPago ?? (d.status === 'pago' ? d.valor : 0)) * 100), 0) / 100;
                const vencido = validas.filter(d => vencida(d)).reduce((sum, d) => sum + Math.max(0, Math.round(d.valor * 100) - Math.round((d.valorPago ?? (d.status === 'pago' ? d.valor : 0)) * 100)), 0) / 100;
                const agrupado = agruparPor !== 'nenhum';
                const Container = agrupado ? 'details' : 'div';
                return (
                  <Container key={nomeGrupo} className="group border-b border-neutral-100 last:border-b-0">
                    {agrupado && <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-5 gap-y-2 bg-neutral-50/80 px-5 py-4 text-sm hover:bg-neutral-100/80 [&::-webkit-details-marker]:hidden">
                      <ChevronDown size={16} className="text-neutral-400 transition-transform group-open:rotate-180" />
                      <div className="min-w-[180px] flex-1"><p className="font-semibold text-neutral-800">{capitalizarPalavrasLongas(agruparPor === 'responsavel' ? despesasGrupo[0].responsavel?.nomeCompleto || 'Sem responsável' : nomeGrupo)}</p><p className="mt-0.5 text-xs text-neutral-500">{new Set(despesasGrupo.map(d => d.alunoId)).size} aluno(s) · {despesasGrupo.length} cobrança(s)</p></div>
                      {despesasGrupo.some(inconsistenciaFinanceira) ? <span className="text-xs text-red-700">Totais indisponíveis: revisão necessária</span> : <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-neutral-500"><span>Total <strong className="ml-1 text-neutral-800">{moeda(subtotal)}</strong></span><span>Recebido <strong className="ml-1 text-emerald-700">{moeda(recebido)}</strong></span><span>A receber <strong className="ml-1 text-neutral-800">{moeda(subtotal - recebido)}</strong></span><span>Vencido <strong className="ml-1 text-red-700">{moeda(vencido)}</strong></span></div>}
                    </summary>}
                    <table className="w-full min-w-[950px] text-left text-sm">
                      <thead className="bg-neutral-50/70 text-[11px] font-semibold uppercase tracking-wider text-neutral-500"><tr>
                        <th className="w-12 px-4 text-center"><input className="h-4 w-4 cursor-pointer rounded border-stone-300 accent-fisk-600 focus:ring-fisk-500" type="checkbox" aria-label="Selecionar todas as cobranças visíveis" checked={elegiveis.length > 0 && elegiveis.every(d => selecionadas.includes(d.id!))} onChange={e => { const marcado = e.currentTarget.checked; const ids = elegiveis.map(d => d.id!); setSelecionadas(atual => marcado ? [...new Set([...atual, ...ids])] : atual.filter(id => !ids.includes(id))); }} /></th><th scope="col" className="px-5 py-3"><button className="text-left font-semibold text-neutral-500 hover:text-neutral-900" type="button" onClick={() => ordenar('nome')}>Aluno / responsável</button></th><th scope="col" className="px-4 py-3"><button className="text-left font-semibold text-neutral-500 hover:text-neutral-900" type="button" onClick={() => ordenar('tipo')}>Cobrança</button></th><th scope="col" className="px-4 py-3"><button className="text-left font-semibold text-neutral-500 hover:text-neutral-900" type="button" onClick={() => ordenar('valor')}>Valor</button></th><th scope="col" className="px-4 py-3"><button className="text-left font-semibold text-neutral-500 hover:text-neutral-900" type="button" onClick={() => ordenar('vencimento')}>Vencimento</button></th><th scope="col" className="px-4 py-3">Documentos</th><th scope="col" className="px-4 py-3"><button className="text-left font-semibold text-neutral-500 hover:text-neutral-900" type="button" onClick={() => ordenar('situacao')}>Situação</button></th><th scope="col" className="px-4 py-3"><button className="text-left font-semibold text-neutral-500 hover:text-neutral-900" type="button" onClick={() => ordenar('pagamento')}>Pagamento</button></th><th scope="col" className="px-5 py-3 text-right">Ações</th>
                      </tr></thead>
                      <tbody className="divide-y divide-neutral-100">
                        {despesasGrupo.map(despesa => <tr key={despesa.id} className="transition-colors hover:bg-neutral-50/70">
                          <td className="w-12 px-4 text-center align-middle"><input className="h-4 w-4 cursor-pointer rounded border-stone-300 accent-fisk-600 focus:ring-fisk-500" type="checkbox" aria-label={`Selecionar cobrança de ${despesa.aluno?.nomeCompleto || "aluno"}`} checked={selecionadas.includes(despesa.id!)} onChange={e => { const marcado = e.currentTarget.checked; const id = despesa.id!; setSelecionadas(atual => marcado ? [...new Set([...atual, id])] : atual.filter(item => item !== id)); }} /></td><td className="px-5 py-4"><div className="font-medium text-neutral-900">{capitalizarPalavrasLongas(despesa.aluno?.nomeCompleto || 'Aluno não encontrado')}</div><div className="mt-0.5 text-xs text-neutral-500">{capitalizarPalavrasLongas(despesa.responsavel?.nomeCompleto || 'Responsável não encontrado')}</div></td>
                          <td className="px-4 py-4"><div className="text-neutral-800">{despesa.titulo || getTipoLabel(despesa.tipo)}</div></td>
                          <td className="whitespace-nowrap px-4 py-4"><div className="font-semibold tabular-nums text-neutral-900">{moeda(despesa.valor)}</div>{!!despesa.valorPago && despesa.valorPago > 0 && <div className="mt-0.5 text-xs text-emerald-700">Recebido {moeda(despesa.valorPago)}</div>}</td>
                          <td className="whitespace-nowrap px-4 py-4 text-neutral-600">{despesa.dataVencimento.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</td>
                          <td className="px-4 py-4"><DocumentosCobranca despesa={despesa} boleto={despesa.tipo === 'mensalidade'} onChange={(campo, valor) => setDespesas(anteriores => anteriores.map(item => item.id === despesa.id ? { ...item, [campo]: valor } : item))} /></td>
                          <td className="whitespace-nowrap px-4 py-4"><span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${getStatusColor(situacao(despesa))}`}>{inconsistenciaFinanceira(despesa) ? 'Revisão necessária' : getStatusLabel(situacao(despesa))}{situacao(despesa) === 'parcial' && vencida(despesa) ? ' · vencido' : ''}</span></td>
                          <td className="whitespace-nowrap px-4 py-4 text-neutral-500">{despesa.dataPagamento?.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) || '—'}</td>
                          <td className="whitespace-nowrap px-5 py-4 text-right text-xs font-medium"><div className="flex items-center justify-end gap-2"><AcaoLink to={`/financeiro/despesas/${despesa.id}`} icone={<Eye size={14} />}>Ver</AcaoLink>{situacao(despesa) !== 'cancelado' && <AcaoBotao onClick={() => setEditando(despesa)} icone={<Pencil size={14} />}>Editar</AcaoBotao>}{!inconsistenciaFinanceira(despesa) && situacao(despesa) !== 'pago' && situacao(despesa) !== 'cancelado' && <AcaoBotao onClick={() => setPagamento(despesa)} variante="destaque" icone={<CircleDollarSign size={14} />}>Receber</AcaoBotao>}{isAdmin && situacao(despesa) !== 'cancelado' && <AcaoBotao onClick={() => setDespesaParaCancelar(despesa)} variante="perigo" icone={<XCircle size={14} />}>Cancelar</AcaoBotao>}</div></td>
                        </tr>)}
                      </tbody>
                    </table>
                  </Container>
                );
              })}
            </div>
          )}
          {!loading && <Paginacao pagina={paginacao.pagina} totalPaginas={paginacao.totalPaginas} total={filteredDespesas.length} onChange={paginacao.setPagina} />}
        </section>}
      </div>
      {lancando && <LancamentoMensalidades emModal tipoInicial="mensalidade" onClose={() => { setLancando(false); void loadDespesas(); }} onSaved={() => { setLancando(false); void loadDespesas(); }} />}
      {editando && <ModalEditarCobranca despesa={editando} onClose={() => setEditando(null)} onSaved={() => { setEditando(null); void loadDespesas(); }} />}
      {pagamento && usuario && <ModalPagamento despesa={pagamento} aluno={pagamento.aluno?.nomeCompleto || 'Aluno'} responsavel={pagamento.responsavel?.nomeCompleto || 'Responsável'} usuarioId={usuario.uid} onClose={() => setPagamento(null)} onSaved={() => { setPagamento(null); void loadDespesas(); }} />}
      {despesaParaCancelar && (
        <ModalCancelamento
          titulo="Cancelar cobrança"
          descricao="O cancelamento será registrado permanentemente no histórico. Esta ação não pode ser desfeita."
          onConfirmar={handleDelete}
          onCancelar={() => setDespesaParaCancelar(null)}
        />
      )}
    </Layout>
  );
}
