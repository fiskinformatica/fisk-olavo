import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Despesa, MetodoPagamento, Aluno, Responsavel } from '../types';
import { registrarPagamento } from '../services/pagamentosService';
import { useAuth } from '../contexts/AuthContext';
import { dataSaoPaulo } from '../utils/financeiro';

export function PagamentoDespesa() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const [despesa, setDespesa] = useState<Despesa | null>(null);
  const [aluno, setAluno] = useState<Aluno | null>(null);
  const [responsavel, setResponsavel] = useState<Responsavel | null>(null);
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  
  const [formData, setFormData] = useState({
    valorPago: '',
    metodoPagamento: '' as MetodoPagamento | '',
    dataPagamento: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()),
    observacoes: '',
  });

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

      // Definir valor padrão como valor restante
      const valorRestante = despesaData.valor - (despesaData.valorPago || 0);
      setFormData(prev => ({
        ...prev,
        valorPago: valorRestante.toFixed(2),
      }));
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
      alert('Erro ao carregar dados');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (salvando) return;
    
    if (!formData.metodoPagamento) {
      alert('Selecione o método de pagamento');
      return;
    }

    const valorPago = parseFloat(formData.valorPago);
    if (isNaN(valorPago) || valorPago <= 0) {
      alert('Valor inválido');
      return;
    }

    setSalvando(true);

    try {
      const resultado = await registrarPagamento(
        id!,
        valorPago,
        formData.metodoPagamento,
        new Date(`${formData.dataPagamento}T12:00:00-03:00`),
        formData.observacoes,
        usuario!.uid
      );

      if (resultado.sucesso) {
        alert(resultado.mensagem);
        navigate(`/financeiro/despesas/${id}`);
      } else {
        alert(resultado.mensagem);
      }
    } catch (error) {
      console.error('Erro ao registrar pagamento:', error);
      alert('Erro ao registrar pagamento');
    } finally {
      setSalvando(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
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

  const valorRestante = despesa.valor - (despesa.valorPago || 0);

  return (
    <Layout>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Registrar Pagamento</h1>
        <p className="text-gray-600 mt-2">Registre o pagamento da despesa</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Informações da Despesa</h2>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div>
                <p className="text-sm font-medium text-gray-500">Aluno</p>
                <p className="mt-1 text-sm text-gray-900">{aluno?.nomeCompleto}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Responsável</p>
                <p className="mt-1 text-sm text-gray-900">{responsavel?.nomeCompleto}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Tipo</p>
                <p className="mt-1 text-sm text-gray-900">
                  {despesa.tipo === 'adesao' ? 'Adesão' : despesa.tipo === 'mensalidade' ? 'Mensalidade' : 'Outra'}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Referência</p>
                <p className="mt-1 text-sm text-gray-900">{despesa.referencia}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Valor Total</p>
                <p className="mt-1 text-sm text-gray-900">R$ {despesa.valor.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Já Pago</p>
                <p className="mt-1 text-sm text-gray-900">R$ {(despesa.valorPago || 0).toFixed(2)}</p>
              </div>
            </div>

            <div className="bg-fisk-50 border border-fisk-200 rounded-lg p-4 mb-6">
              <p className="text-sm font-medium text-fisk-900">Valor Restante</p>
              <p className="text-2xl font-bold text-fisk-900">R$ {valorRestante.toFixed(2)}</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="valorPago" className="block text-sm font-medium text-gray-700">
                  Valor do Pagamento *
                </label>
                <input
                  type="number"
                  id="valorPago"
                  name="valorPago"
                  value={formData.valorPago}
                  onChange={handleChange}
                  step="0.01"
                  min="0.01"
                  max={valorRestante}
                  required
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-fisk-500 focus:border-fisk-500"
                />
                <p className="mt-1 text-sm text-gray-500">
                  Valor máximo: R$ {valorRestante.toFixed(2)}
                </p>
              </div>

              <div>
                <label htmlFor="metodoPagamento" className="block text-sm font-medium text-gray-700">
                  Método de Pagamento *
                </label>
                <select
                  id="metodoPagamento"
                  name="metodoPagamento"
                  value={formData.metodoPagamento}
                  onChange={handleChange}
                  required
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-fisk-500 focus:border-fisk-500"
                >
                  <option value="">Selecione...</option>
                  <option value="dinheiro">Dinheiro</option>
                  <option value="pix">PIX</option>
                  <option value="cartao_credito">Cartão de Crédito</option>
                  <option value="cartao_debito">Cartão de Débito</option>
                  <option value="boleto">Boleto</option>
                  <option value="transferencia">Transferência</option>
                  <option value="link">Link</option>
                  <option value="outros">Outros</option>
                </select>
              </div>

              <div>
                <label htmlFor="dataPagamento" className="block text-sm font-medium text-gray-700">
                  Data do Pagamento *
                </label>
                <input
                  type="date"
                  id="dataPagamento"
                  name="dataPagamento"
                  max={dataSaoPaulo(new Date())}
                  value={formData.dataPagamento}
                  onChange={handleChange}
                  required
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-fisk-500 focus:border-fisk-500"
                />
              </div>

              <div>
                <label htmlFor="observacoes" className="block text-sm font-medium text-gray-700">
                  Observações
                </label>
                <textarea
                  id="observacoes"
                  name="observacoes"
                  value={formData.observacoes}
                  onChange={handleChange}
                  rows={3}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-fisk-500 focus:border-fisk-500"
                />
              </div>

              <div className="flex justify-end space-x-4">
                <button
                  type="button"
                  onClick={() => navigate(`/financeiro/despesas/${id}`)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {salvando ? 'Registrando...' : 'Registrar Pagamento'}
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Dicas</h2>
            <div className="space-y-4 text-sm text-gray-600">
              <p>
                • Você pode registrar pagamentos parciais. O sistema calculará automaticamente o valor restante.
              </p>
              <p>
                • A despesa só será marcada como "Paga" quando o valor total for quitado.
              </p>
              <p>
                • Todos os pagamentos ficam registrados no histórico para auditoria.
              </p>
              <p>
                • Certifique-se de selecionar o método de pagamento correto para fins de controle.
              </p>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
