import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight, ShieldAlert, GitMerge, Video, Users, BarChart3, Languages,
  CheckCircle2, Sparkles, MapPin, Building2
} from 'lucide-react';
import { BrandLogo } from '../components/Logo';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';
import { DemoBadge } from '../components/Badges';

const PILLARS = [
  { icon: Languages, title: 'Multilingual Experience', desc: 'Full English, Tamil, and Hindi interface plus multilingual NLP triage.' },
  { icon: ShieldAlert, title: 'AI Public Safety Scoring', desc: 'Explains Critical / High / Medium / Low risk with human review for safety alerts.' },
  { icon: GitMerge, title: 'Spatial Deduplication', desc: 'MongoDB 2dsphere + TF-IDF cosine similarity merge duplicates while keeping every report.' },
  { icon: Video, title: 'Geo-Fenced Video & OpenCV', desc: 'Before/after photo diffing plus hashed, geo-fenced repair video validation & human audit.' },
  { icon: Users, title: 'Community Micro-Verification', desc: 'Original complainant + nearby citizens confirm or dispute repairs with anti-abuse checks.' },
  { icon: BarChart3, title: 'Municipal Intelligence', desc: 'Leaflet GIS ward hotspots, repeat-failure tracking, and fair contractor performance analytics.' },
];

