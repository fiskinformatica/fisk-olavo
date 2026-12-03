import { useState, useEffect } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Aluno, Despesa, Responsavel } from '../types';
import { useToast } from '../contexts/ToastContext';
import { atualizarDespesa } from '../services/crudService';
import { dataSaoPaulo } from '../utils/financeiro';
import { Dialog } from './ui/Dialog';

interface ModalEdicaoDespesaProps {
  despesa: Despesa;
  onClose: () => void;
  onSaved: () => void;
}

export function ModalEdicaoDespesa({ despesa, onClose, onSaved }: ModalEdicaoDespesaProps) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);

  const [formData, setFormData] = useState({
    responsavelId: despesa.responsavelId || '',
    alunoId: despesa.alunoId || '',
    tipo: despesa.tipo || 'mensalidade' as 'mensalidade' | 'material' | 'adesao' | 'outra',
    valor: despesa.valor?.toString() || '',
    dataVencimento: despesa.dataVencimento ? dataSaoPaulo(despesa.dataVencimento) : '',
    referencia: despesa.referencia || '',
    observacoes: despesa.observacoes || '',
    titulo: despesa.titulo || '',
  });

  useEffect(() => {
    carregarDados();
  }, []);

  const carregarDados = async () => {
    try {
      setLoading(true);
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

      setAlunos(alunosData.sort((a, b) => a.nomeCompleto.localeCompare(b.nomeCompleto)));
      setResponsaveis(responsaveisData.sort((a, b) => a.nomeCompleto.localeCompare(b.nomeCompleto)));
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
      toast.error('Erro ao carregar dados');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);

    try {
      const resultado = await atualizarDespesa(despesa.id!, {
        responsavelId: formData.responsavelId,
        alunoId: formData.alunoId,
        tipo: formData.tipo,
        valor: parseFloat(formData.valor),
        dataVencimento: new Date(`${formData.dataVencimento}T12:00:00-03:00`),
        referencia: formData.referencia,
        observacoes: formData.observacoes,
        titulo: formData.titulo || undefined,
      });

      if (resultado.sucesso) {
        toast.success('Despesa atualizada com sucesso!');
        onSaved();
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

  const handleAlunoChange = (alunoId: string) => {
    const aluno = alunos.find((a) => a.id === alunoId);
    setFormData({
      ...formData,
      alunoId,
      responsavelId: aluno?.responsavelId || formData.responsavelId,
    });
  };

  const campo = 'w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-800 outline-none transition focus:border-fisk-600 focus:bg-white focus:ring-4 focus:ring-fisk-600/10';
  const rotulo = 'block text-sm font-medium text-stone-700 mb-1.5';

  if (loading) {
    return (
      <Dialog onClose={onClose} titulo="Editar despesa" largura="max-w-3xl">
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-fisk-600 border-t-transparent" />
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog onClose={onClose} titulo="Editar despesa" largura="max-w-3xl">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={rotulo}>
              Aluno *
            </label>
            <select
              value={formData.alunoId}
              onChange={(e) => handleAlunoChange(e.target.value)}
              required
              className={campo}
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
            <label className={rotulo}>
              Responsável *
            </label>
            <select
              value={formData.responsavelId}
              onChange={(e) =>
                setFormData({ ...formData, responsavelId: e.target.value })
              }
              required
              className={campo}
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
            <label className={rotulo}>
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
              className={campo}
            >
              <option value="mensalidade">Mensalidade</option>
              <option value="material">Material didático</option>
              <option value="adesao">Adesão</option>
              <option value="outra">Outra</option>
            </select>
          </div>

          <div>
            <label className={rotulo}>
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
              className={campo}
            />
          </div>

          <div>
            <label className={rotulo}>
              Data de Vencimento *
            </label>
            <input
              type="date"
              value={formData.dataVencimento}
              onChange={(e) =>
                setFormData({ ...formData, dataVencimento: e.target.value })
              }
              required
              className={campo}
            />
          </div>

          <div>
            <label className={rotulo}>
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
              className={campo}
            />
          </div>

          {formData.tipo === 'material' && (
            <div className="sm:col-span-2">
              <label className={rotulo}>
                Título/Descrição
              </label>
              <input
                type="text"
                value={formData.titulo}
                onChange={(e) =>
                  setFormData({ ...formData, titulo: e.target.value })
                }
                placeholder="Ex: Kit de livros Teen 3"
                className={campo}
              />
            </div>
          )}

          <div className="sm:col-span-2">
            <label className={rotulo}>
              Observações
            </label>
            <textarea
              value={formData.observacoes}
              onChange={(e) =>
                setFormData({ ...formData, observacoes: e.target.value })
              }
              rows={3}
              className={campo}
              placeholder="Informações adicionais sobre esta cobrança"
            />
          </div>
        </div>

        <div className="flex gap-3 border-t border-stone-200 pt-5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex-1 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-700 transition hover:bg-stone-50 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 rounded-xl bg-fisk-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-fisk-700 disabled:opacity-50"
          >
            {saving ? 'Salvando...' : 'Salvar alterações'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
