import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { criarUsuario, atualizarUsuario, verificarUsernameExiste } from '../services/usuariosService';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

export function UsuarioForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    nome: '',
    senha: '',
    confirmarSenha: '',
    role: 'funcionario' as 'admin' | 'funcionario',
  });

  useEffect(() => {
    if (!isAdmin) {
      navigate('/');
      return;
    }
    
    if (id) {
      loadUsuario();
    }
  }, [id, isAdmin]);

  const loadUsuario = async () => {
    try {
      const docRef = doc(db, 'usuarios', id!);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        const data = docSnap.data();
        setFormData({
          username: data.username,
          nome: data.nome,
          senha: '',
          confirmarSenha: '',
          role: data.role,
        });
      }
    } catch (error) {
      console.error('Erro ao carregar usuário:', error);
      toast.error('Erro ao carregar usuário');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validações
    if (!id && formData.senha !== formData.confirmarSenha) {
      toast.error('As senhas não coincidem');
      return;
    }
    
    if (!id && formData.senha.length < 6) {
      toast.error('A senha deve ter pelo menos 6 caracteres');
      return;
    }

    setLoading(true);

    try {
      if (id) {
        // Atualizar usuário existente
        const resultado = await atualizarUsuario(id, {
          nome: formData.nome,
          role: formData.role,
        });

        if (resultado.sucesso) {
          toast.success(resultado.mensagem);
          navigate('/usuarios');
        } else {
          toast.error(resultado.mensagem);
        }
      } else {
        // Criar novo usuário
        const resultado = await criarUsuario(
          formData.username,
          formData.nome,
          formData.senha,
          formData.role
        );

        if (resultado.sucesso) {
          toast.success(resultado.mensagem);
          navigate('/usuarios');
        } else {
          toast.error(resultado.mensagem);
        }
      }
    } catch (error) {
      console.error('Erro ao salvar usuário:', error);
      toast.error('Erro ao salvar usuário');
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

  const handleUsernameBlur = async () => {
    if (!id && formData.username) {
      const existe = await verificarUsernameExiste(formData.username);
      if (existe) {
        toast.warning('Este username já está em uso. Por favor, escolha outro.');
      }
    }
  };

  if (!isAdmin) {
    return (
      <Layout>
        <div className="text-center py-12">
          <div className="text-lg text-red-600">Acesso negado.</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="mb-12">
        <h1 className="text-2xl font-normal text-gray-900">
          {id ? 'Editar Usuário' : 'Novo Usuário'}
        </h1>
      </div>

      <div className="max-w-3xl">
        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-6">
              <div>
                <label htmlFor="username" className="block text-sm text-gray-600 mb-2">
                  Usuário
                </label>
                <input
                  type="text"
                  id="username"
                  name="username"
                  value={formData.username}
                  onChange={handleChange}
                  onBlur={handleUsernameBlur}
                  disabled={!!id}
                  required
                  pattern="[a-z0-9_]+"
                  title="Apenas letras minúsculas, números e underscore"
                  placeholder="Ex: funcionario01"
                  className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 disabled:opacity-50 transition-colors"
                />
                <p className="mt-1 text-xs text-gray-400">
                  {id ? 'O username não pode ser alterado' : 'Apenas letras minúsculas, números e underscore'}
                </p>
              </div>

              <div>
                <label htmlFor="nome" className="block text-sm text-gray-600 mb-2">
                  Nome Completo
                </label>
                <input
                  type="text"
                  id="nome"
                  name="nome"
                  value={formData.nome}
                  onChange={handleChange}
                  required
                  className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
                />
              </div>
            </div>

            {!id && (
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label htmlFor="senha" className="block text-sm text-gray-600 mb-2">
                    Senha
                  </label>
                  <input
                    type="password"
                    id="senha"
                    name="senha"
                    value={formData.senha}
                    onChange={handleChange}
                    required
                    minLength={6}
                    className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
                  />
                  <p className="mt-1 text-xs text-gray-400">Mínimo de 6 caracteres</p>
                </div>

                <div>
                  <label htmlFor="confirmarSenha" className="block text-sm text-gray-600 mb-2">
                    Confirmar Senha
                  </label>
                  <input
                    type="password"
                    id="confirmarSenha"
                    name="confirmarSenha"
                    value={formData.confirmarSenha}
                    onChange={handleChange}
                    required
                    minLength={6}
                    className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="role" className="block text-sm text-gray-600 mb-2">
                Perfil
              </label>
              <select
                id="role"
                name="role"
                value={formData.role}
                onChange={handleChange}
                required
                className="block w-full px-0 py-2 border-0 border-b border-gray-200 focus:border-gray-900 focus:ring-0 transition-colors"
              >
                <option value="funcionario">Funcionário</option>
                <option value="admin">Administrador</option>
              </select>
              <p className="mt-1 text-xs text-gray-400">
                {formData.role === 'admin' 
                  ? 'Acesso total ao sistema' 
                  : 'Acesso limitado'}
              </p>
            </div>
          </div>

          {id && (
            <div className="border-l-2 border-gray-200 pl-4 py-2">
              <p className="text-sm text-gray-600">Redefinição de Senha</p>
              <p className="text-xs text-gray-400 mt-1">
                Para alterar a senha, acesse o Console do Firebase Authentication: <span className="font-mono">{formData.username}@sistema-fisk-olavo.internal</span>
              </p>
            </div>
          )}

          <div className="flex justify-end gap-4 pt-6">
            <button
              type="button"
              onClick={() => navigate('/usuarios')}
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

      {!id && (
        <div className="max-w-3xl mt-12 border-l-2 border-gray-200 pl-4 py-2">
          <p className="text-sm text-gray-600 mb-2">Informações Importantes</p>
          <ul className="text-xs text-gray-400 space-y-1">
            <li>• O username não poderá ser alterado depois de criado</li>
            <li>• Será criado um email sintético interno</li>
            <li>• O usuário fará login apenas com username e senha</li>
            <li>• Senhas devem ter no mínimo 6 caracteres</li>
          </ul>
        </div>
      )}
    </Layout>
  );
}
