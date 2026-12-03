import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Aluno } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { desativarAluno, reativarAluno } from '../services/crudService';
import { ModalConfirmacao } from '../components/ModalConfirmacao';
import { useToast } from '../contexts/ToastContext';

export function AlunosList() {
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [situacao, setSituacao] = useState('ativo');
  const [selecionado, setSelecionado] = useState<Aluno | null>(null);
  const [processando, setProcessando] = useState(false);
  const toast = useToast();
  const { isAdmin } = useAuth();

  const loadAlunos = async () => {
    try {
      const snapshot = await getDocs(collection(db, 'alunos'));
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        dataNascimento: doc.data().dataNascimento?.toDate() || new Date(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as Aluno[];
      setAlunos(data);
    } catch (error) {
      console.error('Erro ao carregar alunos:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlunos();
  }, []);

  const handleDelete = async (id: string, ativo: boolean) => {
    if (!isAdmin) {
      toast.error('Apenas administradores podem alterar a situação dos alunos.');
      return;
    }
    if (processando) return;
    setProcessando(true);
    try {
      const resultado = await (ativo ? desativarAluno(id) : reativarAluno(id));
      if (!resultado.sucesso) throw new Error(resultado.mensagem);
      toast.success(resultado.mensagem);
      await loadAlunos();
    } catch (error) {
      console.error('Erro ao alterar aluno:', error);
      toast.error('Não foi possível alterar o aluno.');
    } finally { setProcessando(false); setSelecionado(null); }
  };

  const filteredAlunos = alunos.filter(a => (situacao === 'todos' || (situacao === 'arquivado' ? !!a.excluido : !a.excluido && (a.status || 'ativo') === situacao)) && (
    a.nomeCompleto.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (a.cpf || '').includes(searchTerm) ||
    (a.turma || '').toLowerCase().includes(searchTerm.toLowerCase())
  ));

  return (
    <Layout>
      <div className="mb-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Alunos</h1>
            <p className="text-sm text-stone-500 mt-1">Gerenciar alunos cadastrados</p>
          </div>
          <Link
            to="/alunos/novo"
            className="inline-flex min-h-10 items-center rounded-xl bg-fisk-600 px-4 py-2 text-sm font-medium text-white hover:bg-fisk-700"
          >
            Novo Aluno
          </Link>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
        <div className="p-4 border-b border-stone-100">
          <label className="mb-3 flex flex-wrap items-center gap-3 text-sm font-medium text-neutral-700">Situação <select value={situacao} onChange={e => setSituacao(e.target.value)}><option value="ativo">Ativos</option><option value="inativo">Inativos</option><option value="arquivado">Arquivados</option><option value="todos">Todos</option></select></label>
          <input
            type="text"
            placeholder="Buscar por nome, CPF ou turma..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500"
          />
        </div>

        {loading ? (
          <div className="p-8 text-center">
            <div className="text-lg text-gray-600">Carregando...</div>
          </div>
        ) : filteredAlunos.length === 0 ? (
          <div className="p-8 text-center">
            <div className="text-lg text-gray-600">
              {searchTerm ? 'Nenhum aluno encontrado' : 'Nenhum aluno cadastrado'}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-stone-100">
              <thead className="bg-stone-50/70">
                <tr>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Nome
                  </th>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    CPF
                  </th>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Turma
                  </th>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Ano Letivo
                  </th>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-5 py-3 text-right text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-stone-100">
                {filteredAlunos.map((aluno) => (
                  <tr key={aluno.id} className="hover:bg-stone-50/70">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-sm font-medium text-stone-900">{aluno.nomeCompleto}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-sm text-stone-500">{aluno.cpf}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-sm text-stone-500">{aluno.turma}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-sm text-stone-500">{aluno.anoLetivo}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          aluno.status !== 'inativo'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {aluno.excluido || aluno.status === 'inativo' ? 'Inativo' : 'Ativo'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-right text-sm font-medium">
                      <Link
                        to={`/alunos/${aluno.id}`}
                        className="text-fisk-600 hover:text-fisk-900 mr-4"
                      >
                        Ver
                      </Link>
                      <Link
                        to={`/alunos/${aluno.id}/editar`}
                        className="text-green-600 hover:text-green-900 mr-4"
                      >
                        Editar
                      </Link>
                      {isAdmin && !aluno.excluido && (
                        <button
                          onClick={() => setSelecionado(aluno)}
                          className="text-red-600 hover:text-red-900"
                        >
                          {aluno.status === 'inativo' ? 'Reativar' : 'Inativar'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <ModalConfirmacao isOpen={!!selecionado} onClose={() => setSelecionado(null)} onConfirm={() => selecionado?.id && void handleDelete(selecionado.id, selecionado.status !== 'inativo')} titulo={selecionado?.status === 'inativo' ? 'Reativar aluno' : 'Inativar aluno'} mensagem={`${selecionado?.status === 'inativo' ? 'Reativar' : 'Inativar'} ${selecionado?.nomeCompleto || ''}? As cobranças e o histórico serão preservados.`} loading={processando} />
    </Layout>
  );
}
