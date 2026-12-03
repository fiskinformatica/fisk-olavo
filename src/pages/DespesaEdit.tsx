import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Despesa, Aluno, Responsavel } from '../types';
import { useToast } from '../contexts/ToastContext';
import { Layout } from '../components/Layout';
import { atualizarDespesa } from '../services/crudService';
import { dataSaoPaulo } from '../utils/financeiro';

export function DespesaEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [despesa, setDespesa] = useState<Despesa | null>(null);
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
    status: 'pendente' as 'pendente' | 'pago' | 'atrasado' | 'cancelado',
  });

  useEffect(() => {
    carregarDados();
  }, [id]);

  const carregarDados = async () => {
    if (!id) {
      toast.error('ID da despesa não fornecido');
      navigate('/financeiro/despesas');
      return;
    }

    try {
      setLoading(true);

      // Carregar despesa
      const docRef = doc(db, 'despesas', id);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        toast.error('Despesa não encontrada');
        navigate('/financeiro/despesas');
        return;
      }

      const despesaData = {
        id: docSnap.id,
        ...docSnap.data(),
        dataVencimento: docSnap.data().dataVencimento?.toDate() || new Date(),
        dataPagamento: docSnap.data().dataPagamento?.toDate(),
        criadoEm: docSnap.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: docSnap.data().atualizadoEm?.toDate() || new Date(),
      } as Despesa;

      setDespesa(despesaData);

      // Formatar data para input[type="date"]
      const dataVencFormatted = despesaData.dataVencimento
        ? dataSaoPaulo(despesaData.dataVencimento)
        : '';

      setFormData({
        responsavelId: despesaData.responsavelId || '',
        alunoId: despesaData.alunoId || '',
        tipo: despesaData.tipo || 'mensalidade',
        valor: despesaData.valor?.toString() || '',
        dataVencimento: dataVencFormatted,
        referencia: despesaData.referencia || '',
        observacoes: despesaData.observacoes || '',
        status: despesaData.status || 'pendente',
      });

      // Carregar alunos e responsáveis
      const [alunosSnap, responsaveisSnap] = await Promise.all([
        getDocs(collection(db, 'alunos')),
        getDocs(collection(db, 'responsaveis')),
      ]);

      const alunosData: Aluno[] = alunosSnap.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          nomeCompleto: data.nomeCompleto || '',
          cpf: data.cpf || '',
          email: data.email || '',
          dataNascimento: data.dataNascimento?.toDate() || new Date(),
          turma: data.turma || '',
          anoLetivo: data.anoLetivo || '',
          status: data.status || 'ativo',
          responsavelId: data.responsavelId || '',
          criadoEm: data.criadoEm?.toDate() || new Date(),
          atualizadoEm: data.atualizadoEm?.toDate() || new Date(),
        };
      });

      const responsaveisData = responsaveisSnap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as Responsavel[];

      setAlunos(alunosData);
      setResponsaveis(responsaveisData);
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
      toast.error('Erro ao carregar dados da despesa');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);

    try {
      const resultado = await atualizarDespesa(id!, {
        responsavelId: formData.responsavelId,
        alunoId: formData.alunoId,
        tipo: formData.tipo,
        valor: parseFloat(formData.valor),
        dataVencimento: new Date(`${formData.dataVencimento}T12:00:00-03:00`),
        referencia: formData.referencia,
        observacoes: formData.observacoes,
      });

      if (resultado.sucesso) {
        toast.success('Despesa atualizada com sucesso!');
        navigate(`/financeiro/despesas/${id}`);
      } else {
        toast.error(resultado.mensagem);
      }
    } catch (error) {
      console.error('Erro ao atualizar despesa:', error);
      toast.error('Erro ao atualizar despesa');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    navigate(`/financeiro/despesas/${id}`);
  };

  const handleAlunoChange = (alunoId: string) => {
    const aluno = alunos.find((a) => a.id === alunoId);
    setFormData({
      ...formData,
      alunoId,
      responsavelId: aluno?.responsavelId || '',
    });
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-fisk-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  if (!despesa) {
    return (
      <Layout>
        <div className="text-center py-20">
          <p className="text-neutral-600">Despesa não encontrada</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-4 mb-2">
            <button
              onClick={handleCancel}
              className="text-neutral-600 hover:text-neutral-900"
            >
              ← Voltar
            </button>
            <h1 className="text-2xl font-bold text-neutral-900">Editar Despesa</h1>
          </div>
          <p className="text-neutral-600 text-sm">
            Atualize os dados da despesa {despesa.referencia}
          </p>
        </div>

        {/* Formulário */}
        <div className="bg-white border border-neutral-200 rounded-lg p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  Aluno *
                </label>
                <select
                  value={formData.alunoId}
                  onChange={(e) => handleAlunoChange(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                >
                  <option value="">Selecione um aluno</option>
                  {alunos.map((aluno) => (
                    <option key={aluno.id} value={aluno.id}>
                      {aluno.nomeCompleto}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  Responsável *
                </label>
                <select
                  value={formData.responsavelId}
                  onChange={(e) =>
                    setFormData({ ...formData, responsavelId: e.target.value })
                  }
                  required
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                >
                  <option value="">Selecione um responsável</option>
                  {responsaveis.map((resp) => (
                    <option key={resp.id} value={resp.id}>
                      {resp.nomeCompleto}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  Tipo *
                </label>
                <select
                  value={formData.tipo}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      tipo: e.target.value as 'mensalidade' | 'material' | 'adesao' | 'outra',
                    })
                  }
                  required
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                >
                  <option value="mensalidade">Mensalidade</option>
                  <option value="material">Material didático</option>
                  <option value="adesao">Adesão</option>
                  <option value="outra">Outra</option>
                </select>
              </div>


              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  Valor (R$) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={formData.valor}
                  onChange={(e) =>
                    setFormData({ ...formData, valor: e.target.value })
                  }
                  required
                  placeholder="100.00"
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  Data de Vencimento *
                </label>
                <input
                  type="date"
                  value={formData.dataVencimento}
                  onChange={(e) =>
                    setFormData({ ...formData, dataVencimento: e.target.value })
                  }
                  required
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  Referência *
                </label>
                <input
                  type="text"
                  value={formData.referencia}
                  onChange={(e) =>
                    setFormData({ ...formData, referencia: e.target.value })
                  }
                  required
                  placeholder="Ex: 2027-02 ou ADESAO-2027"
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  Observações
                </label>
                <textarea
                  value={formData.observacoes}
                  onChange={(e) =>
                    setFormData({ ...formData, observacoes: e.target.value })
                  }
                  rows={3}
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                />
              </div>
            </div>

            {/* Ações */}
            <div className="flex gap-4 pt-4 border-t border-neutral-200">
              <button
                type="button"
                onClick={handleCancel}
                disabled={saving}
                className="px-6 py-2.5 border border-neutral-300 text-neutral-700 rounded-md hover:bg-neutral-50 transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 px-6 py-2.5 bg-fisk-600 text-white rounded-md hover:bg-fisk-700 disabled:opacity-50 transition-colors"
              >
                {saving ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Layout>
  );
}
