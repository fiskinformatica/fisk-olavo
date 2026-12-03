import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Responsavel } from '../types';
import { useToast } from '../contexts/ToastContext';
import { Layout } from '../components/Layout';
import { MaskedInput, MASKS } from '../components/MaskedInput';
import { unformatCPF, unformatPhone, unformatCEP } from '../utils/formatters';
import { atualizarResponsavel } from '../services/crudService';

export function ResponsavelEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [responsavel, setResponsavel] = useState<Responsavel | null>(null);

  const [formData, setFormData] = useState({
    nomeCompleto: '',
    cpf: '',
    telefone: '',
    email: '',
    parentesco: '',
    endereco: '',
    cep: '',
  });

  useEffect(() => {
    carregarResponsavel();
  }, [id]);

  const carregarResponsavel = async () => {
    if (!id) {
      toast.error('ID do responsável não fornecido');
      navigate('/visualizacao');
      return;
    }

    try {
      setLoading(true);
      const docRef = doc(db, 'responsaveis', id);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = {
          id: docSnap.id,
          ...docSnap.data(),
          criadoEm: docSnap.data().criadoEm?.toDate() || new Date(),
          atualizadoEm: docSnap.data().atualizadoEm?.toDate() || new Date(),
        } as Responsavel;

        setResponsavel(data);
        setFormData({
          nomeCompleto: data.nomeCompleto || '',
          cpf: data.cpf || '',
          telefone: data.telefone || '',
          email: data.email || '',
          parentesco: data.parentesco || '',
          endereco: data.endereco || '',
          cep: data.cep || '',
        });
      } else {
        toast.error('Responsável não encontrado');
        navigate('/visualizacao');
      }
    } catch (error) {
      console.error('Erro ao carregar responsável:', error);
      toast.error('Erro ao carregar dados do responsável');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const resultado = await atualizarResponsavel(id!, {
        nomeCompleto: formData.nomeCompleto,
        cpf: unformatCPF(formData.cpf),
        telefone: unformatPhone(formData.telefone),
        email: formData.email,
        parentesco: formData.parentesco,
        endereco: formData.endereco,
        cep: unformatCEP(formData.cep),
      });

      if (resultado.sucesso) {
        toast.success('Responsável atualizado com sucesso!');
        navigate(`/responsaveis/${id}`);
      } else {
        toast.error(resultado.mensagem);
      }
    } catch (error) {
      console.error('Erro ao atualizar responsável:', error);
      toast.error('Erro ao atualizar responsável');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    navigate(`/responsaveis/${id}`);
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

  if (!responsavel) {
    return (
      <Layout>
        <div className="text-center py-20">
          <p className="text-neutral-600">Responsável não encontrado</p>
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
            <h1 className="text-2xl font-bold text-neutral-900">Editar Responsável</h1>
          </div>
          <p className="text-neutral-600 text-sm">
            Atualize os dados do responsável {responsavel.nomeCompleto}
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
                  Telefone *
                </label>
                <MaskedInput
                  mask={MASKS.PHONE}
                  value={formData.telefone}
                  onChange={(e) =>
                    setFormData({ ...formData, telefone: e.target.value })
                  }
                  placeholder="(00) 00000-0000"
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
                  Parentesco *
                </label>
                <select
                  value={formData.parentesco}
                  onChange={(e) =>
                    setFormData({ ...formData, parentesco: e.target.value })
                  }
                  required
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                >
                  <option value="">Selecione...</option>
                  <option value="Pai">Pai</option>
                  <option value="Mãe">Mãe</option>
                  <option value="Avô">Avô</option>
                  <option value="Avó">Avó</option>
                  <option value="Tio">Tio</option>
                  <option value="Tia">Tia</option>
                  <option value="Padrasto">Padrasto</option>
                  <option value="Madrasta">Madrasta</option>
                  <option value="Tutor Legal">Tutor Legal</option>
                  <option value="Outro">Outro</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  CEP
                </label>
                <MaskedInput
                  mask={MASKS.CEP}
                  value={formData.cep}
                  onChange={(e) => setFormData({ ...formData, cep: e.target.value })}
                  placeholder="00000-000"
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-2">
                Endereço
              </label>
              <input
                type="text"
                value={formData.endereco}
                onChange={(e) =>
                  setFormData({ ...formData, endereco: e.target.value })
                }
                className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
              />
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
