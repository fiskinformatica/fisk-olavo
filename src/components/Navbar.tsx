import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, CircleDollarSign, LayoutDashboard, LogOut, Package, Settings, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import logo from '../assets/logo-fisk.svg';

export function Navbar() {
  const { usuario, signOut, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const links = [
    { label: 'Visão geral', path: '/', icon: LayoutDashboard, active: pathname === '/' },
    { label: 'Mensalidades', path: '/financeiro/mensalidades', icon: CircleDollarSign, active: pathname === '/financeiro/despesas' || (pathname.startsWith('/financeiro') && !pathname.startsWith('/financeiro/materiais') && !pathname.startsWith('/financeiro/relatorio')) },
    { label: 'Relatórios', path: '/financeiro/relatorio', icon: LayoutDashboard, active: pathname === '/financeiro/relatorio' },
    { label: 'Materiais', path: '/financeiro/materiais', icon: Package, active: pathname.startsWith('/financeiro/materiais') },
    { label: 'Responsáveis', path: '/responsaveis', icon: Users, active: pathname.startsWith('/responsaveis') },
    { label: 'Alunos', path: '/alunos', icon: BookOpen, active: pathname.startsWith('/alunos') },
    ...(isAdmin ? [{ label: 'Usuários', path: '/usuarios', icon: Settings, active: pathname.startsWith('/usuarios') }] : []),
  ];
  return (
    <aside className="sticky top-0 flex h-screen max-h-[100dvh] w-[76px] self-start shrink-0 flex-col border-r border-stone-200/80 bg-white sm:w-52">
      <div className="flex h-[76px] shrink-0 items-center justify-center border-b border-stone-100 px-3">
        <Link to="/" aria-label="Fisk, início" className="flex items-center justify-center"><img src={logo} alt="Fisk Olavo Bilíngue" className="h-8 max-w-[52px] sm:h-9 sm:max-w-32" /></Link>
      </div>
      <nav aria-label="Navegação principal" className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain p-2.5">
        {links.map(({ label, path, icon: Icon, active }) => <Link key={path} to={path} title={label} aria-current={active ? 'page' : undefined} className={`flex h-9 items-center justify-center gap-2.5 rounded-lg px-2.5 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fisk-500/40 sm:justify-start ${active ? 'bg-fisk-50 font-semibold text-fisk-700' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'}`}><span className="flex h-5 w-5 shrink-0 items-center justify-center"><Icon size={16} strokeWidth={1.8} /></span><span className="hidden sm:inline">{label}</span></Link>)}
      </nav>
      <div className="shrink-0 border-t border-stone-100 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <p className="hidden truncate px-1 pb-2 text-xs font-medium text-stone-500 sm:block">{usuario?.nome}</p>
        <button type="button" onClick={async () => { await signOut(); navigate('/login'); }} title="Sair" aria-label="Sair" className="flex h-9 w-full items-center justify-center gap-2.5 rounded-lg border border-stone-200 bg-white px-2.5 text-sm font-medium text-stone-600 transition hover:border-fisk-200 hover:bg-fisk-50 hover:text-fisk-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fisk-500/40 sm:justify-start"><span className="flex h-5 w-5 shrink-0 items-center justify-center"><LogOut size={16} strokeWidth={1.8} /></span><span className="hidden sm:inline">Sair</span></button>
      </div>
    </aside>
  );
}
