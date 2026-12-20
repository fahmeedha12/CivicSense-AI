import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogOut, ShieldCheck, UserCheck, Building2, Home } from 'lucide-react';
import { BrandLogo } from './Logo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useAuth } from '../context/AuthContext';

export function AppShell({ title, subtitle, navItems, activeTab, onTabChange, children }) {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const roleBadge =
    user?.role === 'admin'
      ? { label: t('roles.admin'), icon: ShieldCheck, cls: 'bg-[#12B8A6]/15 text-[#12B8A6] border-[#12B8A6]/40' }
      : user?.role === 'officer'
      ? { label: t('roles.officer'), icon: Building2, cls: 'bg-blue-500/15 text-blue-300 border-blue-400/40' }
      : { label: t('roles.citizen'), icon: UserCheck, cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40' };

  const RoleIcon = roleBadge.icon;

  return (
    <div className="app-shell min-h-screen flex flex-col lg:flex-row bg-[#F5F8FA]">
      <aside className="app-sidebar w-full lg:w-64 bg-[#10243A] text-white flex flex-col shrink-0 border-b lg:border-b-0 lg:border-r border-[#1E304A]">
        <div className="p-4 flex items-center justify-between border-b border-[#1E304A]">
          <Link to="/">
            <BrandLogo size={32} darkText={false} />
          </Link>
        </div>

        <div className="px-4 py-3 border-b border-[#1E304A]">
          <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${roleBadge.cls}`}>
            <RoleIcon className="w-3.5 h-3.5" />
            {roleBadge.label}
          </div>
          <div className="mt-1.5 text-sm font-semibold text-white truncate">{user?.name}</div>
          <div className="text-[11px] text-slate-400 truncate">{user?.email}</div>
        </div>

        <nav className="p-2.5 flex lg:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition ${
                  active
                    ? 'bg-[#17263B] text-[#12B8A6] border border-[#12B8A6]/40'
                    : 'text-slate-300 hover:bg-[#17263B]/60 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto p-2.5 border-t border-[#1E304A] hidden lg:flex flex-col gap-1">
          <Link
            to="/"
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:bg-[#17263B] hover:text-white transition"
          >
            <Home className="w-3.5 h-3.5" /> {t('nav.publicLanding')}
          </Link>
          <button
            onClick={() => {
              logout();
              navigate('/auth');
            }}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-red-300 hover:bg-red-500/10 transition text-left"
          >
            <LogOut className="w-3.5 h-3.5" /> {t('nav.signOut')}
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="app-topbar sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#10243A]">{title}</h1>
            <p className="text-xs text-[#6B7785] mt-0.5">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2.5">
            <LanguageSwitcher />
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
              {user?.ward || 'Ward 14'}
            </span>
            <button
              onClick={() => {
                logout();
                navigate('/auth');
              }}
              className="lg:hidden px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700"
            >
              {t('nav.signOut')}
            </button>
          </div>
        </header>
        <main className="app-content p-5 sm:p-6 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
