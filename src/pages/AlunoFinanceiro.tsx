import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Aluno, Responsavel, Despesa } from '../types';
import { buscarDespesasAluno } from '../services/pagamentosService';
import { gerarDespesasAluno } from '../services/despesasService';
import { useAuth } from '../contexts/AuthContext';
import TimelineMensalidades from '../components/TimelineMensalidades';
import MiniModalDespesa from '../components/MiniModalDespesa';

export function AlunoFinanceiro() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const [aluno, setAluno] = useState<Aluno | null>(null);
  const [responsavel, setResponsavel] = useState<Responsavel | null>(null);
  const [despesas, setDespesas] = useState<Despesa[]>([]);
  const [loading, setLoading] = useState(true);
  const [gerando, setGerando] = useState(false);
  const [filtroAnoLetivo, setFiltroAnoLetivo] = useState(String(new Date().getFullYear()));
  const [modalAberto, setModalAberto] = useState(false);
  const [despesaSelecionada, setDespesaSelecionada] = useState<Despesa | null>(null);
  const [mesSelecionado, setMesSelecionado] = useState('');

  useEffect(() => {
    loadData();
  }, [id, filtroAnoLetivo]);

  const loadData = async () => {
    try {
      const alunoDoc = await getDoc(doc(db, 'alunos', id!));
      
      if (!alunoDoc.exists()) {
        alert('Aluno não encontrado');
        navigate('/alunos');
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

      const respDoc = await getDoc(doc(db, 'responsaveis', alunoData.responsavelId));
      if (respDoc.exists()) {
        setResponsavel({
          id: respDoc.id,
          ...respDoc.data(),
          criadoEm: respDoc.data().criadoEm?.toDate() || new Date(),
          atualizadoEm: respDoc.data().atualizadoEm?.toDate() || new Date(),
        } as Responsavel);
      }

      const despesasData = await buscarDespesasAluno(id!, filtroAnoLetivo);
      setDespesas(despesasData.filter(d => !d.excluido));
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleGerarDespesas = async () => {
    if (!aluno || !responsavel) return;

    if (!confirm(`Gerar despesas para ${aluno.nomeCompleto}?\n\nIsso criará:\n- 1 adesão de R$ 600,00\n- 11 mensalidades de R$ 100,00 cada (fev-dez)\n\nDespesas já existentes não serão duplicadas.`)) {
      return;
    }

    setGerando(true);
    try {
      const resultado = await gerarDespesasAluno(
        aluno.id!,
        responsavel.id!,
        filtroAnoLetivo,
        usuario!.uid
      );

      alert(resultado.mensagem);
      if (resultado.sucesso) {
        await loadData();
      }
    } catch (error) {
      console.error('Erro ao gerar despesas:', error);
      alert('Erro ao gerar despesas');
    } finally {
      setGerando(false);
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

  const totalDespesas = despesas.reduce((sum, d) => sum + d.valor, 0);
  const totalPago = despesas.reduce((sum, d) => sum + (d.valorPago || 0), 0);
  const totalPendente = totalDespesas - totalPago;
  const despesasPagas = despesas.filter(d => d.status === 'pago').length;
  const despesasAtrasadas = despesas.filter(d => d.status === 'atrasado').length;

  // Separar adesão das mensalidades
  const adesao = despesas.find(d => d.tipo === 'adesao' && d.anoLetivo === filtroAnoLetivo);
  const mensalidades = despesas.filter(d => d.tipo === 'mensalidade' && d.anoLetivo === filtroAnoLetivo);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pago': return 'bg-green-100 text-green-800';
      case 'atrasado': return 'bg-red-100 text-red-800';
      default: return 'bg-yellow-100 text-yellow-800';
    }
  };

  return (
    <Layout>
      <div className="mb-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Gestão Financeira</h1>
            <p className="text-gray-600 mt-2">{aluno.nomeCompleto}</p>
          </div>
          <div className="space-x-4">
            <button
              onClick={handleGerarDespesas}
              disabled={gerando}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
            >
              {gerando ? 'Gerando...' : 'Gerar Despesas'}
            </button>
            <Link
              to={`/alunos/${id}`}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 inline-block"
            >
              Ver Perfil
            </Link>
          </div>
        </div>
      </div>

      {/* Cards de resumo - compactados */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-6">
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-xs font-medium text-gray-600">Total de Despesas</p>
          <p className="text-xl font-bold text-gray-900 mt-1">R$ {totalDespesas.toFixed(2)}</p>
          <p className="text-xs text-gray-500 mt-1">{despesas.length} despesa(s)</p>
        </div>

        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-xs font-medium text-gray-600">Total Pago</p>
          <p className="text-xl font-bold text-green-600 mt-1">R$ {totalPago.toFixed(2)}</p>
          <p className="text-xs text-gray-500 mt-1">{despesasPagas} despesa(s)</p>
        </div>

        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-xs font-medium text-gray-600">Total Pendente</p>
          <p className="text-xl font-bold text-yellow-600 mt-1">R$ {totalPendente.toFixed(2)}</p>
          <p className="text-xs text-gray-500 mt-1">{despesas.length - despesasPagas} despesa(s)</p>
        </div>

        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-xs font-medium text-gray-600">Atrasadas</p>
          <p className="text-xl font-bold text-red-600 mt-1">{despesasAtrasadas}</p>
          <p className="text-xs text-gray-500 mt-1">despesa(s)</p>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow mb-3 p-4">
        <div className="flex items-center justify-between">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Ano de referência
            </label>
            <select
              value={filtroAnoLetivo}
              onChange={(e) => setFiltroAnoLetivo(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500"
            >
              <option value="2027">2027</option>
              <option value="2026">2026</option>
              <option value="2025">2025</option>
            </select>
          </div>
          {responsavel && (
            <div className="text-right">
              <p className="text-sm font-medium text-gray-700">Responsável Financeiro</p>
              <p className="text-sm text-gray-900">{responsavel.nomeCompleto}</p>
              <Link to={`/responsaveis/${responsavel.id}`} className="text-sm text-fisk-600 hover:text-fisk-900">
                Ver detalhes →
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Seção ADESÃO */}
      {adesao && (
        <div className="bg-white rounded-lg shadow mb-3 p-4">
          <h3 className="text-sm font-bold text-gray-900 mb-3 uppercase tracking-wide">
            Adesão {filtroAnoLetivo}
          </h3>
          <div className={`
            flex items-center justify-between p-3 rounded-lg border-2
            ${adesao.status === 'pago' 
              ? 'bg-green-50 border-green-300' 
              : adesao.status === 'atrasado' 
              ? 'bg-red-50 border-red-300' 
              : 'bg-yellow-50 border-yellow-300'}
          `}>
            <div>
              <div className="flex items-center gap-2">
                <span className={`
                  px-3 py-1 rounded-full text-xs font-semibold
                  ${adesao.status === 'pago' 
                    ? 'bg-green-500 text-white' 
                    : adesao.status === 'atrasado' 
                    ? 'bg-red-500 text-white' 
                    : 'bg-yellow-500 text-white'}
                `}>
                  {adesao.status === 'pago' ? '✓ Pago' : adesao.status === 'atrasado' ? '! Atrasado' : '○ Pendente'}
                </span>
                <span className="text-sm text-gray-600">
                  Venc: {adesao.dataVencimento.toLocaleDateString('pt-BR')}
                </span>
              </div>
              <div className="mt-1 text-xs text-gray-500">{adesao.referencia}</div>
            </div>
            <div className="text-right">
              <div className="text-xl font-bold text-gray-900">
                R$ {adesao.valor.toFixed(2)}
              </div>
              {adesao.status !== 'pago' && (
                <Link
                  to={`/financeiro/despesas/${adesao.id}/pagar`}
                  className="text-sm text-fisk-600 hover:text-fisk-800 font-medium"
                >
                  Pagar agora →
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Seção MENSALIDADES com Timeline Visual */}
      <div className="bg-white rounded-lg shadow mb-3 p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide">
            Mensalidades {filtroAnoLetivo}
          </h3>
          <Link
            to="/financeiro/lancamento-mensalidades"
            className="text-sm text-fisk-600 hover:text-fisk-800 font-medium"
          >
            + Lançar mensalidades
          </Link>
        </div>
        
        {mensalidades.length === 0 ? (
          <div className="text-center py-8 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
            <p className="text-gray-600 text-sm mb-3">
              Nenhuma mensalidade lançada para {filtroAnoLetivo}
            </p>
            <Link
              to="/financeiro/lancamento-mensalidades"
              className="inline-block px-4 py-2 bg-fisk-500 text-white rounded-lg hover:bg-fisk-600 text-sm font-medium"
            >
              Lançar Mensalidades
            </Link>
          </div>
        ) : (
          <TimelineMensalidades
            despesas={despesas}
            anoLetivo={filtroAnoLetivo}
            onMesClick={handleMesClick}
          />
        )}
      </div>

      {/* Tabela Completa de Despesas - Compactada */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-base font-bold text-gray-900">Todas as Despesas (Visão Detalhada)</h2>
          <button
            onClick={handleGerarDespesas}
            disabled={gerando}
            className="text-sm px-3 py-1 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
          >
            {gerando ? 'Gerando...' : 'Gerar Despesas'}
          </button>
        </div>

        {despesas.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-gray-600 mb-4">Nenhuma despesa cadastrada para este aluno</p>
            <button
              onClick={handleGerarDespesas}
              className="px-4 py-2 bg-fisk-600 text-white rounded-md hover:bg-fisk-700"
            >
              Gerar Despesas do Ano
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50 sticky top-0">
                <tr>
                  <th className="px-3 py-2 text-left text-[10px] font-medium text-gray-500 uppercase">Tipo</th>
                  <th className="px-3 py-2 text-left text-[10px] font-medium text-gray-500 uppercase">Referência</th>
                  <th className="px-3 py-2 text-left text-[10px] font-medium text-gray-500 uppercase">Valor</th>
                  <th className="px-3 py-2 text-left text-[10px] font-medium text-gray-500 uppercase">Pago</th>
                  <th className="px-3 py-2 text-left text-[10px] font-medium text-gray-500 uppercase">Vencimento</th>
                  <th className="px-3 py-2 text-left text-[10px] font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-3 py-2 text-right text-[10px] font-medium text-gray-500 uppercase">Ações</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {despesas.map((despesa) => (
                  <tr key={despesa.id} className="hover:bg-gray-50">
                    <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900">
                      {despesa.tipo === 'adesao' ? 'Adesão' : despesa.tipo === 'mensalidade' ? 'Mensalidade' : 'Outra'}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">{despesa.referencia}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900">R$ {despesa.valor.toFixed(2)}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-xs text-green-600">
                      R$ {(despesa.valorPago || 0).toFixed(2)}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                      {despesa.dataVencimento.toLocaleDateString('pt-BR')}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className={`px-2 inline-flex text-[10px] leading-5 font-semibold rounded-full ${getStatusColor(despesa.status)}`}>
                        {despesa.status === 'pago' ? 'Pago' : despesa.status === 'atrasado' ? 'Atrasado' : 'Pendente'}
                      </span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-right text-xs font-medium">
                      <Link
                        to={`/financeiro/despesas/${despesa.id}`}
                        className="text-fisk-600 hover:text-fisk-900 mr-3"
                      >
                        Ver
                      </Link>
                      {despesa.status !== 'pago' && (
                        <Link
                          to={`/financeiro/despesas/${despesa.id}/pagar`}
                          className="text-green-600 hover:text-green-900"
                        >
                          Pagar
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Despesa */}
      {modalAberto && (
        <MiniModalDespesa
          despesa={despesaSelecionada}
          mes={mesSelecionado}
          anoLetivo={filtroAnoLetivo}
          onClose={handleFecharModal}
        />
      )}
    </Layout>
  );
}
