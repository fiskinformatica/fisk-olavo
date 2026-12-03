import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { EnderecoCep } from '../components/EnderecoCep';
import { collection, addDoc, doc, getDoc, getDocs, query, where, updateDoc, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Responsavel } from '../types';
import { MaskedInput, MASKS } from '../components/MaskedInput';
import { capitalizarPalavrasLongas, formatCPF, formatPhone, formatCEP, unformatCPF, unformatPhone, unformatCEP, cpfValido } from '../utils/formatters';

export function ResponsavelForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');
  const [formData, setFormData] = useState<Omit<Responsavel, 'id' | 'criadoEm' | 'atualizadoEm'>>({
    nomeCompleto: '',
    cpf: '',
    telefone: '',
    email: '',
    parentesco: '',
    endereco: '',
    cep: '',
  });

  useEffect(() => {
    if (id) {
      loadResponsavel();
    }
  }, [id]);

  const loadResponsavel = async () => {
    try {
      const docRef = doc(db, 'responsaveis', id!);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        const data = docSnap.data();
        setFormData({
          nomeCompleto: data.nomeCompleto,
          cpf: formatCPF(data.cpf),
          telefone: formatPhone(data.telefone),
          email: data.email,
          parentesco: data.parentesco,
          endereco: data.endereco,
          cep: formatCEP(data.cep),
        });
      }
    } catch (error) {
      console.error('Erro ao carregar responsável:', error);
      alert('Erro ao carregar responsável');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErro('');
    const cpf = unformatCPF(formData.cpf);
    const telefone = unformatPhone(formData.telefone);
    if (cpf && !cpfValido(cpf)) { setErro('Informe um CPF válido.'); return; }
    if (telefone && telefone.length !== 10 && telefone.length !== 11) { setErro('Informe um telefone válido com DDD.'); return; }
    setLoading(true);

    try {
      if (cpf) {
        const existentes = await getDocs(query(collection(db, 'responsaveis'), where('cpf', '==', cpf)));
        if (existentes.docs.some(d => d.id !== id)) { setErro('Já existe um responsável com este CPF.'); return; }
      }
      const dataToSave = {
        nomeCompleto: capitalizarPalavrasLongas(formData.nomeCompleto.trim().replace(/\s+/g, ' ')),
        cpf: unformatCPF(formData.cpf),
        telefone: unformatPhone(formData.telefone),
        email: formData.email.trim().toLowerCase(),
        parentesco: formData.parentesco,
        endereco: capitalizarPalavrasLongas(formData.endereco.trim()),
        cep: unformatCEP(formData.cep),
      };

      if (id) {
        // Atualizar
        await updateDoc(doc(db, 'responsaveis', id), {
          ...dataToSave,
          atualizadoEm: Timestamp.now(),
        });
      } else {
        // Criar novo
        await addDoc(collection(db, 'responsaveis'), {
          ...dataToSave,
          criadoEm: Timestamp.now(),
          atualizadoEm: Timestamp.now(),
        });
      }
      navigate('/responsaveis');
    } catch (error) {
      console.error('Erro ao salvar responsável:', error);
      alert('Erro ao salvar responsável');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const campo = 'w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-800 outline-none transition focus:border-fisk-600 focus:bg-white focus:ring-4 focus:ring-fisk-600/10';
  const rotulo = 'block text-sm font-medium text-stone-700 mb-1.5';

  return (
    <Layout>
      <div className="mx-auto max-w-3xl">
        <div className="mb-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-fisk-600">Responsáveis</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">
            {id ? 'Editar responsável' : 'Novo responsável'}
          </h1>
          <p className="mt-1 text-sm text-stone-500">Preencha os dados cadastrais do responsável financeiro.</p>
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
                  CPF
                </label>
                <MaskedInput
                  name="cpf"
                  mask={MASKS.CPF}
                  value={formData.cpf}
                  onChange={handleChange}
                  placeholder="000.000.000-00"
                  className={campo}
                />
              </div>

              <div>
                <label htmlFor="telefone" className={rotulo}>
                  Telefone
                </label>
                <MaskedInput
                  name="telefone"
                  mask={MASKS.PHONE}
                  value={formData.telefone}
                  onChange={handleChange}
                  placeholder="(00) 00000-0000"
                  className={campo}
                />
              </div>

              <div>
                <label htmlFor="email" className={rotulo}>
                  E-mail
                </label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className={campo}
                />
              </div>

              <div>
                <label htmlFor="parentesco" className={rotulo}>
                  Parentesco
                </label>
                <select
                  id="parentesco"
                  name="parentesco"
                  value={formData.parentesco}
                  onChange={handleChange}
                  className={campo}
                >
                  <option value="">Selecione...</option>
                  <option value="Pai">Pai</option>
                  <option value="Mãe">Mãe</option>
                  <option value="Avô">Avô</option>
                  <option value="Avó">Avó</option>
                  <option value="Tio">Tio</option>
                  <option value="Tia">Tia</option>
                  <option value="Outro">Outro</option>
                </select>
              </div>
            </div>

            <EnderecoCep value={formData} onChange={endereco => setFormData(atual => ({ ...atual, ...endereco }))} />
          </div>

          {erro && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{erro}</p>}

          <div className="mt-6 flex justify-end gap-3 border-t border-stone-200 pt-5">
            <button
              type="button"
              onClick={() => navigate('/responsaveis')}
              className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-700 transition hover:bg-stone-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-fisk-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-fisk-700 disabled:opacity-50"
            >
              {loading ? 'Salvando...' : 'Salvar responsável'}
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
}
