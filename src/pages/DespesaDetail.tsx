import * as mascaraExibicao from '../utils/formatters';
import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { AcaoLink } from '../components/ui/Acao';
import { Pencil } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Despesa, Aluno, Responsavel, HistoricoPagamento, Usuario } from '../types';
import { buscarHistoricoPagamentos, estornarPagamento } from '../services/pagamentosService';
import { useAuth } from '../contexts/AuthContext';
import { pagoCentavos, saldoCentavos, situacaoFinanceira, vencida } from '../utils/financeiro';

export function DespesaDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin, usuario } = useAuth();
  const [estornando, setEstornando] = useState(false);
  const [despesa, setDespesa] = useState<Despesa | null>(null);
  const [aluno, setAluno] = useState<Aluno | null>(null);
  const [responsavel, setResponsavel] = useState<Responsavel | null>(null);
  const [historico, setHistorico] = useState<HistoricoPagamento[]>([]);
  const [usuarioCriador, setUsuarioCriador] = useState<string>('');
  const [usuarioAtualizador, setUsuarioAtualizador] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      const despesaDoc = await getDoc(doc(db, 'despesas', id!));
      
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

      // Carregar aluno
      const alunoDoc = await getDoc(doc(db, 'alunos', despesaData.alunoId));
      if (alunoDoc.exists()) {
        setAluno({
          id: alunoDoc.id,
          ...alunoDoc.data(),
          dataNascimento: alunoDoc.data().dataNascimento?.toDate() || new Date(),
          criadoEm: alunoDoc.data().criadoEm?.toDate() || new Date(),
          atualizadoEm: alunoDoc.data().atualizadoEm?.toDate() || new Date(),
        } as Aluno);
      }

      // Carregar responsável
      const respDoc = await getDoc(doc(db, 'responsaveis', despesaData.responsavelId));
      if (respDoc.exists()) {
        setResponsavel({
          id: respDoc.id,
          ...respDoc.data(),
          criadoEm: respDoc.data().criadoEm?.toDate() || new Date(),
          atualizadoEm: respDoc.data().atualizadoEm?.toDate() || new Date(),
        } as Responsavel);
      }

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

  if (loading) {
    return (
      <Layout>
        <div className="text-center py-12">
          <div className="text-lg text-gray-600">Carregando...</div>
        </div>
      </Layout>
    );
  }

  if (!despesa) {
    return (
      <Layout>
        <div className="text-center py-12">
          <div className="text-lg text-gray-600">Despesa não encontrada</div>
        </div>
      </Layout>
    );
  }

  const valorRestante = saldoCentavos(despesa) / 100;
  const situacao = situacaoFinanceira(despesa);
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

  return (
    <Layout>
      <div className="mb-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Detalhes da Despesa</h1>
            <p className="text-gray-600 mt-2">Informações completas da cobrança</p>
          </div>
          <div className="flex gap-3">
            <AcaoLink to={`/financeiro/despesas/${id}/editar`} icone={<Pencil size={14} />}>Editar</AcaoLink>
            {situacao !== 'pago' && situacao !== 'cancelado' && !despesa.excluido && (
              <Link
                to={`/financeiro/despesas/${id}/pagar`}
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
              >
                Registrar Pagamento
              </Link>
            )}
            <button
              onClick={() => navigate('/financeiro/despesas')}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Voltar
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Informações da Despesa</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-gray-500">Tipo</p>
                <p className="mt-1 text-sm text-gray-900">
                  {despesa.titulo || (despesa.tipo === 'adesao' ? 'Adesão' : despesa.tipo === 'mensalidade' ? 'Mensalidade' : despesa.tipo === 'material' ? 'Material didático' : 'Outra')}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Referência</p>
                <p className="mt-1 text-sm text-gray-900">{despesa.referencia}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Ano de referência</p>
                <p className="mt-1 text-sm text-gray-900">{despesa.anoLetivo}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Status</p>
                <span className={`mt-1 inline-block px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(situacao)}`}>
                  {{ pago: 'Pago', atrasado: 'Vencido', pendente: 'Pendente', parcial: 'Parcial', cancelado: 'Cancelado' }[situacao]}{situacao === 'parcial' && vencida(despesa) ? ' · vencido' : ''}
                </span>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Valor Total</p>
                <p className="mt-1 text-lg font-bold text-gray-900">R$ {despesa.valor.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Valor Pago</p>
                <p className="mt-1 text-lg font-bold text-green-600">R$ {(pagoCentavos(despesa) / 100).toFixed(2)}</p>
              </div>
              {valorRestante > 0 && (
                <div className="col-span-2">
                  <p className="text-sm font-medium text-gray-500">Valor Restante</p>
                  <p className="mt-1 text-lg font-bold text-red-600">R$ {valorRestante.toFixed(2)}</p>
                </div>
              )}
              <div>
                <p className="text-sm font-medium text-gray-500">Data de Vencimento</p>
                <p className="mt-1 text-sm text-gray-900">{despesa.dataVencimento.toLocaleDateString('pt-BR')}</p>
              </div>
              {despesa.dataPagamento && (
                <div>
                  <p className="text-sm font-medium text-gray-500">Data do Pagamento</p>
                  <p className="mt-1 text-sm text-gray-900">{despesa.dataPagamento.toLocaleDateString('pt-BR')}</p>
                </div>
              )}
              {despesa.metodoPagamento && (
                <div>
                  <p className="text-sm font-medium text-gray-500">Método de Pagamento</p>
                  <p className="mt-1 text-sm text-gray-900">{getMetodoPagamentoLabel(despesa.metodoPagamento)}</p>
                </div>
              )}
              {despesa.observacoes && (
                <div className="col-span-2">
                  <p className="text-sm font-medium text-gray-500">Observações</p>
                  <p className="mt-1 text-sm text-gray-900">{despesa.observacoes}</p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Aluno e Responsável</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {aluno && (
                <div>
                  <h3 className="font-medium text-gray-900 mb-2">Aluno</h3>
                  <p className="text-sm text-gray-600">{mascaraExibicao.capitalizarPalavrasLongas(aluno.nomeCompleto || '')}</p>
                  <p className="text-sm text-gray-600">CPF: {mascaraExibicao.formatCPF(aluno.cpf || '')}</p>
                  <Link to={`/alunos/${aluno.id}`} state={{ from: `/financeiro/despesas/${id}` }} className="text-sm text-fisk-600 hover:text-fisk-900">
                    Ver detalhes →
                  </Link>
                </div>
              )}
              {responsavel && (
                <div>
                  <h3 className="font-medium text-gray-900 mb-2">Responsável</h3>
                  <p className="text-sm text-gray-600">{mascaraExibicao.capitalizarPalavrasLongas(responsavel.nomeCompleto || '')}</p>
                  <p className="text-sm text-gray-600">CPF: {mascaraExibicao.formatCPF(responsavel.cpf || '')}</p>
                  <p className="text-sm text-gray-600">Telefone: {mascaraExibicao.formatPhone(responsavel.telefone || '')}</p>
                  <Link to={`/responsaveis/${responsavel.id}`} className="text-sm text-fisk-600 hover:text-fisk-900">
                    Ver detalhes →
                  </Link>
                </div>
              )}
            </div>
          </div>

          {historico.length > 0 && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Histórico de Pagamentos</h2>
              <div className="space-y-4">
                {historico.map((item) => (
                  <div key={item.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-medium text-gray-900">R$ {item.valor.toFixed(2)}</p>
                        {item.estornadoEm && <p className="text-sm text-red-700">Estornado em {item.estornadoEm.toLocaleDateString('pt-BR')}: {item.motivoEstorno}</p>}
                        <p className="text-sm text-gray-600 mt-1">
                          {getMetodoPagamentoLabel(item.metodoPagamento)}
                        </p>
                        <p className="text-sm text-gray-600">
                          Data: {item.dataPagamento.toLocaleDateString('pt-BR')}
                        </p>
                        {item.observacoes && (
                          <p className="text-sm text-gray-600 mt-2">{item.observacoes}</p>
                        )}
                      </div>
                      <div className="text-right text-xs text-gray-500">
                        <p>Registrado em:</p>
                        <p>{item.registradoEm.toLocaleDateString('pt-BR')}</p>
                        {isAdmin && !item.estornadoEm && item.id && <button type="button" disabled={estornando} onClick={() => handleEstorno(item.id!)} className="mt-2 text-red-700 underline disabled:opacity-50">Estornar</button>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Auditoria</h2>
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-gray-500">Criado em</p>
                <p className="mt-1 text-sm text-gray-900">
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
                <p className="text-sm font-medium text-gray-500">Última atualização</p>
                <p className="mt-1 text-sm text-gray-900">
                  {despesa.atualizadoEm.toLocaleDateString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Criado por</p>
                <p className="mt-1 text-sm text-gray-900">{usuarioCriador || 'Carregando...'}</p>
              </div>
              {despesa.atualizadoPor && (
                <div>
                  <p className="text-sm font-medium text-gray-500">Atualizado por</p>
                  <p className="mt-1 text-sm text-gray-900">{usuarioAtualizador || 'Carregando...'}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
