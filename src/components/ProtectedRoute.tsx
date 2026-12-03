import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export function ProtectedRoute({ children, requireAdmin = false }: ProtectedRouteProps) {
  const { user, usuario, loading } = useAuth();

  if (!user || !usuario) {
    return loading ? null : <Navigate to="/login" replace />;
  }

  if (!usuario.ativo) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-lg text-red-600">Usuário inativo. Entre em contato com o administrador.</div>
      </div>
    );
  }

  if (requireAdmin && usuario.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
