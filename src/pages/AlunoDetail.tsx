import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Aluno, Responsavel, Despesa } from '../types';

export function AlunoDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [aluno, setAluno] = useState<Aluno | null>(null);
  const [responsavel, setResponsavel] = useState<Responsavel | null>(null);
  const [despesas, setDespesas] = useState<Despesa[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      // Carregar aluno
      const docRef = doc(db, 'alunos', id!);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        const data = docSnap.data();
        const alunoData = {
          id: docSnap.id,
          ...data,
          dataNascimento: data.dataNascimento?.toDate() || new Date(),
          criadoEm: data.criadoEm?.toDate() || new Date(),
          atualizadoEm: data.atualizadoEm?.toDate() || new Date(),
        } as Aluno;
        setAluno(alunoData);

        // Carregar responsável
        if (data.responsavelId) {
          const respRef = doc(db, 'responsaveis', data.responsavelId);
          const respSnap = await getDoc(respRef);
          if (respSnap.exists()) {
            setResponsavel({
              id: respSnap.id,
              ...respSnap.data(),
              criadoEm: respSnap.data().criadoEm?.toDate() || new Date(),
              atualizadoEm: respSnap.data().atualizadoEm?.toDate() || new Date(),
            } as Responsavel);
          }
        }

        // Carregar despesas do aluno
        const despesasQuery = query(
          collection(db, 'despesas'),
          where('alunoId', '==', id),
          where('excluido', '==', false)
        );
        const despesasSnap = await getDocs(despesasQuery);
        const despesasData = despesasSnap.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          dataVencimento: doc.data().dataVencimento?.toDate() || new Date(),
          dataPagamento: doc.data().dataPagamento?.toDate(),
          criadoEm: doc.data().criadoEm?.toDate() || new Date(),
          atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
        })) as Despesa[];
        setDespesas(despesasData);
      }
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
    } finally {
      setLoading(false);
    }
  };

  const despesasPagas = despesas.filter(d => d.status === 'pago');
  const despesasPendentes = despesas.filter(d => d.status === 'pendente');
  const despesasAtrasadas = despesas.filter(d => d.status === 'atrasado');

  const totalPago = despesasPagas.reduce((sum, d) => sum + (d.valorPago || d.valor), 0);
  const totalPendente = despesasPendentes.reduce((sum, d) => sum + d.valor, 0);
  const totalAtrasado = despesasAtrasadas.reduce((sum, d) => sum + d.valor, 0);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pago':
        return 'bg-green-100 text-green-800';
      case 'pendente':
        return 'bg-yellow-100 text-yellow-800';
      case 'atrasado':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getTipoLabel = (tipo: string) => {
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
        <div className="text-center py-12">
          <div className="text-lg text-gray-600">Carregando...</div>
        </div>
      </Layout>
    );
  }

  if (!aluno) {
    return (
      <Layout>
        <div className="text-center py-12">
          <div className="text-lg text-gray-600">Aluno não encontrado</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="mb-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{aluno.nomeCompleto}</h1>
            <p className="text-gray-600 mt-2">Detalhes do aluno</p>
          </div>
          <div className="flex gap-3">
            <Link
              to={`/alunos/${id}/editar`}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              Editar
            </Link>
            <Link
              to={`/alunos/${id}/financeiro`}
              className="px-4 py-2 bg-fisk-600 text-white rounded-md hover:bg-fisk-700 transition-colors"
            >
              Ver Financeiro
            </Link>
            <button
              onClick={() => navigate('/visualizacao')}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Voltar
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Informações Pessoais */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Informações Pessoais</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-gray-500">CPF</p>
                <p className="mt-1 text-sm text-gray-900">{aluno.cpf}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">E-mail</p>
                <p className="mt-1 text-sm text-gray-900">{aluno.email}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Data de Nascimento</p>
                <p className="mt-1 text-sm text-gray-900">
                  {aluno.dataNascimento.toLocaleDateString('pt-BR')}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Status</p>
                <span
                  className={`mt-1 inline-block px-2 py-1 text-xs font-semibold rounded-full ${
                    aluno.status === 'ativo'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  {aluno.status === 'ativo' ? 'Ativo' : 'Inativo'}
                </span>
              </div>
            </div>
          </div>

          {/* Informações Acadêmicas */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Informações Acadêmicas</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-gray-500">Turma/Série</p>
                <p className="mt-1 text-sm text-gray-900">{aluno.turma}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Ano Letivo</p>
                <p className="mt-1 text-sm text-gray-900">{aluno.anoLetivo}</p>
              </div>
            </div>
          </div>

          {/* Resumo Financeiro */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">Resumo Financeiro</h2>
              <Link
                to={`/alunos/${id}/financeiro`}
                className="text-sm text-fisk-600 hover:text-fisk-800 font-medium"
              >
                Ver detalhes completos →
              </Link>
            </div>
            
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                <p className="text-xs font-medium text-green-600 uppercase">Pago</p>
                <p className="text-2xl font-bold text-green-900 mt-1">
                  {new Intl.NumberFormat('pt-BR', {
                    style: 'currency',
                    currency: 'BRL',
                  }).format(totalPago)}
                </p>
                <p className="text-xs text-green-600 mt-1">{despesasPagas.length} despesa(s)</p>
              </div>

              <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
                <p className="text-xs font-medium text-yellow-600 uppercase">Pendente</p>
                <p className="text-2xl font-bold text-yellow-900 mt-1">
                  {new Intl.NumberFormat('pt-BR', {
                    style: 'currency',
                    currency: 'BRL',
                  }).format(totalPendente)}
                </p>
                <p className="text-xs text-yellow-600 mt-1">{despesasPendentes.length} despesa(s)</p>
              </div>

              <div className="bg-red-50 rounded-lg p-4 border border-red-200">
                <p className="text-xs font-medium text-red-600 uppercase">Atrasado</p>
                <p className="text-2xl font-bold text-red-900 mt-1">
                  {new Intl.NumberFormat('pt-BR', {
                    style: 'currency',
                    currency: 'BRL',
                  }).format(totalAtrasado)}
                </p>
                <p className="text-xs text-red-600 mt-1">{despesasAtrasadas.length} despesa(s)</p>
              </div>
            </div>

            {/* Lista de Despesas Recentes */}
            {despesas.length > 0 ? (
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Últimas Despesas</h3>
                <div className="space-y-2">
                  {despesas.slice(0, 5).map((despesa) => (
                    <div
                      key={despesa.id}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-gray-900">
                            {getTipoLabel(despesa.tipo)}
                          </span>
                          <span className="text-xs text-gray-500">-</span>
                          <span className="text-xs text-gray-600">{despesa.referencia}</span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          Vencimento: {despesa.dataVencimento.toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="text-sm font-bold text-gray-900">
                            {new Intl.NumberFormat('pt-BR', {
                              style: 'currency',
                              currency: 'BRL',
                            }).format(despesa.valor)}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(
                            despesa.status
                          )}`}
                        >
                          {despesa.status === 'pago'
                            ? 'Pago'
                            : despesa.status === 'pendente'
                            ? 'Pendente'
                            : 'Atrasado'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                {despesas.length > 5 && (
                  <Link
                    to={`/alunos/${id}/financeiro`}
                    className="block text-center text-sm text-fisk-600 hover:text-fisk-800 mt-3"
                  >
                    Ver todas as {despesas.length} despesas
                  </Link>
                )}
              </div>
            ) : (
              <div className="text-center py-6 text-gray-500 text-sm">
                Nenhuma despesa cadastrada
              </div>
            )}

            {/* Botão para Lançar Mensalidades */}
            <div className="mt-4 pt-4 border-t border-gray-200">
              <Link
                to={`/financeiro/lancamento-mensalidades?responsavelId=${aluno.responsavelId}&alunoId=${id}`}
                className="block w-full text-center px-4 py-2.5 bg-fisk-600 text-white rounded-lg hover:bg-fisk-700 transition-colors font-medium"
              >
                Lançar Mensalidades
              </Link>
            </div>
          </div>

          {/* Responsável */}
          {responsavel && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Responsável</h2>
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-medium text-gray-900">{responsavel.nomeCompleto}</h3>
                    <div className="mt-2 space-y-1">
                      <p className="text-sm text-gray-600">CPF: {responsavel.cpf}</p>
                      <p className="text-sm text-gray-600">Telefone: {responsavel.telefone}</p>
                      <p className="text-sm text-gray-600">E-mail: {responsavel.email}</p>
                      <p className="text-sm text-gray-600">Parentesco: {responsavel.parentesco}</p>
                    </div>
                  </div>
                  <Link
                    to={`/responsaveis/${responsavel.id}`}
                    className="text-sm text-fisk-600 hover:text-fisk-900"
                  >
                    Ver detalhes
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Informações do Sistema</h2>
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-gray-500">Cadastrado em</p>
                <p className="mt-1 text-sm text-gray-900">
                  {aluno.criadoEm.toLocaleDateString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Última atualização</p>
                <p className="mt-1 text-sm text-gray-900">
                  {aluno.atualizadoEm.toLocaleDateString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
