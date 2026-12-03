import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Aluno } from '../types';
import { useToast } from '../contexts/ToastContext';
import { Layout } from '../components/Layout';
import { MaskedInput, MASKS } from '../components/MaskedInput';
import { unformatCPF } from '../utils/formatters';
import { atualizarAluno } from '../services/crudService';
import TurmaSelector from '../components/TurmaSelector';

export function AlunoEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aluno, setAluno] = useState<Aluno | null>(null);

  const [formData, setFormData] = useState({
    nomeCompleto: '',
    cpf: '',
    email: '',
    dataNascimento: '',
    turma: '',
    anoLetivo: '',
    status: 'ativo' as 'ativo' | 'inativo',
  });

  useEffect(() => {
    carregarAluno();
  }, [id]);

  const carregarAluno = async () => {
    if (!id) {
      toast.error('ID do aluno não fornecido');
      navigate('/visualizacao');
      return;
    }

    try {
      setLoading(true);
      const docRef = doc(db, 'alunos', id);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data();
        const alunoData: Aluno = {
          id: docSnap.id,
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

        setAluno(alunoData);
        
        // Formatar data para input[type="date"]
        const dataNascFormatted = alunoData.dataNascimento
          ? alunoData.dataNascimento.toISOString().split('T')[0]
          : '';

        setFormData({
          nomeCompleto: alunoData.nomeCompleto || '',
          cpf: alunoData.cpf || '',
          email: alunoData.email || '',
          dataNascimento: dataNascFormatted,
          turma: alunoData.turma || '',
          anoLetivo: alunoData.anoLetivo || '',
          status: alunoData.status || 'ativo',
        });
      } else {
        toast.error('Aluno não encontrado');
        navigate('/visualizacao');
      }
    } catch (error) {
      console.error('Erro ao carregar aluno:', error);
      toast.error('Erro ao carregar dados do aluno');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const resultado = await atualizarAluno(id!, {
        nomeCompleto: formData.nomeCompleto,
        cpf: unformatCPF(formData.cpf),
        email: formData.email,
        dataNascimento: new Date(formData.dataNascimento),
        turma: formData.turma,
        anoLetivo: formData.anoLetivo,
        status: formData.status,
      });

      if (resultado.sucesso) {
        toast.success('Aluno atualizado com sucesso!');
        navigate(`/alunos/${id}`);
      } else {
        toast.error(resultado.mensagem);
      }
    } catch (error) {
      console.error('Erro ao atualizar aluno:', error);
      toast.error('Erro ao atualizar aluno');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    navigate(`/alunos/${id}`);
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

  if (!aluno) {
    return (
      <Layout>
        <div className="text-center py-20">
          <p className="text-neutral-600">Aluno não encontrado</p>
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
            <h1 className="text-2xl font-bold text-neutral-900">Editar Aluno</h1>
          </div>
          <p className="text-neutral-600 text-sm">
            Atualize os dados do aluno {aluno.nomeCompleto}
          </p>
        </div>

        {/* Formulário */}
        <div className="bg-white border border-neutral-200 rounded-lg p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  value={formData.nomeCompleto}
                  onChange={(e) =>
                    setFormData({ ...formData, nomeCompleto: e.target.value })
                  }
                  required
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  CPF *
                </label>
                <MaskedInput
                  mask={MASKS.CPF}
                  value={formData.cpf}
                  onChange={(e) => setFormData({ ...formData, cpf: e.target.value })}
                  placeholder="000.000.000-00"
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  Email *
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  required
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  Data de Nascimento *
                </label>
                <input
                  type="date"
                  value={formData.dataNascimento}
                  onChange={(e) =>
                    setFormData({ ...formData, dataNascimento: e.target.value })
                  }
                  required
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  Turma *
                </label>
                <TurmaSelector
                  value={formData.turma}
                  onChange={(turma) => setFormData({ ...formData, turma })}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  Ano Letivo *
                </label>
                <input
                  type="text"
                  value={formData.anoLetivo}
                  onChange={(e) =>
                    setFormData({ ...formData, anoLetivo: e.target.value })
                  }
                  required
                  placeholder="2027"
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  Status *
                </label>
                <select
                  value={formData.status}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      status: e.target.value as 'ativo' | 'inativo',
                    })
                  }
                  required
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                >
                  <option value="ativo">Ativo</option>
                  <option value="inativo">Inativo</option>
                </select>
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
