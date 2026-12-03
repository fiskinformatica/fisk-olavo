import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { loginComUsername } from '../services/usuariosService';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import logo from '../assets/logo-fisk.svg';

export function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [waitingAuth, setWaitingAuth] = useState(false);
  const navigate = useNavigate();
  const { usuario, loading: authLoading } = useAuth();

  // Redireciona quando o usuário estiver completamente carregado
  useEffect(() => {
    if (waitingAuth && !authLoading && usuario) {
      navigate('/', { replace: true });
    }
  }, [waitingAuth, authLoading, usuario, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Previne múltiplos cliques
    if (loading) return;
    
    setError('');
    setLoading(true);

    try {
      const resultado = await loginComUsername(username, password);
      
      if (resultado.sucesso) {
        // Marca que estamos aguardando a autenticação sincronizar
        setWaitingAuth(true);
        // O useEffect cuidará da navegação quando usuario estiver pronto
      } else {
        setError(resultado.mensagem || 'Erro ao fazer login');
        setLoading(false);
      }
    } catch (err: any) {
      console.error('Erro ao fazer login:', err);
      setError('Erro ao fazer login. Tente novamente');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#fbfbfb]">
      <div className="w-full max-w-md px-6 relative z-10">
        {/* Logo */}
        <div className="flex justify-center mb-8">
          <img 
            src={logo}
            alt="FISK Olavo Costa" 
            className="h-20"
          />
        </div>

        {/* Login Card */}
        <div className="rounded-2xl border border-stone-200/80 bg-white p-8 shadow-[0_1px_2px_rgba(28,25,23,0.03)]">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Bem-vindo</h1>
            <p className="text-sm text-neutral-600 mt-1">Sistema de Gestão do Programa Bilíngue</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="username"
              type="text"
              label="Usuário ou e-mail"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoComplete="username"
              placeholder="Digite seu usuário ou e-mail"
            />

            <Input
              id="password"
              type="password"
              label="Senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              placeholder="Digite sua senha"
            />

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full"
              size="lg"
            >
              {loading ? 'Entrando...' : 'Entrar'}
            </Button>
          </form>
        </div>
        
        <p className="text-center text-sm text-neutral-500 mt-6">
          © {new Date().getFullYear()} FISK | Olavo Costa
        </p>
      </div>
    </div>
  );
}
