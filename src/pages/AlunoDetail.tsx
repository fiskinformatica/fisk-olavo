import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { ArrowLeft, BookOpen, CircleDollarSign, Pencil, Plus, UserRound, X } from 'lucide-react';
import { Layout } from '../components/Layout';
import LancamentoMensalidades from './LancamentoMensalidades';
import { AcaoBotao, AcaoLink } from '../components/ui/Acao';
import { DataNascimento } from '../components/DataNascimento';
import { MaskedInput, MASKS } from '../components/MaskedInput';
import { ModalPagamento } from '../components/ModalPagamento';
import { SituacaoDocumentos } from '../components/SituacaoDocumentos';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { db } from '../lib/firebase';
import { atualizarAluno } from '../services/crudService';
import { Aluno, Despesa, Responsavel } from '../types';
import { dataCivilParaCampo, dataCivilParaDate } from '../utils/dataCivil';
import { capitalizarPalavrasLongas, formatCPF, formatPhone, formatRG, unformatCPF } from '../utils/formatters';
import { inconsistenciaFinanceira, pagoCentavos, saldoCentavos, situacaoFinanceira, vencida } from '../utils/financeiro';

export function AlunoDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const localizacao = useLocation();
  const { usuario } = useAuth();
  const toast = useToast();
  const [aluno, setAluno] = useState<Aluno | null>(null);
  const [responsavel, setResponsavel] = useState<Responsavel | null>(null);
  const [despesas, setDespesas] = useState<Despesa[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [editando, setEditando] = useState(() => new URLSearchParams(localizacao.search).get('editar') === '1');
  const [salvando, setSalvando] = useState(false);
  const [lancando, setLancando] = useState<'mensalidade' | 'material' | null>(null);
  const [pagamento, setPagamento] = useState<Despesa | null>(null);
  const [form, setForm] = useState({ nomeCompleto: '', cpf: '', rg: '', email: '', dataNascimento: '', status: 'ativo' as 'ativo' | 'inativo' });
  const origem = (localizacao.state as { from?: unknown } | null)?.from;
  const voltar = typeof origem === 'string' && origem.startsWith('/') && !origem.startsWith('//') && !origem.startsWith('/visualizacao') ? origem : '/alunos';

  const loadData = async () => {
    if (!id) { setErro('Aluno não encontrado.'); setLoading(false); return; }
    try {
      setErro('');
      const alunoDoc = await getDoc(doc(db, 'alunos', id));
      if (!alunoDoc.exists()) { setAluno(null); setErro('Aluno não encontrado.'); return; }
      const data = alunoDoc.data();
      const nascimento = data.dataNascimento?.toDate();
      const dadosAluno = { id: alunoDoc.id, ...data, dataNascimento: nascimento || new Date(NaN), criadoEm: data.criadoEm?.toDate() || new Date(), atualizadoEm: data.atualizadoEm?.toDate() || new Date() } as Aluno;
      const [respDoc, despesasSnap] = await Promise.all([
        data.responsavelId ? getDoc(doc(db, 'responsaveis', data.responsavelId)) : Promise.resolve(null),
        getDocs(query(collection(db, 'despesas'), where('alunoId', '==', id))),
      ]);
      setAluno(dadosAluno);
      setForm({ nomeCompleto: dadosAluno.nomeCompleto || '', cpf: dadosAluno.cpf || '', rg: dadosAluno.rg || '', email: dadosAluno.email || '', dataNascimento: nascimento ? dataCivilParaCampo(nascimento) : '', status: dadosAluno.status === 'inativo' ? 'inativo' : 'ativo' });
      setResponsavel(respDoc?.exists() ? { id: respDoc.id, ...respDoc.data() } as Responsavel : null);
      setDespesas(despesasSnap.docs.map(item => {
        const dados = item.data();
        return { id: item.id, ...dados, dataVencimento: dados.dataVencimento?.toDate(), dataPagamento: dados.dataPagamento?.toDate() } as Despesa;
      }).filter(d => !d.excluido).sort((a, b) => (b.dataVencimento?.getTime() || 0) - (a.dataVencimento?.getTime() || 0)));
    } catch (error) {
      console.error('Erro ao carregar aluno:', error);
      setErro('Não foi possível carregar os dados do aluno. Tente novamente.');
    } finally { setLoading(false); }
  };

  useEffect(() => { void loadData(); }, [id]);

  const salvar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!id || salvando) return;
    if (!form.dataNascimento) { toast.error('Informe uma data de nascimento válida.'); return; }
    setSalvando(true);
    try {
      const resultado = await atualizarAluno(id, { nomeCompleto: capitalizarPalavrasLongas(form.nomeCompleto.trim()), cpf: unformatCPF(form.cpf), rg: form.rg.trim().toUpperCase(), email: form.email.trim(), dataNascimento: dataCivilParaDate(form.dataNascimento), status: form.status });
      if (!resultado.sucesso) { toast.error(resultado.mensagem); return; }
      toast.success('Dados do aluno atualizados.');
      setEditando(false);
      await loadData();
    } catch { toast.error('Não foi possível salvar os dados.'); } finally { setSalvando(false); }
  };

  const validas = despesas.filter(d => d.status !== 'cancelado');
  const inconsistentes = validas.some(d => !d.dataVencimento || inconsistenciaFinanceira(d));
  const totalPago = validas.reduce((s, d) => s + pagoCentavos(d), 0);
  const totalPendente = validas.reduce((s, d) => s + saldoCentavos(d), 0);
  const totalVencido = validas.filter(d => d.dataVencimento && vencida(d)).reduce((s, d) => s + saldoCentavos(d), 0);
  const moeda = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const input = 'mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm';
  const card = 'rounded-2xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)]';
  const situacoes = { pago: 'Pago', pendente: 'Pendente', atrasado: 'Vencido', parcial: 'Parcial', cancelado: 'Cancelado' };

  return <Layout><div className="mx-auto max-w-6xl">
    <button type="button" onClick={() => navigate(voltar)} className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-stone-500 hover:text-fisk-700"><ArrowLeft size={16} /> Voltar</button>
    {loading ? <div className="h-52 animate-pulse rounded-2xl bg-stone-100" /> : erro ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{erro} <button type="button" onClick={() => void loadData()} className="underline">Tentar novamente</button></p> : aluno && <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-fisk-600">Alunos</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">{capitalizarPalavrasLongas(aluno.nomeCompleto)}</h1><p className="mt-1 text-sm text-stone-500">Dados e cobranças do aluno</p></div><AcaoBotao onClick={() => setEditando(!editando)} icone={editando ? <X size={14} /> : <Pencil size={14} />}>{editando ? 'Fechar edição' : 'Editar dados'}</AcaoBotao></div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-4">
          <section className={card}><div className="flex items-center gap-3 border-b border-stone-100 px-5 py-4"><span className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-fisk-600"><UserRound size={18} /></span><div><h2 className="text-sm font-semibold text-stone-900">Dados do aluno</h2><p className="mt-0.5 text-xs text-stone-500">Informações cadastrais</p></div></div>
            {editando ? <form onSubmit={salvar} className="space-y-4 p-5"><div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-stone-700">Nome completo<input value={form.nomeCompleto} onChange={e => setForm({ ...form, nomeCompleto: e.target.value })} required className={input} /></label>
              <label className="block text-sm font-medium text-stone-700">CPF<MaskedInput mask={MASKS.CPF} value={form.cpf} onChange={e => setForm({ ...form, cpf: e.target.value })} className={input} /></label>
              <label className="block text-sm font-medium text-stone-700">RG<input value={form.rg} onChange={e => setForm({ ...form, rg: formatRG(e.target.value.toUpperCase()) })} className={input} /></label>
              <label className="block text-sm font-medium text-stone-700">E-mail<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className={input} /></label>
              <DataNascimento value={form.dataNascimento} onChange={dataNascimento => setForm(atual => ({ ...atual, dataNascimento }))} required />
              <label className="block text-sm font-medium text-stone-700">Situação<select value={form.status} onChange={e => setForm({ ...form, status: e.target.value as 'ativo' | 'inativo' })} className={input}><option value="ativo">Ativo</option><option value="inativo">Inativo</option></select></label>
            </div><div className="flex justify-end gap-2 border-t border-stone-100 pt-4"><AcaoBotao onClick={() => { setEditando(false); void loadData(); }}>Cancelar</AcaoBotao><button type="submit" disabled={salvando} className="rounded-xl bg-fisk-600 px-4 py-2 text-sm font-medium text-white hover:bg-fisk-700 disabled:opacity-50">{salvando ? 'Salvando...' : 'Salvar alterações'}</button></div></form> : <div className="grid gap-4 p-5 text-sm sm:grid-cols-2"><div><p className="text-xs text-stone-500">CPF</p><p className="mt-1 font-medium text-stone-800">{formatCPF(aluno.cpf || '') || 'Não informado'}</p></div><div><p className="text-xs text-stone-500">RG</p><p className="mt-1 font-medium text-stone-800">{formatRG(aluno.rg || '') || 'Não informado'}</p></div><div><p className="text-xs text-stone-500">E-mail</p><p className="mt-1 font-medium text-stone-800">{aluno.email || 'Não informado'}</p></div><div><p className="text-xs text-stone-500">Data de nascimento</p><p className="mt-1 font-medium text-stone-800">{Number.isFinite(aluno.dataNascimento.getTime()) ? dataCivilParaCampo(aluno.dataNascimento).split('-').reverse().join('/') : 'Não informada'}</p></div><div><p className="text-xs text-stone-500">Situação</p><p className="mt-1 font-medium text-stone-800">{aluno.status === 'inativo' ? 'Inativo' : 'Ativo'}</p></div></div>}
          </section>
          <section className={`${card} overflow-hidden`}><div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-5 py-4"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-fisk-600"><CircleDollarSign size={18} /></span><div><h2 className="text-sm font-semibold text-stone-900">Financeiro</h2><p className="mt-0.5 text-xs text-stone-500">Todas as cobranças do aluno</p></div></div><div className="flex flex-wrap gap-2"><AcaoBotao onClick={() => setLancando('mensalidade')} icone={<Plus size={14} />}>Mensalidade</AcaoBotao><AcaoBotao onClick={() => setLancando('material')} icone={<BookOpen size={14} />}>Material</AcaoBotao></div></div>
            {inconsistentes ? <p role="alert" className="p-5 text-sm text-red-700">Há cobranças com dados inconsistentes. Revise-as antes de usar os totais.</p> : <div className="grid grid-cols-3 gap-3 border-b border-stone-100 p-5">{[['Recebido', totalPago], ['A receber', totalPendente], ['Vencido', totalVencido]].map(([label, valor]) => <div key={label} className="rounded-xl bg-stone-50 p-3"><p className="text-xs text-stone-500">{label}</p><p className="mt-1 text-sm font-semibold tabular-nums text-stone-900">{moeda(valor as number)}</p></div>)}</div>}
            {despesas.length ? <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead className="bg-stone-50/70 text-[11px] uppercase tracking-wider text-stone-500"><tr><th className="px-5 py-3">Cobrança</th><th className="px-3 py-3">Vencimento</th><th className="px-3 py-3">Situação</th><th className="px-3 py-3">Saldo</th><th className="px-3 py-3">Documentos</th><th className="px-5 py-3 text-right">Ações</th></tr></thead><tbody className="divide-y divide-stone-100">{despesas.map(d => { const situacao = d.dataVencimento ? situacaoFinanceira(d) : null; return <tr key={d.id}><td className="px-5 py-3"><p className="font-medium text-stone-800">{d.titulo || (d.tipo === 'mensalidade' ? 'Mensalidade' : d.tipo === 'material' ? 'Material didático' : d.tipo === 'adesao' ? 'Adesão' : 'Cobrança')}</p><p className="text-xs text-stone-400">{d.referencia}</p></td><td className="whitespace-nowrap px-3 py-3 text-stone-600">{d.dataVencimento ? d.dataVencimento.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : 'Não informado'}</td><td className="whitespace-nowrap px-3 py-3 text-stone-600">{inconsistenciaFinanceira(d) || !situacao ? 'Revisão necessária' : situacoes[situacao]}{situacao === 'parcial' && vencida(d) ? ' · vencido' : ''}</td><td className="whitespace-nowrap px-3 py-3 tabular-nums text-stone-700">{d.status === 'cancelado' ? '—' : moeda(saldoCentavos(d))}</td><td className="px-3 py-3"><SituacaoDocumentos despesa={d} /></td><td className="px-5 py-3"><div className="flex justify-end gap-2"><AcaoLink to={`/financeiro/despesas/${d.id}`} state={{ from: `/alunos/${id}` }}>Ver</AcaoLink>{situacao && situacao !== 'pago' && situacao !== 'cancelado' && !inconsistenciaFinanceira(d) && <AcaoBotao variante="destaque" onClick={() => setPagamento(d)}>Receber</AcaoBotao>}</div></td></tr>; })}</tbody></table></div> : <p className="p-8 text-center text-sm text-stone-500">Nenhuma cobrança cadastrada.</p>}
          </section>
        </div>
        <aside className={card}><div className="border-b border-stone-100 p-5"><h2 className="text-sm font-semibold text-stone-900">Responsável</h2></div><div className="space-y-3 p-5 text-sm">{responsavel ? <><p className="font-semibold text-stone-800">{capitalizarPalavrasLongas(responsavel.nomeCompleto)}</p><div><p className="text-xs text-stone-500">Telefone</p><p className="mt-1 text-stone-700">{formatPhone(responsavel.telefone || '') || 'Não informado'}</p></div><div><p className="text-xs text-stone-500">CPF</p><p className="mt-1 text-stone-700">{formatCPF(responsavel.cpf || '') || 'Não informado'}</p></div><Link to={`/responsaveis/${responsavel.id}`} className="inline-flex text-xs font-semibold text-fisk-700 hover:underline">Ver responsável</Link></> : <p className="text-stone-500">Responsável não encontrado.</p>}</div></aside>
      </div>
      {lancando && <LancamentoMensalidades emModal tipoInicial={lancando} alunoIdInicial={id} responsavelIdInicial={aluno.responsavelId} onClose={() => { setLancando(null); void loadData(); }} onSaved={() => { setLancando(null); void loadData(); }} />}
      {pagamento && usuario && <ModalPagamento despesa={pagamento} aluno={aluno.nomeCompleto} responsavel={responsavel?.nomeCompleto || 'Responsável'} usuarioId={usuario.uid} onClose={() => setPagamento(null)} onSaved={() => { setPagamento(null); void loadData(); }} />}
    </>}
  </div></Layout>;
}
