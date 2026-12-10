import { RelatorioFinanceiro } from './pages/RelatorioFinanceiro';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { ResponsavelDetail } from './pages/ResponsavelDetail';
import { ResponsavelEdit } from './pages/ResponsavelEdit';
import { AlunoDetail } from './pages/AlunoDetail';
import { AlunosList } from './pages/AlunosList';
import { ResponsaveisList } from './pages/ResponsaveisList';
import { AlunoForm } from './pages/AlunoForm';
import { ResponsavelForm } from './pages/ResponsavelForm';
import { DespesasList } from './pages/DespesasList';
import { MateriaisList } from './pages/MateriaisList';
import { DashboardFinanceiro } from './pages/DashboardFinanceiro';
import { DespesaDetail } from './pages/DespesaDetail';
import { DespesaEdit } from './pages/DespesaEdit';
import { PagamentoDespesa } from './pages/PagamentoDespesa';
import { UsuariosList } from './pages/UsuariosList';
import { UsuarioForm } from './pages/UsuarioForm';
import { GestaoIntegrada } from './pages/GestaoIntegrada';
import LancamentoMensalidades from './pages/LancamentoMensalidades';
import { PesquisaFinanceira } from './pages/PesquisaFinanceira';
import { GerenciarDespesasAluno } from './pages/GerenciarDespesasAluno';
import { GerenciarDespesasResponsavel } from './pages/GerenciarDespesasResponsavel';
function AlunoDetalhesRedirect({ editar = false }: { editar?: boolean }) {
  const { id } = useParams();
  const { state } = useLocation();
  return <Navigate to={`/alunos/${id}${editar ? '?editar=1' : ''}`} state={state} replace />;
}

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter basename={document.documentElement.dataset.routerBase || '/'}>
        <Routes>
          <Route path="/login" element={<Login />} />
          
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/visualizacao"
            element={
              <ProtectedRoute>
                <Navigate to="/responsaveis" replace />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/responsaveis"
            element={
              <ProtectedRoute>
                <ResponsaveisList />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/alunos"
            element={
              <ProtectedRoute>
                <AlunosList />
              </ProtectedRoute>
            }
          />
          <Route path="/alunos/novo" element={<ProtectedRoute><AlunoForm /></ProtectedRoute>} />
          <Route path="/responsaveis/novo" element={<ProtectedRoute><ResponsavelForm /></ProtectedRoute>} />
          
          <Route
            path="/responsaveis/:id"
            element={
              <ProtectedRoute>
                <ResponsavelDetail />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/responsaveis/:id/editar"
            element={
              <ProtectedRoute>
                <ResponsavelEdit />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/alunos/:id"
            element={
              <ProtectedRoute>
                <AlunoDetail />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/alunos/:id/editar"
            element={
              <ProtectedRoute>
                <AlunoDetalhesRedirect editar />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/alunos/:id/financeiro"
            element={
              <ProtectedRoute>
                <AlunoDetalhesRedirect />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/financeiro"
            element={
              <ProtectedRoute>
                <DashboardFinanceiro />
              </ProtectedRoute>
            }
          />
          
          <Route path="/financeiro/relatorio" element={<ProtectedRoute><RelatorioFinanceiro /></ProtectedRoute>} />
          <Route path="/financeiro/mensalidades" element={<ProtectedRoute><DespesasList /></ProtectedRoute>} />

          <Route
            path="/financeiro/despesas"
            element={
              <ProtectedRoute>
                <DespesasList />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/financeiro/materiais"
            element={
              <ProtectedRoute>
                <MateriaisList />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/financeiro/despesas/:id"
            element={
              <ProtectedRoute>
                <DespesaDetail />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/financeiro/despesas/:id/editar"
            element={
              <ProtectedRoute>
                <DespesaEdit />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/financeiro/despesas/:id/pagar"
            element={
              <ProtectedRoute>
                <PagamentoDespesa />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/financeiro/lancamento-mensalidades"
            element={
              <ProtectedRoute>
                <LancamentoMensalidades />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/financeiro/pesquisa"
            element={
              <ProtectedRoute>
                <PesquisaFinanceira />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/financeiro/aluno/:id"
            element={
              <ProtectedRoute>
                <GerenciarDespesasAluno />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/financeiro/responsavel/:id"
            element={
              <ProtectedRoute>
                <GerenciarDespesasResponsavel />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/usuarios"
            element={
              <ProtectedRoute requireAdmin>
                <UsuariosList />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/usuarios/novo"
            element={
              <ProtectedRoute requireAdmin>
                <UsuarioForm />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/usuarios/:id/editar"
            element={
              <ProtectedRoute requireAdmin>
                <UsuarioForm />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/cadastro-completo"
            element={
              <ProtectedRoute>
                <GestaoIntegrada />
              </ProtectedRoute>
            }
          />
          
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
