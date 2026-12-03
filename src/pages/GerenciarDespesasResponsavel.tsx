import * as mascaraExibicao from '../utils/formatters';
import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { collection, getDocs, query, where, doc, getDoc, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { criarMensalidadesLote } from '../services/despesasService';
import { Aluno, Responsavel, Despesa, TipoDespesa } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { ArrowLeft, Plus, DollarSign, Calendar, AlertCircle, CheckCircle, Clock, User } from 'lucide-react';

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

interface DespesaComAluno extends Despesa {
  nomeAluno?: string;
}

export function GerenciarDespesasResponsavel() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [responsavel, setResponsavel] = useState<Responsavel | null>(null);
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [despesas, setDespesas] = useState<DespesaComAluno[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  // Formulário de nova despesa
  const [alunoSelecionado, setAlunoSelecionado] = useState('');
  const [tipoDespesa, setTipoDespesa] = useState<TipoDespesa>('mensalidade');
  const [valor, setValor] = useState('');
  const [dataVencimento, setDataVencimento] = useState('');
  const [mesReferencia, setMesReferencia] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    if (!id) return;
    
    setLoading(true);
    try {
      // Carregar responsável
      const responsavelDoc = await getDoc(doc(db, 'responsaveis', id));
      if (!responsavelDoc.exists()) {
        showToast('Responsável não encontrado', 'error');
        return;
      }

      const responsavelData = {
        id: responsavelDoc.id,
        ...responsavelDoc.data(),
        criadoEm: responsavelDoc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: responsavelDoc.data().atualizadoEm?.toDate() || new Date(),
      } as Responsavel;
      setResponsavel(responsavelData);

      // Carregar alunos do responsável
      const alunosQuery = query(
        collection(db, 'alunos'),
        where('responsavelId', '==', id)
      );
      const alunosSnapshot = await getDocs(alunosQuery);
      const alunosData = alunosSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        dataNascimento: doc.data().dataNascimento?.toDate() || new Date(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as Aluno[];
      setAlunos(alunosData);

      // Carregar despesas do responsável
      const despesasQuery = query(
        collection(db, 'despesas'),
        where('responsavelId', '==', id)
      );
      const despesasSnapshot = await getDocs(despesasQuery);
      const despesasData = despesasSnapshot.docs.map(doc => {
        const data = doc.data();
        const aluno = alunosData.find(a => a.id === data.alunoId);
        return {
          id: doc.id,
          ...data,
          dataVencimento: data.dataVencimento?.toDate() || new Date(),
          dataPagamento: data.dataPagamento?.toDate(),
          criadoEm: data.criadoEm?.toDate() || new Date(),
          atualizadoEm: data.atualizadoEm?.toDate() || new Date(),
          nomeAluno: aluno?.nomeCompleto || 'Aluno não encontrado',
        } as DespesaComAluno;
      });

      // Ordenar por data de vencimento
      despesasData.sort((a, b) => b.dataVencimento.getTime() - a.dataVencimento.getTime());
      setDespesas(despesasData);
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
      showToast('Erro ao carregar dados', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitDespesa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!responsavel || !user) return;

    if (!alunoSelecionado) {
      showToast('Selecione um aluno', 'error');
      return;
    }

    const aluno = alunos.find(a => a.id === alunoSelecionado);
    if (!aluno) {
      showToast('Aluno não encontrado', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const valorNumber = parseFloat(valor);
      if (isNaN(valorNumber) || valorNumber <= 0) {
        showToast('Valor inválido', 'error');
        setSubmitting(false);
        return;
      }

      if (tipoDespesa === 'mensalidade') {
        const data = new Date(`${dataVencimento}T12:00:00-03:00`);
        const resultado = await criarMensalidadesLote(aluno.id!, responsavel.id!, [mesReferencia], valorNumber, Number(dataVencimento.slice(-2)), aluno.anoLetivo, user.uid, data, observacoes);
        if (!resultado.sucesso) { showToast(resultado.mensagem, 'error'); return; }
        showToast(resultado.mensagem, 'success'); setShowModal(false); resetForm(); void loadData(); return;
      }
      // Criar referência baseada no tipo
      let referencia = '';
      if (tipoDespesa === 'adesao') {
        referencia = `ADESAO-${aluno.anoLetivo}`;
      } else if (tipoDespesa === 'outra') {
        referencia = `OUTRA-${Date.now()}`;
      }

      const novaDespesa: Omit<Despesa, 'id'> = {
        responsavelId: responsavel.id!,
        alunoId: aluno.id!,
        tipo: tipoDespesa,
        valor: valorNumber,
        dataVencimento: new Date(`${dataVencimento}T12:00:00-03:00`),
        referencia,
        anoLetivo: aluno.anoLetivo,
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
    setAlunoSelecionado('');
    setTipoDespesa('mensalidade');
    setValor('');
    setDataVencimento('');
    setMesReferencia('');
    setObservacoes('');
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('pt-BR').format(date);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pago':
        return <CheckCircle className="text-green-600" size={20} />;
      case 'atrasado':
        return <AlertCircle className="text-red-600" size={20} />;
      default:
        return <Clock className="text-yellow-600" size={20} />;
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

  if (loading) {
    return (
      <Layout>
        <div className="flex justify-center items-center min-h-screen">
          <div className="text-lg text-gray-600">Carregando...</div>
        </div>
      </Layout>
    );
  }

  if (!responsavel) {
    return (
      <Layout>
        <div className="flex justify-center items-center min-h-screen">
          <div className="text-lg text-gray-600">Responsável não encontrado</div>
        </div>
      </Layout>
    );
  }

  const totalDespesas = despesas.reduce((acc, d) => acc + d.valor, 0);
  const totalPago = despesas.filter(d => d.status === 'pago').reduce((acc, d) => acc + (d.valorPago || d.valor), 0);
  const totalPendente = despesas.filter(d => d.status !== 'pago').reduce((acc, d) => acc + d.valor, 0);

  return (
    <Layout>
      <div className="mb-8">
        <Link
          to="/financeiro/pesquisa"
          className="inline-flex items-center gap-2 text-fisk-600 hover:text-fisk-700 mb-4"
        >
          <ArrowLeft size={20} />
          Voltar para Pesquisa
        </Link>

        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{mascaraExibicao.capitalizarPalavrasLongas(responsavel.nomeCompleto || '')}</h1>
            <div className="mt-2 space-y-1 text-gray-600">
              <p>CPF: {mascaraExibicao.formatCPF(responsavel.cpf || '')}</p>
              <p>Telefone: {mascaraExibicao.formatPhone(responsavel.telefone || '')}</p>
              <p>Email: {responsavel.email}</p>
              <p className="font-medium mt-3">
                {alunos.length} {alunos.length === 1 ? 'aluno' : 'alunos'} vinculado{alunos.length !== 1 ? 's' : ''}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-fisk-600 text-white rounded-md hover:bg-fisk-700"
          >
            <Plus size={20} />
            Lançar Nova Despesa
          </button>
        </div>
      </div>

      {/* Lista de alunos vinculados */}
      {alunos.length > 0 && (
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Alunos Vinculados</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {alunos.map((aluno) => (
              <Link
                key={aluno.id}
                to={`/financeiro/aluno/${aluno.id}`}
                className="flex items-center gap-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <User className="text-fisk-600" size={24} />
                <div>
                  <p className="font-medium text-gray-900">{mascaraExibicao.capitalizarPalavrasLongas(aluno.nomeCompleto || '')}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Cards de resumo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total de Despesas</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalDespesas)}</p>
            </div>
            <DollarSign className="text-gray-400" size={32} />
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Pago</p>
              <p className="text-2xl font-bold text-green-600">{formatCurrency(totalPago)}</p>
            </div>
            <CheckCircle className="text-green-400" size={32} />
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Pendente</p>
              <p className="text-2xl font-bold text-yellow-600">{formatCurrency(totalPendente)}</p>
            </div>
            <Clock className="text-yellow-400" size={32} />
          </div>
        </div>
      </div>

      {/* Lista de despesas */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Todas as Despesas</h2>
        </div>

        {despesas.length === 0 ? (
          <div className="p-8 text-center text-gray-600">
            Nenhuma despesa lançada para este responsável
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Aluno
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Tipo
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Referência
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Vencimento
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Valor
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {despesas.map((despesa) => (
                  <tr key={despesa.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{despesa.nomeAluno}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-500">{getTipoText(despesa.tipo)}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-500">{despesa.referencia}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-sm text-gray-500">
                        <Calendar size={16} />
                        {formatDate(despesa.dataVencimento)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{formatCurrency(despesa.valor)}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {getStatusIcon(despesa.status)}
                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusColor(despesa.status)}`}>
                          {getStatusText(despesa.status)}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <Link
                        to={`/financeiro/despesas/${despesa.id}`}
                        className="text-fisk-600 hover:text-fisk-900"
                      >
                        Ver Detalhes
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de nova despesa */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">Lançar Nova Despesa</h2>
            </div>

            <form onSubmit={handleSubmitDespesa} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Selecionar Aluno
                </label>
                <select
                  value={alunoSelecionado}
                  onChange={(e) => setAlunoSelecionado(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500"
                  required
                >
                  <option value="">Selecione um aluno</option>
                  {alunos.map((aluno) => (
                    <option key={aluno.id} value={aluno.id}>
                      {mascaraExibicao.capitalizarPalavrasLongas(aluno.nomeCompleto || '')}
                    </option>
                  ))}
                </select>
              </div>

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
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Mês de Referência
                  </label>
                  <select
                    value={mesReferencia}
                    onChange={(e) => setMesReferencia(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500"
                    required
                  >
                    <option value="">Selecione o mês</option>
                    {MESES.map((mes) => (
                      <option key={mes.value} value={mes.value}>
                        {mes.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Valor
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
                  Data de Vencimento
                </label>
                <input
                  type="date"
                  value={dataVencimento}
                  onChange={(e) => setDataVencimento(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Observações (opcional)
                </label>
                <textarea
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500"
                  placeholder="Adicione observações sobre esta despesa..."
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    resetForm();
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
                  disabled={submitting}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-fisk-600 text-white rounded-md hover:bg-fisk-700 disabled:opacity-50"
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
