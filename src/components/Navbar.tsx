import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, ChevronLeft, ChevronRight, CircleDollarSign, LayoutDashboard, LogOut, Settings, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import logo from '../assets/logo-fisk.svg';

export function Navbar() {
  const { usuario, signOut, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [recolhida, setRecolhida] = useState(false);
  const links = [
    { label: 'Visão geral', path: '/', icon: LayoutDashboard, active: pathname === '/' },
    { label: 'Mensalidades', path: '/financeiro/despesas', icon: CircleDollarSign, active: pathname.startsWith('/financeiro') },
    { label: 'Responsáveis', path: '/responsaveis', icon: Users, active: pathname.startsWith('/responsaveis') },
    { label: 'Alunos', path: '/alunos', icon: BookOpen, active: pathname.startsWith('/alunos') },
    ...(isAdmin ? [{ label: 'Usuários', path: '/usuarios', icon: Settings, active: pathname.startsWith('/usuarios') }] : []),
  ];
  return (
    <aside className={`bg-white border-r border-stone-200/80 flex flex-col shrink-0 min-h-screen ${recolhida ? 'w-16' : 'w-52'}`}>
      <div className="h-[72px] flex items-center justify-between px-3 border-b border-stone-100">
        {!recolhida && <Link to="/" aria-label="Fisk, início"><img src={logo} alt="Fisk Olavo Bilíngue" className="h-8 max-w-28" /></Link>}
        <button type="button" onClick={() => setRecolhida(!recolhida)} className="rounded-xl p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fisk-500/40" aria-label={recolhida ? 'Expandir menu' : 'Recolher menu'}>{recolhida ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}</button>
      </div>
      <nav aria-label="Navegação principal" className="space-y-1 p-2.5">
        {links.map(({ label, path, icon: Icon, active }) => <Link key={path} to={path} title={label} aria-current={active ? 'page' : undefined} className={`flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fisk-500/40 ${active ? 'bg-fisk-50 text-fisk-700 font-semibold' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'}`}><Icon size={18} strokeWidth={1.8} className="shrink-0" />{!recolhida && label}</Link>)}
      </nav>
      <div className="mt-auto p-3 border-t border-stone-100">
        {!recolhida && <p className="truncate px-1 pb-2 text-xs font-medium text-stone-500">{usuario?.nome}</p>}
        <button type="button" onClick={async () => { await signOut(); navigate('/login'); }} title="Sair" className="flex items-center gap-3 rounded-lg p-1 text-sm text-stone-600 hover:text-fisk-700"><LogOut size={18} strokeWidth={1.8} />{!recolhida && 'Sair'}</button>
      </div>
    </aside>
  );
}
