import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { collection, getDocs, query, where, doc, getDoc, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { criarMensalidadesLote } from '../services/despesasService';
import { Aluno, Responsavel, Despesa, TipoDespesa } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { FileText, ArrowLeft, Plus, DollarSign, Calendar, AlertCircle, CheckCircle, Clock, User, Users, Phone, Mail } from 'lucide-react';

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

export function GerenciarDespesasAluno() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [aluno, setAluno] = useState<Aluno | null>(null);
  const [responsavel, setResponsavel] = useState<Responsavel | null>(null);
  const [despesas, setDespesas] = useState<Despesa[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  // Formulário de nova despesa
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
      // Carregar aluno
      const alunoDoc = await getDoc(doc(db, 'alunos', id));
      if (!alunoDoc.exists()) {
        showToast('Aluno não encontrado', 'error');
        return;
      }

      const alunoData = {
        id: alunoDoc.id,
        ...alunoDoc.data(),
        dataNascimento: alunoDoc.data().dataNascimento?.toDate() || new Date(),
        criadoEm: alunoDoc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: alunoDoc.data().atualizadoEm?.toDate() || new Date(),
      } as Aluno;
      setAluno(alunoData);

      // Carregar responsável
      const responsavelDoc = await getDoc(doc(db, 'responsaveis', alunoData.responsavelId));
      if (responsavelDoc.exists()) {
        setResponsavel({
          id: responsavelDoc.id,
          ...responsavelDoc.data(),
          criadoEm: responsavelDoc.data().criadoEm?.toDate() || new Date(),
          atualizadoEm: responsavelDoc.data().atualizadoEm?.toDate() || new Date(),
        } as Responsavel);
      }

      // Carregar despesas do aluno
      const despesasQuery = query(
        collection(db, 'despesas'),
        where('alunoId', '==', id)
      );
      const despesasSnapshot = await getDocs(despesasQuery);
      const despesasData = despesasSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        dataVencimento: doc.data().dataVencimento?.toDate() || new Date(),
        dataPagamento: doc.data().dataPagamento?.toDate(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as Despesa[];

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
    if (!aluno || !responsavel || !user) return;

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

  if (!aluno || !responsavel) {
    return (
      <Layout>
        <div className="flex justify-center items-center min-h-screen">
          <div className="text-lg text-gray-600">Aluno não encontrado</div>
        </div>
      </Layout>
    );
  }

  const totalDespesas = despesas.reduce((acc, d) => acc + d.valor, 0);
  const totalPago = despesas.filter(d => d.status === 'pago').reduce((acc, d) => acc + (d.valorPago || d.valor), 0);
  const totalPendente = despesas.filter(d => d.status !== 'pago').reduce((acc, d) => acc + d.valor, 0);
  const totalAtrasado = despesas.filter(d => d.status === 'atrasado').reduce((acc, d) => acc + d.valor, 0);

  return (
    <Layout>
      <div className="mb-6">
        <Link
          to="/financeiro/pesquisa"
          className="inline-flex items-center gap-2 text-fisk-600 hover:text-fisk-700 mb-4"
        >
          <ArrowLeft size={20} />
          Voltar para Pesquisa
        </Link>
      </div>

      {/* Cabeçalho com informações */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Card do Aluno */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 bg-fisk-100 rounded-lg">
              <User className="text-fisk-600" size={24} />
            </div>
            <div>
              <h2 className="text-sm font-medium text-gray-500">Aluno</h2>
              <h3 className="text-xl font-bold text-gray-900">{aluno.nomeCompleto}</h3>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">CPF:</span>
              <span className="font-medium text-gray-900">{aluno.cpf}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Turma:</span>
              <span className="font-medium text-gray-900">{aluno.turma}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Ano Letivo:</span>
              <span className="font-medium text-gray-900">{aluno.anoLetivo}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Status:</span>
              <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                aluno.status === 'ativo' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
              }`}>
                {aluno.status === 'ativo' ? 'Ativo' : 'Inativo'}
              </span>
            </div>
          </div>
        </div>

        {/* Card do Responsável */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 bg-purple-100 rounded-lg">
              <Users className="text-purple-600" size={24} />
            </div>
            <div>
              <h2 className="text-sm font-medium text-gray-500">Responsável</h2>
              <h3 className="text-xl font-bold text-gray-900">{responsavel.nomeCompleto}</h3>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">CPF:</span>
              <span className="font-medium text-gray-900">{responsavel.cpf}</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone size={14} className="text-gray-400" />
              <span className="font-medium text-gray-900">{responsavel.telefone}</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail size={14} className="text-gray-400" />
              <span className="font-medium text-gray-900 text-xs">{responsavel.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Parentesco:</span>
              <span className="font-medium text-gray-900">{responsavel.parentesco}</span>
            </div>
          </div>
        </div>

        {/* Card de Resumo */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 bg-green-100 rounded-lg">
              <DollarSign className="text-green-600" size={24} />
            </div>
            <div>
              <h2 className="text-sm font-medium text-gray-500">Resumo Financeiro</h2>
              <h3 className="text-xl font-bold text-gray-900">{despesas.length} despesa(s)</h3>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Total:</span>
              <span className="font-bold text-gray-900">{formatCurrency(totalDespesas)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Pago:</span>
              <span className="font-bold text-green-600">{formatCurrency(totalPago)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Pendente:</span>
              <span className="font-bold text-yellow-600">{formatCurrency(totalPendente)}</span>
            </div>
            {totalAtrasado > 0 && (
              <div className="flex justify-between pt-2 border-t">
                <span className="text-gray-600">Atrasado:</span>
                <span className="font-bold text-red-600">{formatCurrency(totalAtrasado)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Botão de nova despesa */}
      <div className="mb-4 flex justify-end">
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-fisk-600 text-white rounded-md hover:bg-fisk-700 shadow"
        >
          <Plus size={20} />
          Lançar Nova Despesa
        </button>
      </div>

      {/* Lista de despesas */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
          <h2 className="text-xl font-semibold text-gray-900">Despesas</h2>
          <span className="text-sm text-gray-500">{despesas.length} registro(s)</span>
        </div>

        {despesas.length === 0 ? (
          <div className="p-8 text-center text-gray-600">
            <FileText className="mx-auto mb-3 text-gray-400" size={48} />
            <p>Nenhuma despesa lançada para este aluno</p>
            <button
              onClick={() => setShowModal(true)}
              className="mt-4 text-fisk-600 hover:text-fisk-700 font-medium"
            >
              Lançar primeira despesa
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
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
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Pagamento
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
                      <div className="text-sm font-medium text-gray-900">{getTipoText(despesa.tipo)}</div>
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
                    <td className="px-6 py-4 whitespace-nowrap">
                      {despesa.status === 'pago' && despesa.dataPagamento ? (
                        <div className="text-sm text-gray-500">{formatDate(despesa.dataPagamento)}</div>
                      ) : (
                        <div className="text-sm text-gray-400">-</div>
                      )}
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
