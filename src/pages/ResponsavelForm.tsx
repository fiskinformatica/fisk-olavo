import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { collection, addDoc, doc, getDoc, getDocs, query, where, updateDoc, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Responsavel } from '../types';
import { MaskedInput, MASKS } from '../components/MaskedInput';
import { formatCPF, formatPhone, formatCEP, unformatCPF, unformatPhone, unformatCEP, cpfValido } from '../utils/formatters';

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
        nomeCompleto: formData.nomeCompleto.trim().replace(/\s+/g, ' '),
        cpf: unformatCPF(formData.cpf),
        telefone: unformatPhone(formData.telefone),
        email: formData.email.trim().toLowerCase(),
        parentesco: formData.parentesco,
        endereco: formData.endereco,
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

  return (
    <Layout>
      <div className="mb-12">
        <h1 className="text-2xl font-normal text-gray-900">
          {id ? 'Editar Responsável' : 'Novo Responsável'}
        </h1>
      </div>

      <div className="max-w-3xl">
        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="space-y-6">
            <div>
              <label htmlFor="nomeCompleto" className="block text-sm text-gray-600 mb-2">
                Nome Completo
              </label>
              <input
                type="text"
                id="nomeCompleto"
                name="nomeCompleto"
                value={formData.nomeCompleto}
                onChange={handleChange}
                required
                className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
              />
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div>
                <label htmlFor="cpf" className="block text-sm text-gray-600 mb-2">
                  CPF
                </label>
                <MaskedInput
                  name="cpf"
                  mask={MASKS.CPF}
                  value={formData.cpf}
                  onChange={handleChange}
                  placeholder="000.000.000-00"
                  className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
                />
              </div>

              <div>
                <label htmlFor="telefone" className="block text-sm text-gray-600 mb-2">
                  Telefone
                </label>
                <MaskedInput
                  name="telefone"
                  mask={MASKS.PHONE}
                  value={formData.telefone}
                  onChange={handleChange}
                  placeholder="(00) 00000-0000"
                  className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div>
                <label htmlFor="email" className="block text-sm text-gray-600 mb-2">
                  E-mail
                </label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
                />
              </div>

              <div>
                <label htmlFor="parentesco" className="block text-sm text-gray-600 mb-2">
                  Parentesco
                </label>
                <select
                  id="parentesco"
                  name="parentesco"
                  value={formData.parentesco}
                  onChange={handleChange}
                  className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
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

            <div>
              <label htmlFor="cep" className="block text-sm text-gray-600 mb-2">
                CEP
              </label>
              <MaskedInput
                name="cep"
                mask={MASKS.CEP}
                value={formData.cep}
                onChange={handleChange}
                placeholder="00000-000"
                className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
              />
            </div>

            <div>
              <label htmlFor="endereco" className="block text-sm text-gray-600 mb-2">
                Endereço
              </label>
              <input
                type="text"
                id="endereco"
                name="endereco"
                value={formData.endereco}
                onChange={handleChange}
                placeholder="Rua, número, complemento, bairro, cidade - UF"
                className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
              />
            </div>
          </div>

          <div className="flex justify-end gap-4 pt-6">
            {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
            <button
              type="button"
              onClick={() => navigate('/responsaveis')}
              className="px-6 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 text-sm bg-gray-900 text-white hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
}
