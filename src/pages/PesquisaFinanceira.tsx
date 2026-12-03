import { useEffect, useState } from 'react';
import { Layout } from '../components/Layout';
import { collection, getDocs, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { criarMensalidadesLote } from '../services/despesasService';
import { Aluno, Responsavel, Despesa, TipoDespesa } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { Search, User, Users, Phone, Mail, Plus, DollarSign, Calendar, AlertCircle, CheckCircle, Clock, ChevronDown, ChevronUp } from 'lucide-react';
import { formatCPF, formatPhone, formatCurrency, formatDate } from '../utils/formatters';

interface LinhaFinanceira {
  alunoId: string;
  alunoNome: string;
  alunoCPF: string;
  alunoTurma: string;
  alunoAnoLetivo: string;
  alunoStatus: string;
  responsavelId: string;
  responsavelNome: string;
  responsavelCPF: string;
  responsavelTelefone: string;
  responsavelEmail: string;
  responsavelParentesco: string;
  despesas: Despesa[];
  numeroDespesas: number;
  totalDespesas: number;
  totalPago: number;
  totalPendente: number;
  totalAtrasado: number;
}

const MESES = [
  { value: '01', label: 'Janeiro' },
  { value: '02', label: 'Fevereiro' },
  { value: '03', label: 'Março' },
  { value: '04', label: 'Abril' },
  { value: '05', label: 'Maio' },
  { value: '06', label: 'Junho' },
  { value: '07', label: 'Julho' },
  { value: '08', label: 'Agosto' },
  { value: '09', label: 'Setembro' },
  { value: '10', label: 'Outubro' },
  { value: '11', label: 'Novembro' },
  { value: '12', label: 'Dezembro' },
];

export function PesquisaFinanceira() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [linhas, setLinhas] = useState<LinhaFinanceira[]>([]);
  const [linhasFiltradas, setLinhasFiltradas] = useState<LinhaFinanceira[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [linhaExpandida, setLinhaExpandida] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [alunoSelecionado, setAlunoSelecionado] = useState<LinhaFinanceira | null>(null);

  // Formulário de nova despesa
  const [tipoDespesa, setTipoDespesa] = useState<TipoDespesa>('mensalidade');
  const [valor, setValor] = useState('');
  const [diaVencimento, setDiaVencimento] = useState('10');
  const [mesesSelecionados, setMesesSelecionados] = useState<string[]>([]);
  const [observacoes, setObservacoes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (searchTerm.trim() === '') {
      setLinhasFiltradas(linhas);
    } else {
      const termo = searchTerm.toLowerCase();
      const filtradas = linhas.filter(linha =>
        linha.alunoNome.toLowerCase().includes(termo) ||
        linha.alunoCPF.includes(termo) ||
        linha.alunoTurma.toLowerCase().includes(termo) ||
        linha.responsavelNome.toLowerCase().includes(termo) ||
        linha.responsavelCPF.includes(termo) ||
        linha.responsavelTelefone.includes(termo)
      );
      setLinhasFiltradas(filtradas);
    }
  }, [searchTerm, linhas]);

  // Atalhos de teclado
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // ESC para fechar modal
      if (e.key === 'Escape' && showModal) {
        setShowModal(false);
        resetForm();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showModal]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [alunosSnapshot, responsaveisSnapshot, despesasSnapshot] = await Promise.all([
        getDocs(collection(db, 'alunos')),
        getDocs(collection(db, 'responsaveis')),
        getDocs(collection(db, 'despesas')),
      ]);

      const alunos = alunosSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        dataNascimento: doc.data().dataNascimento?.toDate() || new Date(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as Aluno[];

      const responsaveis = responsaveisSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as Responsavel[];

      const despesas = despesasSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        dataVencimento: doc.data().dataVencimento?.toDate() || new Date(),
        dataPagamento: doc.data().dataPagamento?.toDate(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as Despesa[];

      const linhasFinanceiras: LinhaFinanceira[] = alunos.map(aluno => {
        const responsavel = responsaveis.find(r => r.id === aluno.responsavelId);
        const despesasAluno = despesas.filter(d => d.alunoId === aluno.id);
        
        // Ordenar despesas por vencimento
        despesasAluno.sort((a, b) => b.dataVencimento.getTime() - a.dataVencimento.getTime());
        
        const totalDespesas = despesasAluno.reduce((acc, d) => acc + d.valor, 0);
        const totalPago = despesasAluno
          .filter(d => d.status === 'pago')
          .reduce((acc, d) => acc + (d.valorPago || d.valor), 0);
        const totalPendente = despesasAluno
          .filter(d => d.status !== 'pago')
          .reduce((acc, d) => acc + d.valor, 0);
        const totalAtrasado = despesasAluno
          .filter(d => d.status === 'atrasado')
          .reduce((acc, d) => acc + d.valor, 0);

        return {
          alunoId: aluno.id!,
          alunoNome: aluno.nomeCompleto,
          alunoCPF: aluno.cpf,
          alunoTurma: aluno.turma,
          alunoAnoLetivo: aluno.anoLetivo,
          alunoStatus: aluno.status,
          responsavelId: responsavel?.id || '',
          responsavelNome: responsavel?.nomeCompleto || 'Não informado',
          responsavelCPF: responsavel?.cpf || '',
          responsavelTelefone: responsavel?.telefone || '',
          responsavelEmail: responsavel?.email || '',
          responsavelParentesco: responsavel?.parentesco || '',
          despesas: despesasAluno,
          numeroDespesas: despesasAluno.length,
          totalDespesas,
          totalPago,
          totalPendente,
          totalAtrasado,
        };
      });

      linhasFinanceiras.sort((a, b) => a.alunoNome.localeCompare(b.alunoNome));
      
      setLinhas(linhasFinanceiras);
      setLinhasFiltradas(linhasFinanceiras);
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
      showToast('Erro ao carregar dados', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleExpandir = (alunoId: string) => {
    setLinhaExpandida(linhaExpandida === alunoId ? null : alunoId);
  };

  const handleAbrirModal = (linha: LinhaFinanceira) => {
    setAlunoSelecionado(linha);
    setShowModal(true);
  };

  const handleSubmitDespesa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alunoSelecionado || !user) return;

    setSubmitting(true);
    try {
      const valorNumber = parseFloat(valor);
      if (isNaN(valorNumber) || valorNumber <= 0) {
        showToast('Valor inválido', 'error');
        setSubmitting(false);
        return;
      }

      const diaVenc = parseInt(diaVencimento);
      if (isNaN(diaVenc) || diaVenc < 1 || diaVenc > 31) {
        showToast('Dia de vencimento inválido', 'error');
        setSubmitting(false);
        return;
      }

      // Se for mensalidade, criar múltiplas despesas
      if (tipoDespesa === 'mensalidade') {
        if (mesesSelecionados.length === 0) {
          showToast('Selecione pelo menos um mês', 'error');
          setSubmitting(false);
          return;
        }

        const resultado = await criarMensalidadesLote(alunoSelecionado.alunoId, alunoSelecionado.responsavelId, mesesSelecionados, valorNumber, diaVenc, alunoSelecionado.alunoAnoLetivo, user.uid);
        if (!resultado.sucesso) {
          showToast(resultado.mensagem, 'error');
          return;
        }
        showToast(resultado.mensagem, 'success');
      } else {
        // Adesão ou outra despesa (única)
        let referencia = '';
        let dataVenc = new Date();

        if (tipoDespesa === 'adesao') {
          referencia = `ADESAO-${alunoSelecionado.alunoAnoLetivo}`;
          const anoNum = parseInt(alunoSelecionado.alunoAnoLetivo);
          dataVenc = new Date(anoNum, 0, diaVenc); // Janeiro do ano letivo
        } else {
          referencia = `OUTRA-${Date.now()}`;
          const hoje = new Date();
          dataVenc = new Date(hoje.getFullYear(), hoje.getMonth(), diaVenc);
        }

        const novaDespesa: Omit<Despesa, 'id'> = {
          responsavelId: alunoSelecionado.responsavelId,
          alunoId: alunoSelecionado.alunoId,
          tipo: tipoDespesa,
          valor: valorNumber,
          dataVencimento: dataVenc,
          referencia,
          anoLetivo: alunoSelecionado.alunoAnoLetivo,
          status: 'pendente',
          observacoes: observacoes || undefined,
          criadoEm: new Date(),
          atualizadoEm: new Date(),
          criadoPor: user.uid,
        };

        await addDoc(collection(db, 'despesas'), {
          ...novaDespesa,
          dataVencimento: Timestamp.fromDate(novaDespesa.dataVencimento),
          criadoEm: Timestamp.now(),
          atualizadoEm: Timestamp.now(),
        });

        showToast('Despesa criada com sucesso', 'success');
      }

      setShowModal(false);
      resetForm();
      loadData();
    } catch (error) {
      console.error('Erro ao criar despesa:', error);
      showToast('Erro ao criar despesa', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setAlunoSelecionado(null);
    setTipoDespesa('mensalidade');
    setValor('');
    setDiaVencimento('10');
    setMesesSelecionados([]);
    setObservacoes('');
  };

  const toggleMes = (mes: string) => {
    setMesesSelecionados(prev => {
      if (prev.includes(mes)) {
        return prev.filter(m => m !== mes);
      } else {
        return [...prev, mes].sort();
      }
    });
  };

  const toggleTodosMeses = () => {
    if (mesesSelecionados.length === MESES.length) {
      setMesesSelecionados([]);
    } else {
      setMesesSelecionados(MESES.map(m => m.value));
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pago':
        return <CheckCircle className="text-green-600" size={16} />;
      case 'atrasado':
        return <AlertCircle className="text-red-600" size={16} />;
      default:
        return <Clock className="text-yellow-600" size={16} />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pago':
        return 'bg-green-100 text-green-800';
      case 'atrasado':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-yellow-100 text-yellow-800';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pago':
        return 'Pago';
      case 'atrasado':
        return 'Atrasado';
      default:
        return 'Pendente';
    }
  };

  const getTipoText = (tipo: TipoDespesa) => {
    switch (tipo) {
      case 'adesao':
        return 'Adesão';
      case 'mensalidade':
        return 'Mensalidade';
      default:
        return 'Outra';
    }
  };

  return (
    <Layout>
      <div className="mb-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Gestão Financeira</h1>
            <p className="text-gray-600 mt-2">Visualize e gerencie todas as despesas em uma única tela</p>
          </div>
        </div>

        {/* Campo de pesquisa */}
        <div className="bg-white rounded-lg shadow p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Buscar por nome do aluno, responsável, CPF, turma ou telefone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500"
            />
          </div>
        </div>
      </div>

      {/* Lista de resultados */}
      {loading ? (
        <div className="bg-white rounded-lg shadow p-8 text-center">
          <div className="text-lg text-gray-600">Carregando...</div>
        </div>
      ) : linhasFiltradas.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center">
          <div className="text-lg text-gray-600">
            {searchTerm ? 'Nenhum resultado encontrado' : 'Nenhum aluno cadastrado'}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {linhasFiltradas.map((linha) => (
            <div key={linha.alunoId} className="bg-white rounded-lg shadow overflow-hidden">
              {/* Linha principal */}
              <div className="p-4 hover:bg-gray-50">
                <div className="grid grid-cols-12 gap-4 items-center">
                  {/* Aluno */}
                  <div className="col-span-3">
                    <div className="flex items-center gap-2">
                      <User className="text-fisk-600 flex-shrink-0" size={18} />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-gray-900 truncate">{linha.alunoNome}</div>
                        <div className="text-xs text-gray-500">{formatCPF(linha.alunoCPF)}</div>
                      </div>
                    </div>
                  </div>

                  {/* Turma */}
                  <div className="col-span-1">
                    <div className="text-sm text-gray-900">{linha.alunoTurma}</div>
                  </div>

                  {/* Responsável */}
                  <div className="col-span-3">
                    <div className="flex items-center gap-2">
                      <Users className="text-gray-400 flex-shrink-0" size={18} />
                      <div className="min-w-0">
                        <div className="text-sm text-gray-900 truncate">{linha.responsavelNome}</div>
                        <div className="text-xs text-gray-500">{formatPhone(linha.responsavelTelefone)}</div>
                      </div>
                    </div>
                  </div>

                  {/* Nº Despesas */}
                  <div className="col-span-1 text-center">
                    <div className="text-sm font-medium text-gray-900">{linha.numeroDespesas}</div>
                    <div className="text-xs text-gray-500">despesas</div>
                  </div>

                  {/* Total Pendente */}
                  <div className="col-span-2 text-right">
                    <div className={`text-sm font-semibold ${
                      linha.totalPendente > 0 ? 'text-red-600' : 'text-green-600'
                    }`}>
                      {formatCurrency(linha.totalPendente)}
                    </div>
                    <div className="text-xs text-gray-500">pendente</div>
                  </div>

                  {/* Ações */}
                  <div className="col-span-2 flex justify-end gap-2">
                    <button
                      onClick={() => handleAbrirModal(linha)}
                      className="px-3 py-1 text-sm bg-fisk-600 text-white rounded hover:bg-fisk-700 flex items-center gap-1"
                    >
                      <Plus size={14} />
                      Nova
                    </button>
                    <button
                      onClick={() => handleExpandir(linha.alunoId)}
                      className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 flex items-center gap-1"
                    >
                      {linhaExpandida === linha.alunoId ? (
                        <>
                          <ChevronUp size={14} />
                          Fechar
                        </>
                      ) : (
                        <>
                          <ChevronDown size={14} />
                          Expandir
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Conteúdo expandido */}
              {linhaExpandida === linha.alunoId && (
                <div className="border-t border-gray-200 bg-gray-50 p-6">
                  {/* Cards de informações */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
                    {/* Card do Aluno */}
                    <div className="bg-white rounded-lg p-4 shadow-sm">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="p-2 bg-fisk-100 rounded">
                          <User className="text-fisk-600" size={20} />
                        </div>
                        <div>
                          <h3 className="text-sm font-medium text-gray-500">Aluno</h3>
                          <p className="text-lg font-bold text-gray-900">{linha.alunoNome}</p>
                        </div>
                      </div>
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">CPF:</span>
                          <span className="font-medium">{formatCPF(linha.alunoCPF)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Turma:</span>
                          <span className="font-medium">{linha.alunoTurma}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Ano Letivo:</span>
                          <span className="font-medium">{linha.alunoAnoLetivo}</span>
                        </div>
                      </div>
                    </div>

                    {/* Card do Responsável */}
                    <div className="bg-white rounded-lg p-4 shadow-sm">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="p-2 bg-purple-100 rounded">
                          <Users className="text-purple-600" size={20} />
                        </div>
                        <div>
                          <h3 className="text-sm font-medium text-gray-500">Responsável</h3>
                          <p className="text-lg font-bold text-gray-900">{linha.responsavelNome}</p>
                        </div>
                      </div>
                      <div className="space-y-1 text-sm">
                        <div className="flex items-center gap-2">
                          <Phone size={14} className="text-gray-400" />
                          <span className="font-medium">{formatPhone(linha.responsavelTelefone)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Mail size={14} className="text-gray-400" />
                          <span className="font-medium text-xs">{linha.responsavelEmail}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Parentesco:</span>
                          <span className="font-medium">{linha.responsavelParentesco}</span>
                        </div>
                      </div>
                    </div>

                    {/* Card de Resumo */}
                    <div className="bg-white rounded-lg p-4 shadow-sm">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="p-2 bg-green-100 rounded">
                          <DollarSign className="text-green-600" size={20} />
                        </div>
                        <div>
                          <h3 className="text-sm font-medium text-gray-500">Resumo</h3>
                          <p className="text-lg font-bold text-gray-900">{linha.numeroDespesas} despesa(s)</p>
                        </div>
                      </div>
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Total:</span>
                          <span className="font-bold">{formatCurrency(linha.totalDespesas)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Pago:</span>
                          <span className="font-bold text-green-600">{formatCurrency(linha.totalPago)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Pendente:</span>
                          <span className="font-bold text-yellow-600">{formatCurrency(linha.totalPendente)}</span>
                        </div>
                        {linha.totalAtrasado > 0 && (
                          <div className="flex justify-between pt-1 border-t">
                            <span className="text-gray-600">Atrasado:</span>
                            <span className="font-bold text-red-600">{formatCurrency(linha.totalAtrasado)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Tabela de despesas */}
                  <div className="bg-white rounded-lg shadow-sm overflow-hidden">
                    <div className="px-4 py-3 bg-gray-100 border-b border-gray-200">
                      <h3 className="text-sm font-semibold text-gray-900">Despesas</h3>
                    </div>
                    {linha.despesas.length === 0 ? (
                      <div className="p-6 text-center text-gray-500 text-sm">
                        Nenhuma despesa lançada
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Tipo</th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Referência</th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Vencimento</th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Valor</th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Status</th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Pagamento</th>
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-gray-200">
                            {linha.despesas.map((despesa) => (
                              <tr key={despesa.id} className="hover:bg-gray-50">
                                <td className="px-4 py-2 text-sm text-gray-900">{getTipoText(despesa.tipo)}</td>
                                <td className="px-4 py-2 text-sm text-gray-500">{despesa.referencia}</td>
                                <td className="px-4 py-2 text-sm text-gray-500">
                                  <div className="flex items-center gap-1">
                                    <Calendar size={14} />
                                    {formatDate(despesa.dataVencimento)}
                                  </div>
                                </td>
                                <td className="px-4 py-2 text-sm font-medium text-gray-900">
                                  {formatCurrency(despesa.valor)}
                                </td>
                                <td className="px-4 py-2">
                                  <div className="flex items-center gap-1">
                                    {getStatusIcon(despesa.status)}
                                    <span className={`px-2 py-0.5 text-xs font-semibold rounded-full ${getStatusColor(despesa.status)}`}>
                                      {getStatusText(despesa.status)}
                                    </span>
                                  </div>
                                </td>
                                <td className="px-4 py-2 text-sm text-gray-500">
                                  {despesa.status === 'pago' && despesa.dataPagamento
                                    ? formatDate(despesa.dataPagamento)
                                    : '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Resumo geral */}
      {!loading && linhasFiltradas.length > 0 && (
        <div className="mt-6 bg-white rounded-lg shadow p-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-gray-600">Total de alunos: </span>
              <span className="font-semibold text-gray-900">{linhasFiltradas.length}</span>
            </div>
            <div>
              <span className="text-gray-600">Total de despesas: </span>
              <span className="font-semibold text-gray-900">
                {linhasFiltradas.reduce((acc, l) => acc + l.numeroDespesas, 0)}
              </span>
            </div>
            <div>
              <span className="text-gray-600">Total geral: </span>
              <span className="font-semibold text-gray-900">
                {formatCurrency(linhasFiltradas.reduce((acc, l) => acc + l.totalDespesas, 0))}
              </span>
            </div>
            <div>
              <span className="text-gray-600">Total pendente: </span>
              <span className="font-semibold text-red-600">
                {formatCurrency(linhasFiltradas.reduce((acc, l) => acc + l.totalPendente, 0))}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Modal de nova despesa */}
      {showModal && alunoSelecionado && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowModal(false);
              resetForm();
            }
          }}
        >
          <div className="bg-white rounded-lg max-w-3xl w-full my-8 shadow-2xl">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-start sticky top-0 bg-white rounded-t-lg">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Lançar Nova Despesa</h2>
                <p className="text-sm text-gray-600 mt-1">Aluno: {alunoSelecionado.alunoNome}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  resetForm();
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors"
                title="Fechar (ESC)"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmitDespesa} className="p-6 space-y-5 max-h-[calc(90vh-120px)] overflow-y-auto">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tipo de Despesa
                </label>
                <select
                  value={tipoDespesa}
                  onChange={(e) => setTipoDespesa(e.target.value as TipoDespesa)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500"
                  required
                >
                  <option value="mensalidade">Mensalidade</option>
                  <option value="adesao">Adesão</option>
                  <option value="outra">Outra</option>
                </select>
              </div>

              {tipoDespesa === 'mensalidade' && (
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="block text-sm font-medium text-gray-700">
                      Selecione os Meses
                    </label>
                    <button
                      type="button"
                      onClick={toggleTodosMeses}
                      className="text-xs text-fisk-600 hover:text-fisk-700 font-medium"
                    >
                      {mesesSelecionados.length === MESES.length ? 'Desmarcar todos' : 'Selecionar todos'}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {MESES.map((mes) => (
                      <button
                        key={mes.value}
                        type="button"
                        onClick={() => toggleMes(mes.value)}
                        className={`px-3 py-2 text-sm font-medium rounded-md border transition-colors ${
                          mesesSelecionados.includes(mes.value)
                            ? 'bg-fisk-600 text-white border-fisk-600'
                            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {mes.label}
                      </button>
                    ))}
                  </div>
                  {mesesSelecionados.length > 0 && (
                    <p className="text-xs text-gray-500 mt-2">
                      {mesesSelecionados.length} {mesesSelecionados.length === 1 ? 'mês selecionado' : 'meses selecionados'}
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Valor {tipoDespesa === 'mensalidade' && mesesSelecionados.length > 1 && '(por mês)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500"
                    placeholder="0.00"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Dia de Vencimento
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={diaVencimento}
                    onChange={(e) => setDiaVencimento(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500"
                    placeholder="10"
                    required
                  />
                  <p className="text-xs text-gray-500 mt-1">Dia do mês (1-31)</p>
                </div>
              </div>

              {tipoDespesa === 'mensalidade' && mesesSelecionados.length > 0 && valor && (
                <div className="bg-fisk-50 border border-fisk-200 rounded-lg p-3">
                  <p className="text-sm font-medium text-fisk-900">Resumo do lançamento:</p>
                  <p className="text-sm text-fisk-700 mt-1">
                    {mesesSelecionados.length} mensalidade(s) de {formatCurrency(parseFloat(valor) || 0)} cada
                  </p>
                  <p className="text-sm font-semibold text-fisk-900 mt-1">
                    Total: {formatCurrency((parseFloat(valor) || 0) * mesesSelecionados.length)}
                  </p>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Observações (opcional)
                </label>
                <textarea
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 resize-none"
                  placeholder="Adicione observações sobre esta despesa..."
                />
              </div>

              <div className="flex gap-3 pt-2 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    resetForm();
                  }}
                  className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors font-medium"
                  disabled={submitting}
                >
                  Cancelar <span className="text-xs text-gray-500">(ESC)</span>
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2.5 bg-fisk-600 text-white rounded-md hover:bg-fisk-700 disabled:opacity-50 transition-colors font-medium shadow-sm"
                  disabled={submitting}
                >
                  {submitting ? 'Criando...' : 'Criar Despesa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
