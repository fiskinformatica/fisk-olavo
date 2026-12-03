import { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { collection, addDoc, doc, getDoc, updateDoc, getDocs, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Aluno, Responsavel } from '../types';
import { dataCivilParaCampo, dataCivilParaDate } from '../utils/dataCivil';
import { DataNascimento } from '../components/DataNascimento';
import { MaskedInput, MASKS } from '../components/MaskedInput';
import { capitalizarPalavrasLongas, formatCPF, formatRG, unformatCPF } from '../utils/formatters';

export function AlunoForm() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const [formData, setFormData] = useState({
    nomeCompleto: '',
    cpf: '',
    rg: '',
    email: '',
    dataNascimento: '',
    status: 'ativo' as Aluno['status'],
    responsavelId: searchParams.get('responsavelId') || '',
  });

  useEffect(() => {
    loadResponsaveis();
    if (id) {
      loadAluno();
    }
  }, [id]);

  const loadResponsaveis = async () => {
    try {
      const snapshot = await getDocs(collection(db, 'responsaveis'));
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as Responsavel[];
      setResponsaveis(data.filter(responsavel => responsavel.ativo !== false && !responsavel.excluido));
    } catch (error) {
      console.error('Erro ao carregar responsáveis:', error);
    }
  };

  const loadAluno = async () => {
    try {
      const docRef = doc(db, 'alunos', id!);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        const data = docSnap.data();
        setFormData({
          nomeCompleto: data.nomeCompleto,
          cpf: formatCPF(data.cpf),
          rg: data.rg || '',
          email: data.email,
          dataNascimento: data.dataNascimento?.toDate() ? dataCivilParaCampo(data.dataNascimento.toDate()) : '',
          status: data.status,
          responsavelId: data.responsavelId,
        });
      }
    } catch (error) {
      console.error('Erro ao carregar aluno:', error);
      alert('Erro ao carregar aluno');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const dataToSave = {
        nomeCompleto: capitalizarPalavrasLongas(formData.nomeCompleto.trim()),
        cpf: unformatCPF(formData.cpf),
        rg: formData.rg.trim().toUpperCase(),
        email: formData.email,
        dataNascimento: Timestamp.fromDate(dataCivilParaDate(formData.dataNascimento)),
        status: formData.status,
        responsavelId: formData.responsavelId,
      };

      if (id) {
        // Atualizar
        await updateDoc(doc(db, 'alunos', id), {
          ...dataToSave,
          atualizadoEm: Timestamp.now(),
        });
      } else {
        // Criar novo
        await addDoc(collection(db, 'alunos'), {
          ...dataToSave,
          anoLetivo: String(new Date().getFullYear()),
          criadoEm: Timestamp.now(),
          atualizadoEm: Timestamp.now(),
        });
      }
      navigate('/alunos');
    } catch (error) {
      console.error('Erro ao salvar aluno:', error);
      alert('Erro ao salvar aluno');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const campo = 'w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-800 outline-none transition focus:border-fisk-600 focus:bg-white focus:ring-4 focus:ring-fisk-600/10';
  const rotulo = 'block text-sm font-medium text-stone-700 mb-1.5';

  return (
    <Layout>
      <div className="mx-auto max-w-3xl">
        <div className="mb-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-fisk-600">Alunos</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">
            {id ? 'Editar aluno' : 'Novo aluno'}
          </h1>
          <p className="mt-1 text-sm text-stone-500">Preencha os dados cadastrais do aluno.</p>
        </div>

        <form onSubmit={handleSubmit} className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.03)]">
          <div className="space-y-5">
            <div>
              <label htmlFor="nomeCompleto" className={rotulo}>
                Nome Completo *
              </label>
              <input
                type="text"
                id="nomeCompleto"
                name="nomeCompleto"
                value={formData.nomeCompleto}
                onChange={handleChange}
                required
                className={campo}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cpf" className={rotulo}>
                  CPF *
                </label>
                <MaskedInput
                  name="cpf"
                  mask={MASKS.CPF}
                  value={formData.cpf}
                  onChange={handleChange}
                  placeholder="000.000.000-00"
                  className={campo}
                  required
                />
              </div>

              <div>
                <label htmlFor="rg" className={rotulo}>RG</label>
                <input id="rg" name="rg" value={formData.rg} onChange={e => setFormData(atual => ({ ...atual, rg: formatRG(e.target.value.toUpperCase()) }))} className={campo} />
              </div>

              <div>
                <label htmlFor="email" className={rotulo}>
                  E-mail *
                </label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  className={campo}
                />
              </div>

              <div>
                <label htmlFor="status" className={rotulo}>
                  Situação *
                </label>
                <select
                  id="status"
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                  required
                  className={campo}
                >
                  <option value="ativo">Ativo</option>
                  <option value="inativo">Inativo</option>
                </select>
              </div>
            </div>

            <DataNascimento value={formData.dataNascimento} onChange={dataNascimento => setFormData(atual => ({ ...atual, dataNascimento }))} required />

            <div>
              <label htmlFor="responsavelId" className={rotulo}>
                Responsável *
              </label>
              <select
                id="responsavelId"
                name="responsavelId"
                value={formData.responsavelId}
                onChange={handleChange}
                required
                className={campo}
              >
                <option value="">Selecione um responsável...</option>
                {responsaveis.map((resp) => (
                  <option key={resp.id} value={resp.id}>
                    {capitalizarPalavrasLongas(resp.nomeCompleto)} - {formatCPF(resp.cpf || '')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3 border-t border-stone-200 pt-5">
            <button
              type="button"
              onClick={() => navigate('/alunos')}
              className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-700 transition hover:bg-stone-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-fisk-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-fisk-700 disabled:opacity-50"
            >
              {loading ? 'Salvando...' : 'Salvar aluno'}
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
}