export default function LandingPage() {
  const { t } = useTranslation();

  return (
    <div className="landing-shell min-h-screen bg-[#F5F8FA] text-[#182536]">
      <header className="sticky top-0 z-30 bg-[#0B1728]/95 backdrop-blur border-b border-[#1E304A]">
        <div className="max-w-7xl mx-auto px-5 py-3.5 flex items-center justify-between gap-4">
          <BrandLogo size={36} darkText={false} />
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-300">
            <a href="#pillars" className="hover:text-[#12B8A6] transition">{t('nav.innovations')}</a>
            <a href="#workflow" className="hover:text-[#12B8A6] transition">{t('nav.howItWorks')}</a>
            <a href="#evidence" className="hover:text-[#12B8A6] transition">{t('nav.evidence')}</a>
            <a href="#stakeholders" className="hover:text-[#12B8A6] transition">{t('nav.impact')}</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <LanguageSwitcher dark />
            <Link
              to="/auth?role=officer"
              className="hidden sm:inline-flex px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-[#10243A] border border-[#2A4263] hover:border-[#12B8A6] transition"
            >
              {t('nav.officerLogin')}
            </Link>
            <Link
              to="/auth?role=citizen"
              className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-[#0B1728] bg-[#12B8A6] hover:bg-[#36CFC9] transition"
            >
              {t('nav.reportIssue')}
            </Link>
          </div>
        </div>
      </header>

      <section className="hero-glow bg-[#0B1728] text-white relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-5 py-16 lg:py-22 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#10243A] border border-[#12B8A6]/40 text-[#12B8A6] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              {t('tagline')}
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
              {t('hero.title1')} <span className="text-[#12B8A6]">{t('hero.title2')}</span>
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              {t('hero.subtitle')}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/auth?role=citizen"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold bg-[#12B8A6] text-[#0B1728] hover:bg-[#36CFC9] transition shadow-lg shadow-[#12B8A6]/20"
              >
                {t('hero.ctaReport')} <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/auth?role=admin"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold bg-[#10243A] text-white border border-[#2A4263] hover:border-[#12B8A6] transition"
              >
                {t('hero.ctaExplore')}
              </Link>
              <Link
                to="/auth?role=officer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-semibold bg-transparent text-slate-200 border border-[#2A4263] hover:border-white transition"
              >
                {t('hero.ctaOfficer')}
              </Link>
            </div>
            <div className="pt-2 flex flex-wrap gap-6 text-xs text-slate-400">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-[#12B8A6]" /> {t('roles.citizen')}</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-[#12B8A6]" /> {t('roles.officer')}</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-[#12B8A6]" /> {t('roles.admin')}</span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-[#10243A] border border-[#2A4263] rounded-2xl p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#12B8A6]">Platform Overview</span>
                <DemoBadge />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#0B1728] rounded-xl p-3.5 border border-[#243752]">
                  <div className="text-[11px] text-slate-400">Demo Dataset</div>
                  <div className="text-2xl font-extrabold text-white mt-0.5">32 Cases</div>
                </div>
                <div className="bg-[#0B1728] rounded-xl p-3.5 border border-[#243752]">
                  <div className="text-[11px] text-slate-400">Interface Languages</div>
                  <div className="text-xl font-extrabold text-[#12B8A6] mt-1">EN · தமிழ் · हिं</div>
                </div>
                <div className="bg-[#0B1728] rounded-xl p-3.5 border border-[#243752]">
                  <div className="text-[11px] text-slate-400">Evidence Audit</div>
                  <div className="text-sm font-bold text-white mt-1">OpenCV + Video SHA-256</div>
                </div>
                <div className="bg-[#0B1728] rounded-xl p-3.5 border border-[#243752]">
                  <div className="text-[11px] text-slate-400">Verification Gate</div>
                  <div className="text-sm font-bold text-[#36CFC9] mt-1">Citizen + Community</div>
                </div>
              </div>
              <div className="bg-[#0B1728] rounded-xl p-3.5 border border-[#243752] text-xs text-slate-300 leading-relaxed">
                <span className="font-semibold text-white">Core Principle:</span> A complaint is never considered resolved merely because an officer changes its status to Closed.
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="pillars" className="max-w-7xl mx-auto px-5 py-16">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="text-xs font-bold tracking-widest uppercase text-[#12B8A6]">Core Capabilities</div>
          <h2 className="font-display text-3xl font-bold mt-1 text-[#10243A]">Six Integrated Intelligence Pillars</h2>
          <p className="text-sm text-[#6B7785] mt-2">Every stage enforces accountability — from multimodal citizen intake to verified closure.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {PILLARS.map((p) => {
            const Icon = p.icon;
            return (
              <div key={p.title} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:border-[#12B8A6] transition">
                <div className="w-10 h-10 rounded-xl bg-[#10243A] text-[#12B8A6] flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display font-bold text-base text-[#10243A]">{p.title}</h3>
                <p className="text-sm text-[#6B7785] mt-1.5 leading-relaxed">{p.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section id="workflow" className="bg-white border-y border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-5">
          <h2 className="font-display text-2xl font-bold text-center text-[#10243A] mb-8">How CivicSense AI Prevents False Closures</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              ['1. Multimodal Intake', 'Citizen submits text (EN/TA/HI), photos, GPS, or voice prototype.'],
              ['2. AI Triage & Risk', 'scikit-learn classifies dept & flags safety risks for human review.'],
              ['3. Spatial Merge', '2dsphere + TF-IDF merge duplicates into one Master Ticket.'],
              ['4. Visual + Video Audit', 'Officer uploads photo & geo-fenced video; OpenCV screens change.'],
              ['5. Citizen + Community', 'Original reporter & nearby citizens confirm or escalate disputes.'],
            ].map(([title, desc]) => (
              <div key={title} className="rounded-xl p-4 bg-[#F5F8FA] border border-slate-200">
                <div className="font-bold text-sm text-[#10243A]">{title}</div>
                <div className="text-xs text-[#6B7785] mt-1.5 leading-relaxed">{desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="evidence" className="max-w-7xl mx-auto px-5 py-16 grid lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <BeforeAfterSlider
              beforeUrl="/uploads/demo/road_01.jpg"
              afterUrl="/uploads/demo/after_repaired.jpg"
            />
          </div>
        </div>
        <div className="lg:col-span-6 space-y-4">
          <div className="text-xs font-bold uppercase tracking-widest text-[#12B8A6]">OpenCV + Geo-Fenced Video</div>
          <h2 className="font-display text-3xl font-bold text-[#10243A]">Objective Visual Screening, Backed by Human Oversight</h2>
          <p className="text-sm text-[#6B7785] leading-relaxed">
            CivicSense AI aligns before and after photographs, computes structural similarity (SSIM) and defect-region visual change,
            and validates geo-fenced repair videos with server timestamps and SHA-256 hashes.
          </p>
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
            <strong>Engineering Transparency:</strong> Visual difference does not automatically prove a successful repair, and GPS/timestamps do not prevent all video tampering. Uncertain cases always route to human manual review and citizen confirmation.
          </div>
        </div>
      </section>

      <section id="stakeholders" className="bg-[#10243A] text-white py-14">
        <div className="max-w-7xl mx-auto px-5 grid md:grid-cols-3 gap-6">
          {[
            { icon: MapPin, title: 'For Citizens', desc: 'Multilingual reporting (EN/TA/HI), live Master Ticket tracking, and direct authority to confirm or dispute closures.' },
            { icon: Building2, title: 'For Municipal Officers', desc: 'Deduplicated queues, clear safety priorities, and structured photo/video proof submission.' },
            { icon: BarChart3, title: 'For Administrators', desc: 'Leaflet GIS hotspot maps, escalation timelines, and fair complexity-adjusted contractor analytics.' },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.title} className="bg-[#0B1728] border border-[#243752] rounded-2xl p-6">
                <Icon className="w-6 h-6 text-[#12B8A6] mb-3" />
                <h3 className="font-display font-bold text-lg">{s.title}</h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">{s.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="bg-[#0B1728] text-slate-400 py-8 px-5 border-t border-[#1E304A]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div>
            <span className="font-bold text-white">CIVICSENSE AI</span> · {t('tagline')}
          </div>
          <div>Core Team: M. Fahmeedha · S. Mathan Raj · R. Thanush · V. Sabeetha</div>
        </div>
      </footer>
    </div>
  );
}
