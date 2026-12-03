import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { listarUsuarios, atualizarUsuario } from '../services/usuariosService';
import { Usuario } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { ModalConfirmacao } from '../components/ModalConfirmacao';

export function UsuariosList() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [situacao, setSituacao] = useState('ativo');
  const [selecionado, setSelecionado] = useState<Usuario | null>(null);
  const [processando, setProcessando] = useState(false);
  const [exclusao, setExclusao] = useState<Usuario | null>(null);
  const { isAdmin, usuario: usuarioLogado } = useAuth();
  const toast = useToast();

  useEffect(() => {
    if (!isAdmin) return;
    loadUsuarios();
  }, [isAdmin]);

  const loadUsuarios = async () => {
    try {
      const data = await listarUsuarios();
      setUsuarios(data);
    } catch (error) {
      console.error('Erro ao carregar usuários:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleAtivo = async (uid: string, ativoAtual: boolean) => {
    if (uid === usuarioLogado?.uid) {
      toast.error('Você não pode desativar seu próprio usuário');
      return;
    }

    try {
      setProcessando(true);
      const resultado = await atualizarUsuario(uid, { ativo: !ativoAtual });
      
      if (resultado.sucesso) {
        await loadUsuarios();
        toast.success(resultado.mensagem);
      } else {
        toast.error(resultado.mensagem);
      }
    } catch (error) {
      console.error('Erro ao atualizar usuário:', error);
      toast.error('Erro ao atualizar usuário');
    } finally {
      setProcessando(false);
      setSelecionado(null);
    }
  };

  const filteredUsuarios = usuarios.filter(u => (situacao === 'todos' || u.ativo === (situacao === 'ativo')) && (
    u?.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u?.nome?.toLowerCase().includes(searchTerm.toLowerCase())
  ));

  if (!isAdmin) {
    return (
      <Layout>
        <div className="text-center py-12">
          <div className="text-lg text-red-600">Acesso negado. Apenas administradores podem acessar esta página.</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="mb-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Usuários do Sistema</h1>
            <p className="text-sm text-stone-500 mt-1">Gerenciar contas de acesso</p>
          </div>
          <Link
            to="/usuarios/novo"
            className="inline-flex min-h-10 items-center rounded-xl bg-fisk-600 px-4 py-2 text-sm font-medium text-white hover:bg-fisk-700"
          >
            Novo Usuário
          </Link>
        </div>
      </div>

      <div className="rounded-2xl border border-stone-200/80 bg-white mb-4 p-4">
        <label className="mb-3 flex flex-wrap items-center gap-3 text-sm font-medium text-neutral-700">Situação <select value={situacao} onChange={e => setSituacao(e.target.value)}><option value="ativo">Ativos</option><option value="inativo">Inativos</option><option value="todos">Todos</option></select></label>
        <input
          type="text"
          placeholder="Buscar por usuário ou nome..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
        {loading ? (
          <div className="p-8 text-center">
            <div className="text-lg text-gray-600">Carregando...</div>
          </div>
        ) : filteredUsuarios.length === 0 ? (
          <div className="p-8 text-center">
            <div className="text-lg text-gray-600">
              {searchTerm ? 'Nenhum usuário encontrado' : 'Nenhum usuário cadastrado'}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-stone-100">
              <thead className="bg-stone-50/70">
                <tr>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Usuário
                  </th>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Nome
                  </th>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Perfil
                  </th>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Criado em
                  </th>
                  <th className="px-5 py-3 text-right text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-stone-100">
                {filteredUsuarios.map((usuario) => (
                  <tr key={usuario.uid} className="hover:bg-stone-50/70">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-sm font-medium text-stone-900">{usuario.username}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-sm text-stone-500">{usuario.nome}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        usuario.role === 'admin' 
                          ? 'bg-purple-100 text-purple-800' 
                          : 'bg-blue-100 text-blue-800'
                      }`}>
                        {usuario.role === 'admin' ? 'Administrador' : 'Funcionário'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        usuario.ativo 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {usuario.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-sm text-stone-500">
                        {usuario.criadoEm.toLocaleDateString('pt-BR')}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-right text-sm font-medium">
                      <Link
                        to={`/usuarios/${usuario.uid}/editar`}
                        className="text-fisk-600 hover:text-fisk-900 mr-4 transition-colors"
                      >
                        Editar
                      </Link>
                      {usuario.uid !== usuarioLogado?.uid && usuario.role !== 'admin' && (
                        <button
                          onClick={() => setSelecionado(usuario)}
                          className={`transition-colors ${
                            usuario.ativo 
                              ? 'text-red-600 hover:text-red-900' 
                              : 'text-green-600 hover:text-green-900'
                          }`}
                        >
                          {usuario.ativo ? 'Desativar' : 'Ativar'}
                        </button>
                      )}
                      {usuario.uid !== usuarioLogado?.uid && <button type="button" onClick={() => setExclusao(usuario)} className="ml-4 text-red-700 hover:underline">Excluir permanentemente</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ModalConfirmacao isOpen={!!selecionado} onClose={() => setSelecionado(null)} onConfirm={() => selecionado && void handleToggleAtivo(selecionado.uid, selecionado.ativo)} titulo={selecionado?.ativo ? 'Inativar acesso' : 'Reativar acesso'} mensagem={`${selecionado?.ativo ? 'Inativar' : 'Reativar'} o acesso de ${selecionado?.nome || ''}? O histórico será preservado.`} loading={processando} />
      <ModalConfirmacao isOpen={!!exclusao} onClose={() => setExclusao(null)} onConfirm={() => setExclusao(null)} titulo="Exclusão permanente de acesso" mensagem={exclusao?.role === 'admin' ? 'A exclusão de administradores exige procedimento privilegiado e não está disponível nesta versão. O próprio acesso e o último administrador ativo devem ser preservados.' : `A exclusão de ${exclusao?.nome || ''} (UID: ${exclusao?.uid || ''}) precisa ser executada em ambiente seguro, usando o procedimento no README. A conta será removida do Authentication e do Firestore; o histórico financeiro será preservado.`} tipo="warning" textoBotaoConfirmar="Entendi" textoBotaoCancelar="Fechar" />

      <div className="mt-6 bg-fisk-50 border border-fisk-200 rounded-lg p-4">
        <h3 className="text-sm font-medium text-fisk-900 mb-2">Importante sobre senhas</h3>
        <p className="text-sm text-fisk-700">
          Para redefinir a senha de um usuário, você deve usar o Console do Firebase Authentication:
        </p>
        <ol className="text-sm text-fisk-700 list-decimal list-inside mt-2 space-y-1">
          <li>Acesse o Console do Firebase</li>
          <li>Vá em Authentication &gt; Users</li>
          <li>Localize o usuário pelo email sintético (username@sistema-fisk-olavo.internal)</li>
          <li>Clique nos três pontos e selecione "Reset password"</li>
        </ol>
      </div>
    </Layout>
  );
}
