import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ShieldCheck, Building2, UserCheck, Eye, EyeOff } from 'lucide-react';
import { BrandLogo } from '../components/Logo';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { setAppLanguage } from '../i18n';

const DEMO_ACCOUNTS = [
  { role: 'citizen', labelKey: 'roles.citizen', email: 'citizen@civicsense.ai', icon: UserCheck, desc: 'Demo Citizen Account' },
  { role: 'officer', labelKey: 'roles.officer', email: 'officer@civicsense.ai', icon: Building2, desc: 'Demo Officer Account' },
  { role: 'admin', labelKey: 'roles.admin', email: 'admin@civicsense.ai', icon: ShieldCheck, desc: 'Demo Super Admin Account' },
];

export default function AuthPage() {
  const [params] = useSearchParams();
  const { t, i18n } = useTranslation();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(() => {
    const r = params.get('role');
    return DEMO_ACCOUNTS.find((a) => a.role === r)?.email || '';
  });
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState(i18n.language || 'en');
  const [locationText, setLocationText] = useState('');
  const [role, setRole] = useState(params.get('role') || 'citizen');
  const [showPw, setShowPw] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotId, setForgotId] = useState('');
  const [forgotMsg, setForgotMsg] = useState('');
  const [error, setError] = useState('');
  const { login, register, loading } = useAuth();
  const navigate = useNavigate();

  const routeForRole = (r) => (r === 'admin' ? '/admin' : r === 'officer' ? '/officer' : '/citizen');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (mode === 'register' && password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      const u =
        mode === 'login'
          ? await login(email, password)
          : await register({
              name,
              email: email || undefined,
              mobile: mobile || undefined,
              password,
              confirm_password: confirmPassword,
              preferred_language: preferredLanguage,
              location_text: locationText,
              role,
            });
      if (u.preferred_language) {
        setAppLanguage(u.preferred_language);
      }
      navigate(routeForRole(u.role));
    } catch (err) {
      setError(err.message);
    }
  };

  const quickDemoLogin = async (demo) => {
    setError('');
    try {
      const u = await login(demo.email, 'Demo@1234');
      navigate(routeForRole(u.role));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setForgotMsg('');
    try {
      const res = await api.forgotPassword(forgotId);
      setForgotMsg(res.message);
    } catch (err) {
      setForgotMsg(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1728] flex items-center justify-center p-5">
      <div className="w-full max-w-4xl grid md:grid-cols-12 bg-white rounded-2xl overflow-hidden shadow-2xl">
        <div className="md:col-span-5 bg-[#10243A] text-white p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <Link to="/"><BrandLogo size={32} darkText={false} /></Link>
              <LanguageSwitcher dark />
            </div>
            <h2 className="font-display text-lg font-bold mt-6">{t('auth.demoAccess')}</h2>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{t('auth.demoHint')}</p>
            <div className="mt-4 space-y-2.5">
              {DEMO_ACCOUNTS.map((d) => {
                const Icon = d.icon;
                return (
                  <button
                    key={d.role}
                    type="button"
                    onClick={() => quickDemoLogin(d)}
                    className="w-full text-left p-3.5 rounded-xl bg-[#0B1728] border border-[#243752] hover:border-[#12B8A6] transition group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-sm font-bold text-white">
                        <Icon className="w-4 h-4 text-[#12B8A6]" /> {t(d.labelKey)}
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#36CFC9]" />
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">{d.desc} · {d.email}</div>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="text-[11px] text-slate-400 mt-6">
            DEMO password: <code className="text-[#12B8A6]">Demo@1234</code>
          </div>
        </div>

        <div className="md:col-span-7 p-7 sm:p-8">
          <div className="flex gap-2 mb-5 bg-slate-100 p-1 rounded-xl w-fit">
            {['login', 'register'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { setMode(m); setError(''); }}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                  mode === m ? 'bg-white text-[#10243A] shadow-sm' : 'text-slate-500'
                }`}
              >
                {m === 'login' ? t('auth.signIn') : t('auth.register')}
              </button>
            ))}
          </div>

          <h1 className="font-display text-2xl font-bold text-[#10243A]">
            {mode === 'login' ? t('auth.signIn') : t('auth.register')}
          </h1>

          {error && (
            <div className="mt-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t('auth.fullName')}</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#12B8A6]"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{t('auth.email')}</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{t('auth.mobile')}</label>
                    <input
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="9876543210"
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{t('auth.preferredLanguage')}</label>
                    <select
                      value={preferredLanguage}
                      onChange={(e) => setPreferredLanguage(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    >
                      <option value="en">English</option>
                      <option value="ta">தமிழ் (Tamil)</option>
                      <option value="hi">हिन्दी (Hindi)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{t('auth.role')}</label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    >
                      <option value="citizen">Citizen</option>
                      <option value="officer">Municipal Officer</option>
                      <option value="admin">Super Admin</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t('auth.locationOptional')}</label>
                  <input
                    value={locationText}
                    onChange={(e) => setLocationText(e.target.value)}
                    placeholder="e.g., Ward 14, Anna Nagar"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </>
            )}

            {mode === 'login' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('auth.emailOrMobile')}</label>
                <input
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="citizen@civicsense.ai or mobile"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#12B8A6]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('auth.password')}</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label="Toggle password visibility"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('auth.confirmPassword')}</label>
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            )}

            {mode === 'login' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setForgotOpen((o) => !o)}
                  className="text-xs font-semibold text-[#12B8A6] hover:underline"
                >
                  {t('auth.forgotPassword')}
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#12B8A6] hover:bg-[#0ea391] text-[#0B1728] font-bold text-sm transition disabled:opacity-60"
            >
              {loading ? '...' : mode === 'login' ? t('auth.signIn') : t('auth.register')}
            </button>
          </form>

          {forgotOpen && (
            <form onSubmit={handleForgot} className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="text-xs font-bold text-[#10243A]">{t('auth.resetTitle')}</div>
              <div className="flex gap-2">
                <input
                  required
                  value={forgotId}
                  onChange={(e) => setForgotId(e.target.value)}
                  placeholder={t('auth.emailOrMobile')}
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                />
                <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#10243A] text-white text-xs font-semibold">
                  {t('auth.resetSend')}
                </button>
              </div>
              {forgotMsg && <div className="text-[11px] text-teal-700 font-medium">{forgotMsg}</div>}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
