import { Tabela } from '../components/ui/Tabela';
import { useOrdenacao } from '../hooks/useOrdenacao';
import { parcelasSelecionadas, type Cobranca } from '../utils/parcelas';
import { Paginacao, usePaginacao } from '../components/Paginacao';
import { BaixaEmLote } from '../components/BaixaEmLote';
import { useEffect, useState } from 'react';
import { Layout } from '../components/Layout';
import { DocumentosCobranca } from '../components/DocumentosCobranca';
import LancamentoMensalidades from './LancamentoMensalidades';
import { ModalEditarCobranca } from '../components/ModalEditarCobranca';
import { ehMaterial } from '../utils/classificacaoCobranca';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Despesa, Aluno, Responsavel } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { excluirDespesa } from '../services/pagamentosService';
import { nomePeriodo, dataSaoPaulo, inconsistenciaFinanceira, situacaoFinanceira, vencida } from '../utils/financeiro';
import { capitalizarPalavrasLongas } from '../utils/formatters';
import { ModalPagamento } from '../components/ModalPagamento';
import { ModalCancelamento } from '../components/ModalCancelamento';
import { FiltrosCobrancas, filtrosIniciais } from '../components/FiltrosCobrancas';
import { ChevronDown, Eye, Pencil, Plus, ReceiptText, CircleDollarSign, XCircle, Trash2 } from 'lucide-react';
import { AcaoBotao, AcaoLink } from '../components/ui/Acao';

