import { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { collection, addDoc, doc, getDoc, updateDoc, getDocs, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Aluno, Responsavel } from '../types';
import TurmaSelector from '../components/TurmaSelector';
import { MaskedInput, MASKS } from '../components/MaskedInput';
import { formatCPF, unformatCPF } from '../utils/formatters';

export function AlunoForm() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const [formData, setFormData] = useState<Omit<Aluno, 'id' | 'criadoEm' | 'atualizadoEm'>>({
    nomeCompleto: '',
    cpf: '',
    email: '',
    dataNascimento: new Date(),
    turma: '',
    anoLetivo: new Date().getFullYear().toString(),
    status: 'ativo',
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
          email: data.email,
          dataNascimento: data.dataNascimento?.toDate() || new Date(),
          turma: data.turma || data.turmaSerie || '',
          anoLetivo: data.anoLetivo,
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
        nomeCompleto: formData.nomeCompleto,
        cpf: unformatCPF(formData.cpf),
        email: formData.email,
        dataNascimento: Timestamp.fromDate(new Date(formData.dataNascimento)),
        turma: formData.turma,
        anoLetivo: formData.anoLetivo,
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
      [name]: name === 'dataNascimento' ? new Date(value) : value,
    });
  };

  return (
    <Layout>
      <div className="mb-12">
        <h1 className="text-2xl font-normal text-gray-900">
          {id ? 'Editar Aluno' : 'Novo Aluno'}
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
                  required
                />
              </div>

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
                  required
                  className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div>
                <label htmlFor="dataNascimento" className="block text-sm text-gray-600 mb-2">
                  Data de Nascimento
                </label>
                <input
                  type="date"
                  id="dataNascimento"
                  name="dataNascimento"
                  value={formData.dataNascimento instanceof Date ? formData.dataNascimento.toISOString().split('T')[0] : ''}
                  onChange={handleChange}
                  required
                  className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
                />
              </div>

              <div>
                <label htmlFor="turma" className="block text-sm text-gray-600 mb-2">
                  Turma
                </label>
                <TurmaSelector
                  value={formData.turma}
                  onChange={(turma) => setFormData({ ...formData, turma })}
                  required
                  className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div>
                <label htmlFor="anoLetivo" className="block text-sm text-gray-600 mb-2">
                  Ano Letivo
                </label>
                <input
                  type="text"
                  id="anoLetivo"
                  name="anoLetivo"
                  value={formData.anoLetivo}
                  onChange={handleChange}
                  required
                  placeholder="2024"
                  className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
                />
              </div>

              <div>
                <label htmlFor="status" className="block text-sm text-gray-600 mb-2">
                  Status
                </label>
                <select
                  id="status"
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                  required
                  className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
                >
                  <option value="ativo">Ativo</option>
                  <option value="inativo">Inativo</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="responsavelId" className="block text-sm text-gray-600 mb-2">
                Responsável
              </label>
              <select
                id="responsavelId"
                name="responsavelId"
                value={formData.responsavelId}
                onChange={handleChange}
                required
                className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
              >
                <option value="">Selecione um responsável...</option>
                {responsaveis.map((resp) => (
                  <option key={resp.id} value={resp.id}>
                    {resp.nomeCompleto} - {resp.cpf}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-4 pt-6">
            <button
              type="button"
              onClick={() => navigate('/alunos')}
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
