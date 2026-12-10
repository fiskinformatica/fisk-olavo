import * as mascaraExibicao from '../utils/formatters';
import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import LancamentoMensalidades from './LancamentoMensalidades';
import { AcaoLink } from '../components/ui/Acao';
import { Pencil } from 'lucide-react';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Responsavel, Aluno, Despesa } from '../types';
import { useDespesasConsolidadas } from '../hooks/useDespesasConsolidadas';
import TimelineMensalidades from '../components/TimelineMensalidades';
import MiniModalDespesa from '../components/MiniModalDespesa';

export function ResponsavelDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [responsavel, setResponsavel] = useState<Responsavel | null>(null);
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [loading, setLoading] = useState(true);
  const [anoLetivo, setAnoLetivo] = useState(String(new Date().getFullYear()));
  const [abaAlunoSelecionada, setAbaAlunoSelecionada] = useState<string>('');
  const [alunoLancamento, setAlunoLancamento] = useState<string | null>(null);
  const [modalAberto, setModalAberto] = useState(false);
  const [despesaSelecionada, setDespesaSelecionada] = useState<Despesa | null>(null);
  const [mesSelecionado, setMesSelecionado] = useState('');
  
  // Hook para buscar despesas consolidadas
  const { despesasPorAluno, totais, loading: loadingDespesas, recarregar } = useDespesasConsolidadas(
    id || '',
    anoLetivo
  );

  useEffect(() => {
    loadData();
  }, [id]);

  useEffect(() => {
    // Selecionar o primeiro aluno por padrão
    if (alunos.length > 0 && !abaAlunoSelecionada) {
      setAbaAlunoSelecionada(alunos[0].id || '');
    }
  }, [alunos]);

  const loadData = async () => {
    try {
      // Carregar responsável
      const docRef = doc(db, 'responsaveis', id!);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        const data = docSnap.data();
        setResponsavel({
          id: docSnap.id,
          ...data,
          criadoEm: data.criadoEm?.toDate() || new Date(),
          atualizadoEm: data.atualizadoEm?.toDate() || new Date(),
        } as Responsavel);

        // Carregar alunos vinculados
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
        setAlunos(alunosData.sort((a, b) => (a.nomeCompleto || '').localeCompare(b.nomeCompleto || '', 'pt-BR')));
      }
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleMesClick = (despesa: Despesa | null, mes: string) => {
    setDespesaSelecionada(despesa);
    setMesSelecionado(mes);
    setModalAberto(true);
  };

  const handleFecharModal = () => {
    setModalAberto(false);
    setDespesaSelecionada(null);
    setMesSelecionado('');
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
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

  if (!responsavel) {
    return (
      <Layout>
        <div className="text-center py-12">
          <div className="text-lg text-gray-600">Responsável não encontrado</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="mb-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{mascaraExibicao.capitalizarPalavrasLongas(responsavel.nomeCompleto || '')}</h1>
            <p className="text-gray-600 mt-2">Detalhes do responsável</p>
          </div>
          <div className="flex gap-3">
            <AcaoLink to={`/responsaveis/${id}/editar`} icone={<Pencil size={14} />}>Editar</AcaoLink>
            <button
              onClick={() => navigate('/responsaveis')}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Voltar
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Informações Pessoais</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-gray-500">CPF</p>
                <p className="mt-1 text-sm text-gray-900">{mascaraExibicao.formatCPF(responsavel.cpf || '')}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Telefone</p>
                <p className="mt-1 text-sm text-gray-900">{mascaraExibicao.formatPhone(responsavel.telefone || '')}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">E-mail</p>
                <p className="mt-1 text-sm text-gray-900">{responsavel.email}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Parentesco</p>
                <p className="mt-1 text-sm text-gray-900">{responsavel.parentesco}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">CEP</p>
                <p className="mt-1 text-sm text-gray-900">{mascaraExibicao.formatCEP(responsavel.cep || '')}</p>
              </div>
              <div className="md:col-span-2">
                <p className="text-sm font-medium text-gray-500">Endereço</p>
                <p className="mt-1 text-sm text-gray-900">{mascaraExibicao.capitalizarPalavrasLongas(responsavel.endereco || '')}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-4 mt-3">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-gray-900">Alunos Vinculados</h2>
              <Link
                to={`/alunos/novo?responsavelId=${id}`}
                className="text-sm px-3 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
              >
                Adicionar Aluno
              </Link>
            </div>

            {alunos.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                Nenhum aluno vinculado a este responsável
              </div>
            ) : (
              <div className="space-y-3">
                {alunos.map((aluno) => (
                  <div
                    key={aluno.id}
                    className="border border-gray-200 rounded-lg p-3 hover:bg-gray-50"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-medium text-gray-900">{mascaraExibicao.capitalizarPalavrasLongas(aluno.nomeCompleto || '')}</h3>
                        <div className="mt-2 space-y-1">
                          <p className="text-xs text-gray-600">CPF: {mascaraExibicao.formatCPF(aluno.cpf || '')}</p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end space-y-2">
                        <span
                          className={`px-2 py-1 text-xs font-semibold rounded-full ${
                            aluno.status === 'ativo'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          {aluno.status === 'ativo' ? 'Ativo' : 'Inativo'}
                        </span>
                        <Link
                          to={`/alunos/${aluno.id}`}
                          state={{ from: `/responsaveis/${id}` }}
                          className="text-xs text-fisk-600 hover:text-fisk-900"
                        >
                          Ver detalhes
                        </Link>
                        <Link
                          to={`/alunos/${aluno.id}/financeiro`}
                          state={{ from: `/responsaveis/${id}` }}
                          className="text-xs text-green-600 hover:text-green-900"
                        >
                          Financeiro →
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Dashboard Financeiro Consolidado */}
          {alunos.length > 0 && (
            <div className="bg-white rounded-lg shadow p-4 mt-3">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-bold text-gray-900">Dashboard Financeiro Consolidado</h2>
                <select
                  value={anoLetivo}
                  onChange={(e) => setAnoLetivo(e.target.value)}
                  className="text-sm px-3 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500"
                >
                  <option value="2027">2027</option>
                  <option value="2026">2026</option>
                  <option value="2025">2025</option>
                </select>
              </div>

              {/* Cards de Resumo Financeiro */}
              {loadingDespesas ? (
                <div className="text-center py-4 text-gray-600 text-sm">
                  Carregando dados financeiros...
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                    <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                      <p className="text-xs font-medium text-gray-600">Total Despesas</p>
                      <p className="text-lg font-bold text-gray-900 mt-1">
                        {formatCurrency(totais.totalDespesas)}
                      </p>
                    </div>
                    <div className="bg-green-50 rounded-lg p-3 border border-green-200">
                      <p className="text-xs font-medium text-green-700">Total Pago</p>
                      <p className="text-lg font-bold text-green-800 mt-1">
                        {formatCurrency(totais.totalPago)}
                      </p>
                    </div>
                    <div className="bg-yellow-50 rounded-lg p-3 border border-yellow-200">
                      <p className="text-xs font-medium text-yellow-700">Total Pendente</p>
                      <p className="text-lg font-bold text-yellow-800 mt-1">
                        {formatCurrency(totais.totalPendente)}
                      </p>
                    </div>
                    <div className="bg-red-50 rounded-lg p-3 border border-red-200">
                      <p className="text-xs font-medium text-red-700">Atrasadas</p>
                      <p className="text-lg font-bold text-red-800 mt-1">
                        {totais.despesasAtrasadas}
                      </p>
                    </div>
                  </div>

                  {/* Abas por Aluno */}
                  <div className="border-b border-gray-200 mb-4">
                    <nav className="flex gap-2 overflow-x-auto">
                      {alunos.map((aluno) => (
                        <button
                          key={aluno.id}
                          onClick={() => setAbaAlunoSelecionada(aluno.id || '')}
                          className={`
                            px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 transition-colors
                            ${abaAlunoSelecionada === aluno.id
                              ? 'border-fisk-500 text-fisk-600'
                              : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                            }
                          `}
                        >
                          {mascaraExibicao.capitalizarPalavrasLongas(aluno.nomeCompleto || '')}
                        </button>
                      ))}
                    </nav>
                  </div>

                  {/* Timeline do Aluno Selecionado */}
                  {alunos.map((aluno) => {
                    if (abaAlunoSelecionada !== aluno.id) return null;

                    const despesasAluno = despesasPorAluno.get(aluno.id) || [];
                    const adesao = despesasAluno.find(d => d.tipo === 'adesao');

                    return (
                      <div key={aluno.id} className="space-y-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="font-semibold text-gray-900">{mascaraExibicao.capitalizarPalavrasLongas(aluno.nomeCompleto || '')}</h3>
                            <p className="text-xs text-gray-500">Cobranças de {anoLetivo}</p>
                          </div>
                          <Link
                            to={`/alunos/${aluno.id}/financeiro`}
                            state={{ from: `/responsaveis/${id}` }}
                            className="text-xs text-fisk-600 hover:text-fisk-800 font-medium"
                          >
                            Ver detalhes completos →
                          </Link>
                        </div>

                        {/* Adesão */}
                        {adesao && (
                          <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="text-xs font-semibold text-gray-700 uppercase">Adesão</p>
                                <span className={`
                                  inline-block mt-1 px-2 py-1 rounded-full text-xs font-semibold
                                  ${adesao.status === 'pago' 
                                    ? 'bg-green-500 text-white' 
                                    : adesao.status === 'atrasado' 
                                    ? 'bg-red-500 text-white' 
                                    : 'bg-yellow-500 text-white'}
                                `}>
                                  {adesao.status === 'pago' ? '✓ Pago' : adesao.status === 'atrasado' ? '! Atrasado' : '○ Pendente'}
                                </span>
                              </div>
                              <div className="text-right">
                                <p className="text-base font-bold text-gray-900">{formatCurrency(adesao.valor)}</p>
                                <p className="text-xs text-gray-500">
                                  Venc: {adesao.dataVencimento.toLocaleDateString('pt-BR')}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Timeline de Mensalidades */}
                        <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                          <p className="text-xs font-semibold text-gray-700 uppercase mb-3">
                            Mensalidades {anoLetivo}
                          </p>
                          <TimelineMensalidades
                            despesas={despesasAluno}
                            anoLetivo={anoLetivo}
                            onMesClick={handleMesClick}
                            compact={true}
                          />
                        </div>

                        {/* Botão de Ação */}
                        <div className="flex gap-2">
                          <button type="button"
                            onClick={() => setAlunoLancamento(aluno.id || null)}
                            className="flex-1 text-center px-4 py-2 bg-fisk-500 text-white rounded-lg hover:bg-fisk-600 text-sm font-medium"
                          >
                            Lançar Mensalidades para {mascaraExibicao.capitalizarPalavrasLongas(aluno.nomeCompleto || '')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow p-4">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Informações do Sistema</h2>
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-gray-500">Cadastrado em</p>
                <p className="mt-1 text-sm text-gray-900">
                  {responsavel.criadoEm.toLocaleDateString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500">Última atualização</p>
                <p className="mt-1 text-sm text-gray-900">
                  {responsavel.atualizadoEm.toLocaleDateString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500">Total de alunos</p>
                <p className="mt-1 text-sm text-gray-900">{alunos.length}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {alunoLancamento && <LancamentoMensalidades emModal tipoInicial="mensalidade" alunoIdInicial={alunoLancamento} responsavelIdInicial={id} onClose={() => { setAlunoLancamento(null); void recarregar(); }} onSaved={() => { setAlunoLancamento(null); void recarregar(); }} />}
      {/* Modal de Despesa */}
      {modalAberto && (
        <MiniModalDespesa
          despesa={despesaSelecionada}
          mes={mesSelecionado}
          anoLetivo={anoLetivo}
          onClose={handleFecharModal}
        />
      )}
    </Layout>
  );
}