export function DespesasList() {
  const [selecionadas, setSelecionadas] = useState<string[]>([]);
  const { ordem, inversa, ordenar, cabecalho } = useOrdenacao<Cobranca>({
    Aluno: d => d.aluno?.nomeCompleto,
    Responsável: d => d.responsavel?.nomeCompleto,
    Tipo: d => d.tipo,
    Cobrança: d => d.titulo || getTipoLabel(d.tipo),
    Ano: d => d.anoLetivo,
    Valor: d => d.valor,
    Vencimento: d => d.dataVencimento,
    Documentos: d => Number(!!d.notaFiscalEmitida) * 2 + Number(!!d.boletoEmitido),
    Situação: d => getStatusLabel(situacao(d)),
    Pagamento: d => d.dataPagamento,
  }, 'Aluno');
  const [despesas, setDespesas] = useState<(Despesa & { aluno?: Aluno; responsavel?: Responsavel })[]>([]);
  const [lancando, setLancando] = useState(false);
  const [editandoLote, setEditandoLote] = useState(false);
  const [editando, setEditando] = useState<Despesa | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [pagamento, setPagamento] = useState<(Despesa & { aluno?: Aluno; responsavel?: Responsavel }) | null>(null);
  const [exclusao, setExclusao] = useState(false);
  const [despesaParaCancelar, setDespesaParaCancelar] = useState<Despesa | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filtros, setFiltros] = useState(filtrosIniciais);
  const [processandoLote, setProcessandoLote] = useState(false);
  const { filtroStatus, filtroNota, filtroBoleto, categoria, modoFiltroData, filtroMes, vencimentoInicio, vencimentoFim, agruparPor } = filtros;
  const { isAdmin, usuario } = useAuth();

  const loadDespesas = async () => {
    try {
      setLoading(true); setErro('');
      const [snapshot, alunosSnapshot, responsaveisSnapshot] = await Promise.all([
        getDocs(collection(db, 'despesas')),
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
  }, []);

  const handleDelete = async () => {
    if (!despesaParaCancelar || !usuario) return;

    const resultado = await excluirDespesa(despesaParaCancelar.id!, usuario.uid, exclusao);
    if (resultado.sucesso) {
      await loadDespesas();
      alert(resultado.mensagem);
      setDespesaParaCancelar(null);
    } else {
      alert(resultado.mensagem);
    }
  };

  const situacao = situacaoFinanceira;
  const mesesDisponiveis = [...new Set(despesas.map(d => dataSaoPaulo(d.dataVencimento).slice(0, 7)))].sort();
  const filteredDespesas = ordenar(despesas.filter(d => {
    const matchStatus = filtroStatus === 'todos' || situacao(d) === filtroStatus;
    const busca = searchTerm.trim().toLowerCase();
    const matchSearch = !busca ||
      d.aluno?.nomeCompleto.toLowerCase().includes(busca) ||
      d.responsavel?.nomeCompleto.toLowerCase().includes(busca);
    const data = dataSaoPaulo(d.dataVencimento);
    
    // Filtro de data por mês ou intervalo
    let matchData = true;
    if (modoFiltroData === 'mes' && filtroMes) {
      matchData = data.slice(0, 7) === filtroMes;
    } else if (modoFiltroData === 'intervalo') {
      matchData = (!vencimentoInicio || data >= vencimentoInicio) && (!vencimentoFim || data <= vencimentoFim);
    }
    
    return (filtroNota === 'todos' || (d.notaFiscalEmitida === true) === (filtroNota === 'sim')) && (filtroBoleto === 'todos' || (d.boletoEmitido === true) === (filtroBoleto === 'sim')) && matchStatus && matchSearch && (!categoria || d.tipo === categoria) && matchData;
  }));
  const paginacao = usePaginacao(filteredDespesas, JSON.stringify([searchTerm, filtroStatus, filtroNota, filtroMes, modoFiltroData, vencimentoInicio, vencimentoFim, agruparPor, ordem, inversa, filtroBoleto, categoria]));
  const podeSelecionar = (d: Despesa) => !!d.id && d.status !== 'cancelado';
  const elegiveis = paginacao.itensPagina.filter(podeSelecionar);
  const despesasSelecionadas = parcelasSelecionadas(despesas, selecionadas);
  const foraDaPagina = despesasSelecionadas.length - elegiveis.filter(d => selecionadas.includes(d.id!)).length;

  // Calcular totalizadores
  const totalValor = filteredDespesas.filter(d => d.status !== 'cancelado').reduce((sum, d) => sum + d.valor, 0);
  const totalPago = filteredDespesas.filter(d => d.status !== 'cancelado').reduce((sum, d) => sum + (d.valorPago ?? (d.status === 'pago' ? d.valor : 0)), 0);
  const haInconsistencias = filteredDespesas.some(inconsistenciaFinanceira);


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
        chave = nomePeriodo(dataSaoPaulo(d.dataVencimento).slice(0, 7));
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

  function getStatusLabel(status: string) {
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

  function getTipoLabel(tipo: string) {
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


  const moeda = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <Layout>
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">Mensalidades</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setLancando(true)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-fisk-600 px-4 text-sm font-medium text-white hover:bg-fisk-700"><Plus size={17} /> Lançar mensalidades</button>
          </div>
        </div>

        <FiltrosCobrancas busca={searchTerm} buscar={setSearchTerm} filtros={filtros} aplicar={setFiltros}
          meses={mesesDisponiveis} material={false} />

        <div className="my-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1">
          <h2 className="text-sm font-medium text-neutral-700">{filteredDespesas.length} {filteredDespesas.length === 1 ? 'cobrança' : 'cobranças'}</h2>
          {erro ? <p role="alert" className="text-sm text-red-700">{erro} <button onClick={() => void loadDespesas()} className="font-medium underline">Tentar novamente</button></p> : loading ? <p className="text-sm text-neutral-500">Carregando totais...</p> : haInconsistencias ? <p role="alert" className="text-sm text-red-700">Totais indisponíveis: existem cobranças que precisam de revisão.</p> : (
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm tabular-nums">
              <div><span className="text-neutral-500">Total </span><span className="font-semibold text-neutral-900">{moeda(totalValor)}</span></div>
              <div><span className="text-neutral-500">Recebido </span><span className="font-semibold text-emerald-700">{moeda(totalPago)}</span></div>
              <div><span className="text-neutral-500">A receber </span><span className="font-semibold text-neutral-900">{moeda(totalValor - totalPago)}</span></div>
            </div>
          )}
        </div>

        {!erro && <section aria-label="Lista de cobranças" className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)]">
          {usuario && <BaixaEmLote processando={processandoLote} setProcessando={setProcessandoLote} foraDaPagina={foraDaPagina} editando={editandoLote} setEditando={setEditandoLote} loading={loading} selecionar={setSelecionadas} despesas={despesasSelecionadas} usuarioId={usuario.uid} onSaved={idsConcluidos => { setSelecionadas(atual => idsConcluidos ? atual.filter(id => !idsConcluidos.includes(id)) : []); void loadDespesas(); }} />}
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
                const idsGrupo = despesasGrupo.filter(podeSelecionar).map(d => d.id!);
                const agrupado = agruparPor !== 'nenhum';
                const Container = agrupado ? 'details' : 'div';
                return (
                  <Container key={nomeGrupo} className="group border-b border-neutral-100 last:border-b-0">
                    {agrupado && <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 bg-neutral-50/80 px-3 py-2 text-sm hover:bg-neutral-100/80 [&::-webkit-details-marker]:hidden">
                      <ChevronDown size={16} className="text-neutral-400 transition-transform group-open:rotate-180" />
                      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2"><p className="font-semibold text-neutral-800">{capitalizarPalavrasLongas(agruparPor === 'responsavel' ? despesasGrupo[0].responsavel?.nomeCompleto || 'Sem responsável' : nomeGrupo)}</p><p className="text-xs text-neutral-500">{new Set(despesasGrupo.map(d => d.alunoId)).size} aluno(s) · {despesasGrupo.length} cobrança(s)</p></div>
                      {despesasGrupo.some(inconsistenciaFinanceira) ? <span className="text-xs text-red-700">Totais indisponíveis: revisão necessária</span> : <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-neutral-500"><span>Total <strong className="ml-1 text-neutral-800">{moeda(subtotal)}</strong></span><span>Recebido <strong className="ml-1 text-emerald-700">{moeda(recebido)}</strong></span><span>A receber <strong className="ml-1 text-neutral-800">{moeda(subtotal - recebido)}</strong></span><span>Vencido <strong className="ml-1 text-red-700">{moeda(vencido)}</strong></span></div>}
                    </summary>}
                    <Tabela larguras={[34, 166, 144, 119, 100, 145, 130, 98, 174]} className="tabela-cobrancas text-left text-sm">
                      <thead className="bg-neutral-50/70 text-[11px] font-semibold text-neutral-500"><tr>
                        <th className="w-12 px-4 text-center"><input className="h-4 w-4 cursor-pointer rounded border-stone-300 accent-fisk-600 focus:ring-fisk-500" type="checkbox" disabled={processandoLote || !idsGrupo.length}
                          aria-label={agrupado ? 'Selecionar cobranças visíveis do grupo' : 'Selecionar todas as cobranças visíveis'}
                          checked={idsGrupo.length > 0 && idsGrupo.every(id => selecionadas.includes(id))}
                          onChange={e => {
                            const marcado = e.currentTarget.checked;
                            setSelecionadas(atual => marcado ? [...new Set([...atual, ...idsGrupo])] : atual.filter(id => !idsGrupo.includes(id)));
                          }} /></th>
                        {cabecalho('Aluno/Responsável', 'px-5 py-3 text-left')}
                        {cabecalho('Tipo/Cobrança/Ano')}
                        {cabecalho('Valor', 'px-4 py-3 text-right')}
                        {cabecalho('Vencimento')}
                        {cabecalho('Documentos')}
                        {cabecalho('Situação')}
                        {cabecalho('Pagamento')}
                        <th scope="col" className="px-5 py-3 text-right">Ações</th>
                      </tr></thead>
                      <tbody className="divide-y divide-neutral-100">
                        {despesasGrupo.map(despesa => <tr key={despesa.id} className="transition-colors hover:bg-neutral-50/70">
                          <td className="w-12 px-4 text-center align-middle"><input className="h-4 w-4 cursor-pointer rounded border-stone-300 accent-fisk-600 focus:ring-fisk-500" type="checkbox" aria-label={`Selecionar cobrança de ${despesa.aluno?.nomeCompleto || "aluno"}`} disabled={processandoLote || !podeSelecionar(despesa)} checked={selecionadas.includes(despesa.id!)} onChange={e => { const marcado = e.currentTarget.checked; const id = despesa.id!; setSelecionadas(atual => marcado ? [...new Set([...atual, id])] : atual.filter(item => item !== id)); }} /></td><td className="px-5 py-4"><div title={despesa.aluno?.nomeCompleto} className="font-medium text-neutral-900">{capitalizarPalavrasLongas(despesa.aluno?.nomeCompleto || 'Aluno não encontrado')}</div><div title={despesa.responsavel?.nomeCompleto} className="mt-0.5 text-xs text-neutral-500">{capitalizarPalavrasLongas(despesa.responsavel?.nomeCompleto || 'Responsável não encontrado')}</div></td>
                          <td className="px-4 py-4"><div title={despesa.titulo} className="text-neutral-800">{despesa.titulo || getTipoLabel(despesa.tipo)}</div><div className="text-xs text-neutral-500">Ano letivo {despesa.anoLetivo}</div></td>
                          <td className="whitespace-nowrap px-4 py-4 text-right tabular-nums"><div className="font-semibold tabular-nums text-neutral-900">{moeda(despesa.valor)}</div>{!!despesa.valorPago && despesa.valorPago > 0 && <div className="mt-0.5 text-xs text-emerald-700" title={`Recebido ${moeda(despesa.valorPago)}`}>Pago {moeda(despesa.valorPago)}</div>}</td>
                          <td className="whitespace-nowrap px-4 py-4 text-neutral-600">{despesa.dataVencimento.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</td>
                          <td className="px-4 py-4"><DocumentosCobranca despesa={despesa} boleto={despesa.tipo === 'mensalidade'} onChange={(campo, valor) => setDespesas(anteriores => anteriores.map(item => item.id === despesa.id ? { ...item, [campo]: valor } : item))} /></td>
                          <td className="whitespace-nowrap px-4 py-4"><span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${getStatusColor(situacao(despesa))}`}>{inconsistenciaFinanceira(despesa) ? 'Revisão necessária' : getStatusLabel(situacao(despesa))}{situacao(despesa) === 'parcial' && vencida(despesa) ? ' · vencido' : ''}</span></td>
                          <td className="whitespace-nowrap px-4 py-4 text-neutral-500">{despesa.dataPagamento?.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) || '—'}</td>
                          <td className="whitespace-nowrap px-5 py-4 text-right text-xs font-medium"><div className="flex items-center justify-end gap-2"><AcaoLink to={`/financeiro/despesas/${despesa.id}`} icone={<Eye size={14} />} title="Ver"><span className="sr-only">Ver</span></AcaoLink>{situacao(despesa) !== 'cancelado' && (despesasSelecionadas.length > 1 && selecionadas.includes(despesa.id!)
                            ? <AcaoBotao onClick={() => setEditandoLote(true)} icone={<Pencil size={14} />} title={`Editar selecionadas (${despesasSelecionadas.length})`}><span className="sr-only">Editar ({despesasSelecionadas.length})</span></AcaoBotao>
                            : <AcaoBotao onClick={() => setEditando(despesa)} icone={<Pencil size={14} />} title="Editar"><span className="sr-only">Editar</span></AcaoBotao>)}{!inconsistenciaFinanceira(despesa) && situacao(despesa) !== 'pago' && situacao(despesa) !== 'cancelado' && <AcaoBotao onClick={() => setPagamento(despesa)} variante="destaque" icone={<CircleDollarSign size={14} />} title="Receber"><span className="sr-only">Receber</span></AcaoBotao>}{isAdmin && situacao(despesa) !== 'cancelado' && <AcaoBotao onClick={() => { setExclusao(false); setDespesaParaCancelar(despesa); }} variante="perigo" icone={<XCircle size={14} />} title="Cancelar"><span className="sr-only">Cancelar</span></AcaoBotao>}
                            {isAdmin && <AcaoBotao onClick={() => { setExclusao(true); setDespesaParaCancelar(despesa); }} variante="perigo" icone={<Trash2 size={14} />} title="Excluir"><span className="sr-only">Excluir</span></AcaoBotao>}
                          </div></td>
                        </tr>)}
                      </tbody>
                    </Tabela>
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
          exclusao={exclusao}
          titulo={exclusao ? 'Excluir cobrança' : 'Cancelar cobrança'}
          descricao={exclusao
            ? `Excluir apenas esta parcela de ${despesaParaCancelar.valor.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}, com vencimento em ${despesaParaCancelar.dataVencimento.toLocaleDateString('pt-BR', {timeZone: 'America/Sao_Paulo'})}? Ela sairá das listas e o histórico será preservado.`
            : 'O cancelamento será registrado permanentemente no histórico.'}
          onConfirmar={handleDelete}
          onCancelar={() => setDespesaParaCancelar(null)}
        />
      )}
    </Layout>
  );
}
