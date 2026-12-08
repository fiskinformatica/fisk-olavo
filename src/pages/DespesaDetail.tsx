import * as mascaraExibicao from '../utils/formatters';
import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { AcaoBotao } from '../components/ui/Acao';
import { ArrowLeft, CircleDollarSign, Pencil, Receipt, Save, X } from 'lucide-react';
import { doc, getDoc, collection, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Despesa, Aluno, Responsavel, HistoricoPagamento, Usuario } from '../types';
import { buscarHistoricoPagamentos, estornarPagamento } from '../services/pagamentosService';
import { useAuth } from '../contexts/AuthContext';
import { pagoCentavos, saldoCentavos, situacaoFinanceira, vencida, dataSaoPaulo } from '../utils/financeiro';
import { ModalPagamento } from '../components/ModalPagamento';
import { SituacaoDocumentos } from '../components/SituacaoDocumentos';
import { DataNascimento } from '../components/DataNascimento';
import { atualizarDespesa } from '../services/crudService';
import { useToast } from '../contexts/ToastContext';

export function DespesaDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const localizacao = useLocation();
  const { isAdmin, usuario } = useAuth();
  const toast = useToast();
  const [estornando, setEstornando] = useState(false);
  const [despesa, setDespesa] = useState<Despesa | null>(null);
  const [aluno, setAluno] = useState<Aluno | null>(null);
  const [responsavel, setResponsavel] = useState<Responsavel | null>(null);
  const [historico, setHistorico] = useState<HistoricoPagamento[]>([]);
  const [usuarioCriador, setUsuarioCriador] = useState<string>('');
  const [usuarioAtualizador, setUsuarioAtualizador] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [editando, setEditando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [pagamento, setPagamento] = useState<(Despesa & { aluno?: Aluno; responsavel?: Responsavel }) | null>(null);
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const [formData, setFormData] = useState({
    responsavelId: '',
    alunoId: '',
    tipo: 'mensalidade' as 'mensalidade' | 'material' | 'adesao' | 'outra',
    valor: '',
    dataVencimento: '',
    referencia: '',
    observacoes: '',
    titulo: '',
  });
  const origem = (localizacao.state as { from?: unknown } | null)?.from;
  const voltar = typeof origem === 'string' && origem.startsWith('/') && !origem.startsWith('//') ? origem : despesa?.tipo === 'material' ? '/financeiro/materiais' : '/financeiro/despesas';

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      const [despesaDoc, alunosSnap, responsaveisSnap] = await Promise.all([
        getDoc(doc(db, 'despesas', id!)),
        getDocs(collection(db, 'alunos')),
        getDocs(collection(db, 'responsaveis')),
      ]);
      
      if (!despesaDoc.exists()) {
        alert('Despesa não encontrada');
        navigate('/financeiro/despesas');
        return;
      }

      const despesaData = {
        id: despesaDoc.id,
        ...despesaDoc.data(),
        dataVencimento: despesaDoc.data().dataVencimento?.toDate() || new Date(),
        dataPagamento: despesaDoc.data().dataPagamento?.toDate(),
        criadoEm: despesaDoc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: despesaDoc.data().atualizadoEm?.toDate() || new Date(),
      } as Despesa;

      setDespesa(despesaData);

      // Processar alunos
      const alunosData: Aluno[] = alunosSnap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        dataNascimento: doc.data().dataNascimento?.toDate() || new Date(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      } as Aluno));
      setAlunos(alunosData.sort((a, b) => a.nomeCompleto.localeCompare(b.nomeCompleto)));

      // Processar responsáveis
      const responsaveisData = responsaveisSnap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as Responsavel[];
      setResponsaveis(responsaveisData.sort((a, b) => a.nomeCompleto.localeCompare(b.nomeCompleto)));

      // Encontrar aluno e responsável atuais
      const alunoAtual = alunosData.find(a => a.id === despesaData.alunoId);
      const respAtual = responsaveisData.find(r => r.id === despesaData.responsavelId);
      
      if (alunoAtual) setAluno(alunoAtual);
      if (respAtual) setResponsavel(respAtual);

      // Inicializar formData
      setFormData({
        responsavelId: despesaData.responsavelId || '',
        alunoId: despesaData.alunoId || '',
        tipo: despesaData.tipo || 'mensalidade',
        valor: despesaData.valor?.toString() || '',
        dataVencimento: despesaData.dataVencimento ? dataSaoPaulo(despesaData.dataVencimento) : '',
        referencia: despesaData.referencia || '',
        observacoes: despesaData.observacoes || '',
        titulo: despesaData.titulo || '',
      });

      // Carregar usuário criador
      if (isAdmin && despesaData.criadoPor) {
        const usuarioDoc = await getDoc(doc(db, 'usuarios', despesaData.criadoPor));
        if (usuarioDoc.exists()) {
          const userData = usuarioDoc.data() as Usuario;
          setUsuarioCriador(userData.nome);
        } else {
          setUsuarioCriador('Usuário não encontrado');
        }
      }

      // Carregar usuário atualizador
      if (isAdmin && despesaData.atualizadoPor) {
        const usuarioDoc = await getDoc(doc(db, 'usuarios', despesaData.atualizadoPor));
        if (usuarioDoc.exists()) {
          const userData = usuarioDoc.data() as Usuario;
          setUsuarioAtualizador(userData.nome);
        } else {
          setUsuarioAtualizador('Usuário não encontrado');
        }
      }

      // Carregar histórico de pagamentos
      const hist = await buscarHistoricoPagamentos(id!);
      setHistorico(hist);
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
      alert('Erro ao carregar dados');
    } finally {
      setLoading(false);
    }
  };

  const handleSalvar = async () => {
    if (salvando || !despesa) return;
    setSalvando(true);

    try {
      const resultado = await atualizarDespesa(despesa.id!, {
        responsavelId: formData.responsavelId,
        alunoId: formData.alunoId,
        tipo: formData.tipo,
        valor: parseFloat(formData.valor),
        dataVencimento: new Date(`${formData.dataVencimento}T12:00:00-03:00`),
        referencia: formData.referencia,
        observacoes: formData.observacoes,
        titulo: formData.titulo || undefined,
      });

      if (resultado.sucesso) {
        toast.success('Despesa atualizada com sucesso!');
        setEditando(false);
        await loadData();
      } else {
        toast.error(resultado.mensagem);
      }
    } catch (error) {
      console.error('Erro ao atualizar despesa:', error);
      toast.error('Erro ao atualizar despesa');
    } finally {
      setSalvando(false);
    }
  };

  const handleCancelarEdicao = () => {
    if (despesa) {
      setFormData({
        responsavelId: despesa.responsavelId || '',
        alunoId: despesa.alunoId || '',
        tipo: despesa.tipo || 'mensalidade',
        valor: despesa.valor?.toString() || '',
        dataVencimento: despesa.dataVencimento ? dataSaoPaulo(despesa.dataVencimento) : '',
        referencia: despesa.referencia || '',
        observacoes: despesa.observacoes || '',
        titulo: despesa.titulo || '',
      });
    }
    setEditando(false);
  };

  const handleAlunoChange = (alunoId: string) => {
    const alunoSelecionado = alunos.find((a) => a.id === alunoId);
    setFormData({
      ...formData,
      alunoId,
      responsavelId: alunoSelecionado?.responsavelId || formData.responsavelId,
    });
  };

  const valorRestante = despesa ? saldoCentavos(despesa) / 100 : 0;
  const situacao = despesa ? situacaoFinanceira(despesa) : 'pendente';
  const handleEstorno = async (pagamentoId: string) => {
    if (estornando || !id || !usuario) return;
    const motivo = window.prompt('Motivo do estorno administrativo (não realiza devolução bancária):');
    if (!motivo?.trim() || !window.confirm('Confirmar o estorno deste pagamento?')) return;
    setEstornando(true);
    try {
      const resultado = await estornarPagamento(id, pagamentoId, motivo, usuario.uid);
      alert(resultado.mensagem);
      if (resultado.sucesso) await loadData();
    } finally { setEstornando(false); }
  };
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pago': return 'bg-green-100 text-green-800';
      case 'atrasado': return 'bg-red-100 text-red-800';
      default: return 'bg-yellow-100 text-yellow-800';
    }
  };

  const getMetodoPagamentoLabel = (metodo?: string) => {
    const metodos: Record<string, string> = {
      dinheiro: 'Dinheiro',
      pix: 'PIX',
      cartao_credito: 'Cartão de Crédito',
      cartao_debito: 'Cartão de Débito',
      boleto: 'Boleto',
      transferencia: 'Transferência',
      link: 'Link',
    };
    return metodo ? metodos[metodo] || metodo : '-';
  };

  const card = 'rounded-2xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)]';
  const moeda = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const campo = 'w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-800 outline-none transition focus:border-fisk-600 focus:bg-white focus:ring-4 focus:ring-fisk-600/10';
  const rotulo = 'text-xs text-stone-500 mb-1 block';

  return (
    <Layout>
      <div className="mx-auto max-w-6xl">
        <button type="button" onClick={() => navigate(voltar)} className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-stone-500 hover:text-fisk-700"><ArrowLeft size={16} /> Voltar</button>
        
        {loading ? (
          <div className="h-52 animate-pulse rounded-2xl bg-stone-100" />
        ) : !despesa ? (
          <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">Despesa não encontrada</p>
        ) : (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-fisk-600">Financeiro</p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">
                  {despesa.titulo || (despesa.tipo === 'adesao' ? 'Adesão' : despesa.tipo === 'mensalidade' ? 'Mensalidade' : despesa.tipo === 'material' ? 'Material didático' : 'Cobrança')}
                </h1>
                <p className="mt-1 text-sm text-stone-500">Detalhes da cobrança · {despesa.referencia}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {editando ? (
                  <>
                    <AcaoBotao onClick={handleCancelarEdicao} icone={<X size={14} />}>
                      Cancelar
                    </AcaoBotao>
                    <AcaoBotao onClick={handleSalvar} variante="destaque" icone={<Save size={14} />} disabled={salvando}>
                      {salvando ? 'Salvando...' : 'Salvar'}
                    </AcaoBotao>
                  </>
                ) : (
                  <>
                    {situacao !== 'pago' && situacao !== 'cancelado' && !despesa.excluido && (
                      <AcaoBotao onClick={() => setPagamento({ ...despesa, aluno: aluno || undefined, responsavel: responsavel || undefined })} variante="destaque" icone={<CircleDollarSign size={14} />}>
                        Receber
                      </AcaoBotao>
                    )}
                    <AcaoBotao onClick={() => setEditando(true)} icone={<Pencil size={14} />}>
                      Editar
                    </AcaoBotao>
                  </>
                )}
              </div>
            </div>

            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
              <div className="min-w-0 space-y-4">
                <section className={card}>
                  <div className="flex items-center gap-3 border-b border-stone-100 px-5 py-4">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-fisk-600"><Receipt size={18} /></span>
                    <div>
                      <h2 className="text-sm font-semibold text-stone-900">Informações da cobrança</h2>
                      <p className="mt-0.5 text-xs text-stone-500">Dados financeiros</p>
                    </div>
                  </div>
                  <div className="grid gap-4 p-5 text-sm sm:grid-cols-2">
                    <div>
                      <label className={rotulo}>Tipo</label>
                      {editando ? (
                        <select value={formData.tipo} onChange={(e) => setFormData({ ...formData, tipo: e.target.value as any })} className={campo}>
                          <option value="mensalidade">Mensalidade</option>
                          <option value="material">Material didático</option>
                          <option value="adesao">Adesão</option>
                          <option value="outra">Outra</option>
                        </select>
                      ) : (
                        <p className="mt-1 font-medium text-stone-800">
                          {despesa.tipo === 'adesao' ? 'Adesão' : despesa.tipo === 'mensalidade' ? 'Mensalidade' : despesa.tipo === 'material' ? 'Material didático' : 'Outra'}
                        </p>
                      )}
                    </div>
                    {formData.tipo === 'material' && editando && (
                      <div>
                        <label className={rotulo}>Título/Descrição</label>
                        <input type="text" value={formData.titulo} onChange={(e) => setFormData({ ...formData, titulo: e.target.value })} placeholder="Ex: Kit de livros" className={campo} />
                      </div>
                    )}
                    <div>
                      <label className={rotulo}>Referência</label>
                      {editando ? (
                        <input type="text" value={formData.referencia} onChange={(e) => setFormData({ ...formData, referencia: e.target.value })} required placeholder="Ex: 2027-02" className={campo} />
                      ) : (
                        <p className="mt-1 font-medium text-stone-800">{despesa.referencia}</p>
                      )}
                    </div>
                    <div>
                      <p className="text-xs text-stone-500">Situação</p>
                      <span className={`mt-1 inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${getStatusColor(situacao)}`}>
                        {{ pago: 'Pago', atrasado: 'Vencido', pendente: 'Pendente', parcial: 'Parcial', cancelado: 'Cancelado' }[situacao]}{situacao === 'parcial' && vencida(despesa) ? ' · vencido' : ''}
                      </span>
                    </div>
                    <div>
                      <label className={rotulo}>Data de Vencimento</label>
                      {editando ? (
                        <DataNascimento
                          value={formData.dataVencimento}
                          onChange={(valor) => setFormData({ ...formData, dataVencimento: valor })}
                          id="data-vencimento-edicao"
                          required={true}
                        />
                      ) : (
                        <p className="mt-1 font-medium text-stone-800">{despesa.dataVencimento.toLocaleDateString('pt-BR')}</p>
                      )}
                    </div>
                    <div>
                      <label className={rotulo}>Valor Total</label>
                      {editando ? (
                        <input type="number" step="0.01" min="0.01" value={formData.valor} onChange={(e) => setFormData({ ...formData, valor: e.target.value })} required className={campo} />
                      ) : (
                        <p className="mt-1 text-lg font-semibold tabular-nums text-stone-900">{moeda(despesa.valor)}</p>
                      )}
                    </div>
                    <div>
                      <p className="text-xs text-stone-500">Valor Pago</p>
                      <p className="mt-1 text-lg font-semibold tabular-nums text-emerald-700">{moeda(pagoCentavos(despesa) / 100)}</p>
                    </div>
                    {valorRestante > 0 && (
                      <div>
                        <p className="text-xs text-stone-500">Valor Restante</p>
                        <p className="mt-1 text-lg font-semibold tabular-nums text-red-700">{moeda(valorRestante)}</p>
                      </div>
                    )}
                    {despesa.dataPagamento && (
                      <div>
                        <p className="text-xs text-stone-500">Data do Pagamento</p>
                        <p className="mt-1 font-medium text-stone-800">{despesa.dataPagamento.toLocaleDateString('pt-BR')}</p>
                      </div>
                    )}
                    {despesa.metodoPagamento && (
                      <div>
                        <p className="text-xs text-stone-500">Método de Pagamento</p>
                        <p className="mt-1 font-medium text-stone-800">{getMetodoPagamentoLabel(despesa.metodoPagamento)}</p>
                      </div>
                    )}
                    <div className="sm:col-span-2">
                      <p className="mb-2 text-xs text-stone-500">Documentos</p>
                      <SituacaoDocumentos despesa={despesa} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={rotulo}>Observações</label>
                      {editando ? (
                        <textarea maxLength={formData.tipo === 'material' ? 150 : undefined} value={formData.observacoes} onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })} rows={3} className={campo} placeholder="Informações adicionais" />
                      ) : (
                        <p className="mt-1 font-medium text-stone-800">{despesa.observacoes || '—'}</p>
                      )}
                    </div>
                  </div>
                </section>

                <section className={card}>
                  <div className="border-b border-stone-100 px-5 py-4">
                    <h2 className="text-sm font-semibold text-stone-900">Aluno e Responsável</h2>
                  </div>
                  <div className="grid gap-6 p-5 text-sm sm:grid-cols-2">
                    <div>
                      <label className={rotulo}>Aluno</label>
                      {editando ? (
                        <select value={formData.alunoId} onChange={(e) => handleAlunoChange(e.target.value)} required className={campo}>
                          <option value="">Selecione um aluno</option>
                          {alunos.map((a) => (
                            <option key={a.id} value={a.id}>{a.nomeCompleto}</option>
                          ))}
                        </select>
                      ) : aluno ? (
                        <>
                          <p className="mt-1 font-semibold text-stone-800">{mascaraExibicao.capitalizarPalavrasLongas(aluno.nomeCompleto || '')}</p>
                          <p className="mt-1 text-stone-600">CPF: {mascaraExibicao.formatCPF(aluno.cpf || '')}</p>
                          <Link to={`/alunos/${aluno.id}`} state={{ from: `/financeiro/despesas/${id}` }} className="mt-2 inline-flex text-xs font-semibold text-fisk-700 hover:underline">
                            Ver detalhes →
                          </Link>
                        </>
                      ) : (
                        <p className="mt-1 text-stone-600">—</p>
                      )}
                    </div>
                    <div>
                      <label className={rotulo}>Responsável</label>
                      {editando ? (
                        <select value={formData.responsavelId} onChange={(e) => setFormData({ ...formData, responsavelId: e.target.value })} required className={campo}>
                          <option value="">Selecione um responsável</option>
                          {responsaveis.map((r) => (
                            <option key={r.id} value={r.id}>{r.nomeCompleto}</option>
                          ))}
                        </select>
                      ) : responsavel ? (
                        <>
                          <p className="mt-1 font-semibold text-stone-800">{mascaraExibicao.capitalizarPalavrasLongas(responsavel.nomeCompleto || '')}</p>
                          <p className="mt-1 text-stone-600">CPF: {mascaraExibicao.formatCPF(responsavel.cpf || '')}</p>
                          <p className="mt-1 text-stone-600">Telefone: {mascaraExibicao.formatPhone(responsavel.telefone || '')}</p>
                          <Link to={`/responsaveis/${responsavel.id}`} className="mt-2 inline-flex text-xs font-semibold text-fisk-700 hover:underline">
                            Ver detalhes →
                          </Link>
                        </>
                      ) : (
                        <p className="mt-1 text-stone-600">—</p>
                      )}
                    </div>
                  </div>
                </section>

                {historico.length > 0 && (
                  <section className={card}>
                    <div className="border-b border-stone-100 px-5 py-4">
                      <h2 className="text-sm font-semibold text-stone-900">Histórico de Pagamentos</h2>
                    </div>
                    <div className="space-y-3 p-5">
                      {historico.map((item) => (
                        <div key={item.id} className="rounded-xl border border-stone-200 bg-stone-50/30 p-4">
                          <div className="flex justify-between gap-4">
                            <div className="min-w-0 flex-1">
                              <p className="text-base font-semibold tabular-nums text-stone-900">{moeda(item.valor)}</p>
                              {item.estornadoEm && <p className="mt-1 text-sm text-red-700">Estornado em {item.estornadoEm.toLocaleDateString('pt-BR')}: {item.motivoEstorno}</p>}
                              <p className="mt-1 text-sm text-stone-600">
                                {getMetodoPagamentoLabel(item.metodoPagamento)} · {item.dataPagamento.toLocaleDateString('pt-BR')}
                              </p>
                              {item.observacoes && (
                                <p className="mt-2 text-sm text-stone-600">{item.observacoes}</p>
                              )}
                            </div>
                            <div className="text-right text-xs text-stone-500">
                              <p>Registrado em</p>
                              <p className="mt-0.5">{item.registradoEm.toLocaleDateString('pt-BR')}</p>
                              {isAdmin && !item.estornadoEm && item.id && <button type="button" disabled={estornando} onClick={() => handleEstorno(item.id!)} className="mt-2 text-xs font-medium text-red-700 underline disabled:opacity-50">Estornar</button>}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>

              <aside className={`${card} sticky top-6`}>
                <div className="border-b border-stone-100 p-5">
                  <h2 className="text-sm font-semibold text-stone-900">Auditoria</h2>
                </div>
                <div className="space-y-4 p-5 text-sm">
                  <div>
                    <p className="text-xs text-stone-500">Criado em</p>
                    <p className="mt-1 font-medium text-stone-800">
                      {despesa.criadoEm.toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-stone-500">Última atualização</p>
                    <p className="mt-1 font-medium text-stone-800">
                      {despesa.atualizadoEm.toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  {isAdmin && (
                    <>
                      <div>
                        <p className="text-xs text-stone-500">Criado por</p>
                        <p className="mt-1 font-medium text-stone-800">{usuarioCriador || 'Carregando...'}</p>
                      </div>
                      {despesa.atualizadoPor && (
                        <div>
                          <p className="text-xs text-stone-500">Atualizado por</p>
                          <p className="mt-1 font-medium text-stone-800">{usuarioAtualizador || 'Carregando...'}</p>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </aside>
            </div>

            {pagamento && usuario && <ModalPagamento despesa={pagamento} aluno={pagamento.aluno?.nomeCompleto || 'Aluno'} responsavel={pagamento.responsavel?.nomeCompleto || 'Responsável'} usuarioId={usuario.uid} onClose={() => setPagamento(null)} onSaved={() => { setPagamento(null); void loadData(); }} />}
          </>
        )}
      </div>
    </Layout>
  );
}
