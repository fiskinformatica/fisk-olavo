import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { collection, getDocs, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Aluno, Responsavel, TipoDespesa } from '../types';
import { useAuth } from '../contexts/AuthContext';

export function DespesaForm() {
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const [loading, setLoading] = useState(false);
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const [alunoSelecionado, setAlunoSelecionado] = useState<Aluno | null>(null);

  const [formData, setFormData] = useState({
    alunoId: '',
    responsavelId: '',
    tipo: '' as TipoDespesa | '',
    valor: '',
    dataVencimento: new Date().toISOString().split('T')[0],
    referencia: '',
    anoLetivo: '2027',
    observacoes: '',
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const alunosSnap = await getDocs(collection(db, 'alunos'));
      const alunosData = alunosSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        dataNascimento: doc.data().dataNascimento?.toDate() || new Date(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as Aluno[];
      setAlunos(alunosData);

      const respSnap = await getDocs(collection(db, 'responsaveis'));
      const respData = respSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as Responsavel[];
      setResponsaveis(respData);
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
    }
  };

  const handleAlunoChange = (alunoId: string) => {
    const aluno = alunos.find(a => a.id === alunoId);
    setAlunoSelecionado(aluno || null);
    
    setFormData({
      ...formData,
      alunoId,
      responsavelId: aluno?.responsavelId || '',
      anoLetivo: aluno?.anoLetivo || '2027',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.tipo) {
      alert('Selecione o tipo de despesa');
      return;
    }

    const valor = parseFloat(formData.valor);
    if (isNaN(valor) || valor <= 0) {
      alert('Valor inválido');
      return;
    }

    setLoading(true);

    try {
      await addDoc(collection(db, 'despesas'), {
        responsavelId: formData.responsavelId,
        alunoId: formData.alunoId,
        tipo: formData.tipo,
        valor,
        dataVencimento: Timestamp.fromDate(new Date(formData.dataVencimento)),
        referencia: formData.referencia,
        anoLetivo: formData.anoLetivo,
        status: 'pendente',
        observacoes: formData.observacoes,
        criadoEm: Timestamp.now(),
        atualizadoEm: Timestamp.now(),
        criadoPor: usuario!.uid,
      });

      alert('Despesa cadastrada com sucesso!');
      navigate('/financeiro/despesas');
    } catch (error) {
      console.error('Erro ao cadastrar despesa:', error);
      alert('Erro ao cadastrar despesa');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <Layout>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Nova Despesa</h1>
        <p className="text-gray-600 mt-2">Lançar cobrança manual no sistema</p>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label htmlFor="alunoId" className="block text-sm font-medium text-gray-700">
                Aluno *
              </label>
              <select
                id="alunoId"
                name="alunoId"
                value={formData.alunoId}
                onChange={(e) => handleAlunoChange(e.target.value)}
                required
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-fisk-500 focus:border-fisk-500"
              >
                <option value="">Selecione um aluno...</option>
                {alunos.map((aluno) => (
                  <option key={aluno.id} value={aluno.id}>
                    {aluno.nomeCompleto} - {aluno.turma}
                  </option>
                ))}
              </select>
            </div>

            {alunoSelecionado && (
              <div className="md:col-span-2 bg-fisk-50 border border-fisk-200 rounded-lg p-4">
                <p className="text-sm font-medium text-fisk-900">Responsável Vinculado</p>
                <p className="text-sm text-fisk-700 mt-1">
                  {responsaveis.find(r => r.id === alunoSelecionado.responsavelId)?.nomeCompleto || 'N/A'}
                </p>
              </div>
            )}

            <div>
              <label htmlFor="tipo" className="block text-sm font-medium text-gray-700">
                Tipo de Despesa *
              </label>
              <select
                id="tipo"
                name="tipo"
                value={formData.tipo}
                onChange={handleChange}
                required
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-fisk-500 focus:border-fisk-500"
              >
                <option value="">Selecione...</option>
                <option value="adesao">Adesão</option>
                <option value="mensalidade">Mensalidade</option>
                <option value="outra">Outra</option>
              </select>
            </div>

            <div>
              <label htmlFor="valor" className="block text-sm font-medium text-gray-700">
                Valor (R$) *
              </label>
              <input
                type="number"
                id="valor"
                name="valor"
                value={formData.valor}
                onChange={handleChange}
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-fisk-500 focus:border-fisk-500"
              />
            </div>

            <div>
              <label htmlFor="dataVencimento" className="block text-sm font-medium text-gray-700">
                Data de Vencimento *
              </label>
              <input
                type="date"
                id="dataVencimento"
                name="dataVencimento"
                value={formData.dataVencimento}
                onChange={handleChange}
                required
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-fisk-500 focus:border-fisk-500"
              />
            </div>

            <div>
              <label htmlFor="referencia" className="block text-sm font-medium text-gray-700">
                Referência *
              </label>
              <input
                type="text"
                id="referencia"
                name="referencia"
                value={formData.referencia}
                onChange={handleChange}
                required
                placeholder="Ex: 2027-02 ou ADESAO-2027"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-fisk-500 focus:border-fisk-500"
              />
              <p className="mt-1 text-sm text-gray-500">
                Use o formato: YYYY-MM para mensalidades ou um identificador único
              </p>
            </div>

            <div>
              <label htmlFor="anoLetivo" className="block text-sm font-medium text-gray-700">
                Ano Letivo *
              </label>
              <input
                type="text"
                id="anoLetivo"
                name="anoLetivo"
                value={formData.anoLetivo}
                onChange={handleChange}
                required
                placeholder="2027"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-fisk-500 focus:border-fisk-500"
              />
            </div>

            <div className="md:col-span-2">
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
          </div>

          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <p className="text-sm font-medium text-yellow-900">Atenção</p>
            <p className="text-sm text-yellow-700 mt-1">
              Este formulário é para lançamento manual de despesas. Para gerar as despesas padrão (adesão + mensalidades), 
              use a opção "Gerar Despesas" disponível na página de detalhes do aluno.
            </p>
          </div>

          <div className="flex justify-end space-x-4">
            <button
              type="button"
              onClick={() => navigate('/financeiro/despesas')}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-fisk-600 text-white rounded-md hover:bg-fisk-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Salvando...' : 'Cadastrar Despesa'}
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
}
