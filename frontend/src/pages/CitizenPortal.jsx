import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard, PlusCircle, ListChecks, Users, Bell, Sparkles, Mic, MapPin,
  CheckCircle2, AlertTriangle, Upload, ShieldAlert, X, ImageOff
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { AppShell } from '../components/Layout';
import { DemoBadge, SeverityBadge, StatusBadge } from '../components/Badges';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';
import { ComplaintMap } from '../components/ComplaintMap';

const CATEGORIES = [
  'Road damage and potholes',
  'Water supply and leakage',
  'Electricity and streetlights',
  'Garbage and sanitation',
  'Drainage and sewage',
  'Public infrastructure',
  'Street safety',
  'Other civic issues',
];

const SAMPLE_INPUTS = [
  { label: 'Tamil Drainage', title: 'சாக்கடை நீர் தேக்கம்', text: 'எங்க தெருவில் சாக்கடை நீர் தேங்கி இருக்கு.', lat: 13.0843, lng: 80.2682, ctx: 'urban_street' },
  { label: 'Critical Flood + Wire', title: 'Flooded street near electric pole', text: 'Flooded street with suspected electrical leakage near school transformer pole.', lat: 13.0865, lng: 80.2742, ctx: 'school_zone' },
  { label: 'Hindi Road Pothole', title: 'मुख्य सड़क पर गड्ढा', text: 'मुख्य सड़क पर गहरा गड्ढा है जिससे दुर्घटना हो सकती है।', lat: 13.0831, lng: 80.2710, ctx: 'major_junction' },
];

export default function CitizenPortal() {
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState('dashboard');
  const [complaints, setComplaints] = useState([]);
  const [myComplaints, setMyComplaints] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [selected, setSelected] = useState(null);
  const [communityPanel, setCommunityPanel] = useState(null);

  // Submission state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [lat, setLat] = useState(13.0843);
  const [lng, setLng] = useState(80.2682);
  const [locationCtx, setLocationCtx] = useState('urban_street');
  const [inputMode, setInputMode] = useState('text');
  const [voiceActive, setVoiceActive] = useState(false);
  const [photos, setPhotos] = useState([]); // [{ file, previewUrl }]
  const [aiResult, setAiResult] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Verification / dispute state
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeFile, setDisputeFile] = useState(null);
  const [communityVoteMsg, setCommunityVoteMsg] = useState('');

  const loadData = async () => {
    try {
      const [allRes, mineRes, ntfRes] = await Promise.all([
        api.listComplaints(),
        api.listComplaints({ mine_only: true }),
        api.getNotifications(),
      ]);
      setComplaints(allRes.complaints || []);
      setMyComplaints(mineRes.complaints || []);
      setNotifications(ntfRes.notifications || []);
      if (!selected && (mineRes.complaints?.[0] || allRes.complaints?.[0])) {
        const first = mineRes.complaints?.[0] || allRes.complaints?.[0];
        inspectComplaint(first.id);
      }
    } catch (e) {
      setFeedbackMsg(e.message);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const inspectComplaint = async (id) => {
    try {
      const detail = await api.getComplaint(id);
      setSelected(detail);
      const cp = await api.getCommunityPanel(id);
      setCommunityPanel(cp);
    } catch (e) {
      setFeedbackMsg(e.message);
    }
  };

  const handleFilesSelected = (e) => {
    const files = Array.from(e.target.files || []);
    const next = files.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setPhotos((prev) => [...prev, ...next]);
    e.target.value = '';
  };

  const removePhoto = (idx) => {
    setPhotos((prev) => {
      const copy = [...prev];
      URL.revokeObjectURL(copy[idx].previewUrl);
      copy.splice(idx, 1);
      return copy;
    });
  };

  const handleAnalyze = async () => {
    if (!description.trim()) {
      setFeedbackMsg('Please enter a complaint description first.');
      return;
    }
    setAnalyzing(true);
    setFeedbackMsg('');
    try {
      const res = await api.analyzeComplaint({
        description,
        lat: Number(lat),
        lng: Number(lng),
        location_context: locationCtx,
        has_photo: photos.length > 0,
        has_video: inputMode === 'video',
      });
      setAiResult(res);
    } catch (e) {
      setFeedbackMsg(e.message);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedbackMsg('');
    try {
      const uploadedUrls = [];
      for (const p of photos) {
        const up = await api.uploadPhoto(p.file, {
          evidence_role: 'before',
          evidence_lat: lat,
          evidence_lng: lng,
        });
        uploadedUrls.push(up.file_url);
      }

      const res = await api.createComplaint({
        title: title.trim() || undefined,
        description,
        category: category || undefined,
        lat: Number(lat),
        lng: Number(lng),
        location_context: locationCtx,
        preferred_language: ['en', 'ta', 'hi'].includes(i18n.language) ? i18n.language : 'en',
        input_mode: inputMode,
        before_image_urls: uploadedUrls,
        before_image_url: uploadedUrls[0] || null,
      });

      setFeedbackMsg(
        `Complaint ${res.complaint.id} submitted! Master Ticket: ${res.complaint.master_ticket_id}${
          res.complaint.merged_into_existing ? ' (Linked to nearby Master Ticket)' : ''
        }`
      );
      setTitle('');
      setDescription('');
      setCategory('');
      setPhotos([]);
      setAiResult(null);
      await loadData();
      await inspectComplaint(res.complaint.id);
      setTab('my');
    } catch (err) {
      setFeedbackMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVoiceSimulate = () => {
    setVoiceActive(true);
    setInputMode('voice_simulated');
    setTimeout(() => {
      setDescription('Deep pothole near main road bus stop making two-wheeler riding unsafe.');
      setVoiceActive(false);
    }, 700);
  };

  const handleDetectGPS = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLat(Number(pos.coords.latitude.toFixed(4)));
          setLng(Number(pos.coords.longitude.toFixed(4)));
        },
        () => {
          setLat(13.0843);
          setLng(80.2682);
        }
      );
    }
  };

  const handleConfirmFixed = async (cid) => {
    try {
      await api.verifyComplaint(cid, 'Citizen confirmed problem is fixed on site.');
      setFeedbackMsg(`Complaint ${cid} verified resolved.`);
      await loadData();
      await inspectComplaint(cid);
    } catch (e) {
      setFeedbackMsg(e.message);
    }
  };

  const handleDispute = async (cid) => {
    if (!disputeReason.trim()) return;
    try {
      let disputeUrl = null;
      if (disputeFile) {
        const up = await api.uploadPhoto(disputeFile, { evidence_role: 'dispute', evidence_lat: lat, evidence_lng: lng });
        disputeUrl = up.file_url;
      }
      await api.disputeComplaint(cid, disputeReason, disputeUrl);
      setDisputeReason('');
      setDisputeFile(null);
      setFeedbackMsg(`Complaint ${cid} disputed, reopened & escalated to Senior Officer.`);
      await loadData();
      await inspectComplaint(cid);
    } catch (e) {
      setFeedbackMsg(e.message);
    }
  };

  const handleCommunityVote = async (cid, vote) => {
    try {
      const res = await api.submitCommunityVote({
        complaint_id: cid,
        vote,
        lat: Number(lat),
        lng: Number(lng),
        comment: communityVoteMsg || `Community vote: ${vote}`,
      });
      setCommunityPanel(res);
      setCommunityVoteMsg('');
      setFeedbackMsg(`Community feedback recorded (${res.verification_status}).`);
      await loadData();
    } catch (e) {
      setFeedbackMsg(e.message);
    }
  };

  const stats = {
    total: myComplaints.length,
    pending: myComplaints.filter((c) => ['SUBMITTED', 'AI_ANALYSED', 'ASSIGNED', 'IN_PROGRESS'].includes(c.status)).length,
    review: myComplaints.filter((c) => ['EVIDENCE_SUBMITTED', 'MANUAL_REVIEW', 'PENDING_CITIZEN_VERIFICATION'].includes(c.status)).length,
    resolved: myComplaints.filter((c) => c.status === 'CITIZEN_VERIFIED').length,
    disputed: myComplaints.filter((c) => ['DISPUTED', 'ESCALATED', 'REOPENED'].includes(c.status)).length,
  };

  const pendingVerificationList = complaints.filter((c) => c.status === 'PENDING_CITIZEN_VERIFICATION');

  return (
    <AppShell
      title={t('citizen.portalTitle')}
      subtitle={t('citizen.portalSubtitle')}
      activeTab={tab}
      onTabChange={setTab}
      navItems={[
        { id: 'dashboard', label: t('citizen.tabs.dashboard'), icon: LayoutDashboard },
        { id: 'submit', label: t('citizen.tabs.submit'), icon: PlusCircle },
        { id: 'my', label: `${t('citizen.tabs.my')} (${myComplaints.length})`, icon: ListChecks },
        { id: 'community', label: t('citizen.tabs.community'), icon: Users },
        { id: 'notifications', label: `${t('citizen.tabs.notifications')} (${notifications.length})`, icon: Bell },
      ]}
    >
      {feedbackMsg && (
        <div className="mb-4 p-3.5 rounded-xl bg-[#10243A] text-[#12B8A6] text-sm font-medium flex items-center justify-between">
          <span>{feedbackMsg}</span>
          <button onClick={() => setFeedbackMsg('')} className="text-xs text-slate-400 hover:text-white">Dismiss</button>
        </div>
      )}

      {/* TAB 1: CITIZEN DASHBOARD */}
      {tab === 'dashboard' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#10243A]">
                {t('citizen.welcome', { name: user?.name || 'Citizen' })}
              </h2>
              <p className="text-xs text-[#6B7785] mt-1">
                {user?.location_text ? `${user.location_text} · ` : ''}{user?.ward || 'Ward 14'}
              </p>
            </div>
            <button
              onClick={() => setTab('submit')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#12B8A6] text-[#0B1728] font-bold text-sm"
            >
              <PlusCircle className="w-4 h-4" /> {t('citizen.tabs.submit')}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              [t('citizen.stats.total'), stats.total, 'text-[#10243A]'],
              [t('citizen.stats.pending'), stats.pending, 'text-blue-600'],
              [t('citizen.stats.underReview'), stats.review, 'text-amber-600'],
              [t('citizen.stats.resolved'), stats.resolved, 'text-emerald-600'],
              [t('citizen.stats.disputed'), stats.disputed, 'text-red-600'],
            ].map(([lbl, val, cls]) => (
              <div key={lbl} className="bg-white rounded-2xl p-4 border border-slate-200">
                <div className="text-xs font-semibold text-[#6B7785]">{lbl}</div>
                <div className={`text-2xl font-extrabold mt-1 ${cls}`}>{val}</div>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm text-[#10243A]">Your Submitted Complaints Map</h3>
                <span className="text-[11px] text-[#6B7785]">{myComplaints.length} live pins</span>
              </div>
              <ComplaintMap
                complaints={myComplaints.length > 0 ? myComplaints : complaints.slice(0, 8)}
                height="280px"
                onSelectComplaint={(c) => {
                  inspectComplaint(c.id);
                  setTab('my');
                }}
              />
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-display font-bold text-sm text-[#10243A]">Recent Activity</h3>
              {myComplaints.length === 0 ? (
                <div className="text-xs text-slate-500 py-8 text-center">
                  No complaints submitted under your account yet. Click <strong>Submit Complaint</strong> to file one.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto">
                  {myComplaints.slice(0, 5).map((c) => (
                    <button
                      key={c.id}
                      onClick={() => { inspectComplaint(c.id); setTab('my'); }}
                      className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-[#12B8A6] transition"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#12B8A6]">{c.id}</span>
                        <StatusBadge status={c.status} />
                      </div>
                      <div className="text-sm font-semibold text-[#182536] mt-1">{c.title}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SUBMIT COMPLAINT */}
      {tab === 'submit' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form onSubmit={handleSubmit} className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-bold text-lg text-[#10243A]">{t('citizen.form.title')}</h2>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_INPUTS.map((sp) => (
                  <button
                    key={sp.label}
                    type="button"
                    onClick={() => {
                      setTitle(sp.title);
                      setDescription(sp.text);
                      setLat(sp.lat);
                      setLng(sp.lng);
                      setLocationCtx(sp.ctx);
                    }}
                    className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-[#12B8A6]/15 text-[11px] font-semibold text-slate-700"
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('citizen.form.complaintTitle')}</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Optional short summary"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('citizen.form.category')}</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  <option value="">{t('citizen.form.autoDetect')}</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{t(`categories.${cat}`)}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('citizen.form.description')}</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the civic issue in English, Tamil, or Hindi..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#12B8A6]"
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('citizen.form.lat')}</label>
                <input type="number" step="0.0001" value={lat} onChange={(e) => setLat(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('citizen.form.lng')}</label>
                <input type="number" step="0.0001" value={lng} onChange={(e) => setLng(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('citizen.form.context')}</label>
                <select value={locationCtx} onChange={(e) => setLocationCtx(e.target.value)} className="w-full px-3 py-2 rounded-lg border text-sm">
                  <option value="urban_street">Urban Street</option>
                  <option value="school_zone">School Zone</option>
                  <option value="hospital_zone">Hospital Zone</option>
                  <option value="major_junction">Major Junction</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-[#6B7785]">{t('citizen.form.mapHint')}</div>
              <ComplaintMap
                height="160px"
                center={[lat, lng]}
                zoom={15}
                pickedLocation={[lat, lng]}
                onPickLocation={(newLat, newLng) => { setLat(newLat); setLng(newLng); }}
              />
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleVoiceSimulate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800"
              >
                <Mic className="w-3.5 h-3.5 text-[#12B8A6]" />
                {voiceActive ? 'Listening (Simulated)...' : t('citizen.form.voiceDemo')}
              </button>
              <button
                type="button"
                onClick={handleDetectGPS}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800"
              >
                <MapPin className="w-3.5 h-3.5 text-blue-600" /> {t('citizen.form.detectGps')}
              </button>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#12B8A6]" />
                {t('citizen.form.uploadPhotos')}
                <input type="file" accept="image/*" multiple className="hidden" onChange={handleFilesSelected} />
              </label>
            </div>

            {/* Exact Uploaded Photo Preview (NO auto-attached fake photos!) */}
            {photos.length > 0 ? (
              <div className="flex flex-wrap gap-3">
                {photos.map((p, idx) => (
                  <div key={idx} className="relative w-24 h-20 rounded-lg overflow-hidden border border-slate-300">
                    <img src={p.previewUrl} alt={p.file.name} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      aria-label="Remove photo"
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <ImageOff className="w-3.5 h-3.5" /> {t('citizen.form.noPhoto')} (optional)
              </div>
            )}

            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={analyzing}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#10243A] text-[#12B8A6] font-semibold text-sm hover:bg-[#17263B]"
              >
                <Sparkles className="w-4 h-4" />
                {analyzing ? '...' : t('citizen.form.runAi')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#12B8A6] text-[#0B1728] font-bold text-sm hover:bg-[#36CFC9]"
              >
                {submitting ? '...' : t('citizen.form.submitBtn')}
              </button>
            </div>
          </form>

          {/* AI Analysis Panel */}
          <div className="lg:col-span-5 bg-[#0B1728] text-white rounded-2xl p-6 border border-[#243752] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#12B8A6]">AI Complaint Intelligence</h3>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[#10243A] text-slate-300">scikit-learn + 2dsphere</span>
            </div>

            {!aiResult ? (
              <div className="text-xs text-slate-300 leading-relaxed py-8 text-center border border-dashed border-[#243752] rounded-xl px-4">
                Run AI Analysis to inspect language detection, predicted department, severity vs confidence, keywords, and nearby duplicate clusters.
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-[#10243A] p-3 rounded-xl">
                    <div className="text-slate-400">Language</div>
                    <div className="font-bold text-sm mt-0.5">{aiResult.analysis.language}</div>
                  </div>
                  <div className="bg-[#10243A] p-3 rounded-xl">
                    <div className="text-slate-400">Category</div>
                    <div className="font-bold text-xs mt-1">{aiResult.analysis.category}</div>
                  </div>
                  <div className="bg-[#10243A] p-3 rounded-xl">
                    <div className="text-slate-400">Department</div>
                    <div className="font-bold text-sm text-[#12B8A6] mt-0.5">{aiResult.analysis.department}</div>
                  </div>
                  <div className="bg-[#10243A] p-3 rounded-xl">
                    <div className="text-slate-400">Risk · Severity</div>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="font-extrabold text-base">{aiResult.analysis.risk_score}</span>
                      <SeverityBadge severity={aiResult.analysis.severity} />
                    </div>
                  </div>
                </div>

                <div className="bg-[#10243A] p-3 rounded-xl space-y-1">
                  <div className="font-semibold text-white">Keywords: {(aiResult.analysis.keywords || []).join(', ')}</div>
                  <div className="text-slate-300">{aiResult.analysis.risk_explanation}</div>
                  <div className="text-[#12B8A6] pt-1">{aiResult.analysis.confidence_vs_severity_note}</div>
                </div>

                {aiResult.analysis.human_review_recommended && (
                  <div className="bg-red-950/60 border border-red-400/50 p-3 rounded-xl flex items-start gap-2 text-red-100">
                    <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <div>{aiResult.analysis.safety_disclaimer}</div>
                  </div>
                )}

                <div className="bg-[#10243A] p-3 rounded-xl">
                  <div className="font-semibold text-white mb-1">
                    Duplicate Check ({aiResult.duplicates.match_count} matches within {aiResult.duplicates.radius_meters}m)
                  </div>
                  {aiResult.duplicates.matches.length === 0 ? (
                    <div className="text-slate-400">No active duplicates found — a new Master Ticket will be created.</div>
                  ) : (
                    <div className="space-y-1.5">
                      {aiResult.duplicates.matches.slice(0, 3).map((m) => (
                        <div key={m.complaint_id} className="bg-[#0B1728] p-2 rounded-lg text-[11px]">
                          <span className="font-bold text-[#12B8A6]">{m.complaint_id}</span> · {m.distance_meters}m · Sim {Math.round(m.text_similarity * 100)}%
                          <div className="text-slate-400 truncate">{m.description}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: MY COMPLAINTS + VERIFY OR DISPUTE */}
      {tab === 'my' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-[#10243A]">{t('citizen.tabs.my')}</h2>
              <DemoBadge label="LIVE + DEMO VERIFY" />
            </div>
            <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
              {[...myComplaints, ...pendingVerificationList.filter((p) => !myComplaints.some((m) => m.id === p.id))].map((c) => (
                <button
                  key={c.id}
                  onClick={() => inspectComplaint(c.id)}
                  className={`w-full text-left p-4 rounded-xl border transition ${
                    selected?.complaint?.id === c.id ? 'bg-white border-[#12B8A6] shadow-sm' : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-500">{c.id} · {c.master_ticket_id}</span>
                    <div className="flex items-center gap-1.5">
                      {c.is_demo && <DemoBadge />}
                      <SeverityBadge severity={c.severity} />
                    </div>
                  </div>
                  <div className="font-semibold text-sm text-[#182536] mt-1">{c.title}</div>
                  <div className="mt-2 flex items-center justify-between">
                    <StatusBadge status={c.status} />
                    <span className="text-[11px] text-slate-500">{c.language}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            {!selected ? (
              <div className="text-sm text-slate-500 py-12 text-center">Select a complaint to inspect evidence and timeline.</div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#12B8A6]">{selected.complaint.id} · Master {selected.complaint.master_ticket_id}</span>
                      {selected.complaint.is_demo && <DemoBadge />}
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#10243A] mt-0.5">{selected.complaint.title}</h3>
                    <p className="text-sm text-slate-600 mt-1">{selected.complaint.description}</p>
                    <div className="text-xs text-slate-500 mt-1">
                      Submitted by: <strong>{selected.complaint.citizen_name}</strong> · Category: {selected.complaint.category}
                    </div>
                  </div>
                  <StatusBadge status={selected.complaint.status} />
                </div>

                <BeforeAfterSlider
                  beforeUrl={selected.complaint.before_image_url}
                  afterUrl={selected.complaint.after_image_url}
                  diffUrl={selected.complaint.cv_audit?.diff_image_url}
                />

                {selected.complaint.status === 'PENDING_CITIZEN_VERIFICATION' && (
                  <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 space-y-3">
                    <div className="font-bold text-sm text-teal-900">{t('citizen.verify.prompt')}</div>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        onClick={() => handleConfirmFixed(selected.complaint.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#12B8A6] text-[#0B1728] font-bold text-xs"
                      >
                        <CheckCircle2 className="w-4 h-4" /> {t('citizen.verify.confirmFixed')}
                      </button>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <input
                        value={disputeReason}
                        onChange={(e) => setDisputeReason(e.target.value)}
                        placeholder={t('citizen.verify.explainPlaceholder')}
                        className="flex-1 px-3 py-2 rounded-lg border border-red-200 text-xs bg-white"
                      />
                      <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        {disputeFile ? disputeFile.name : 'Photo'}
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => setDisputeFile(e.target.files?.[0] || null)} />
                      </label>
                      <button
                        onClick={() => handleDispute(selected.complaint.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white font-semibold text-xs"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" /> {t('citizen.verify.reportNotFixed')}
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Complaint Activity Timeline</h4>
                  <div className="space-y-2 max-h-44 overflow-y-auto">
                    {(selected.complaint.timeline || []).map((tItem, idx) => (
                      <div key={idx} className="text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <span className="font-bold text-[#10243A]">{tItem.action}</span> · <span className="text-slate-500">{tItem.actor}</span>
                        <div className="text-slate-600 mt-0.5">{tItem.note}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: COMMUNITY MICRO-VERIFICATION */}
      {tab === 'community' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-base text-[#10243A]">Nearby Repairs Needing Community Feedback</h2>
                <DemoBadge />
              </div>
              <ComplaintMap
                complaints={complaints.slice(0, 12)}
                height="260px"
                onSelectComplaint={(c) => inspectComplaint(c.id)}
              />
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {complaints.filter((c) => c.after_image_url).slice(0, 6).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => inspectComplaint(c.id)}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-[#12B8A6] flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#10243A]">{c.id} · {c.title}</div>
                      <div className="text-[11px] text-slate-500">{c.ward} · {c.department}</div>
                    </div>
                    <StatusBadge status={c.status} />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#0B1728] text-white rounded-2xl p-6 border border-[#243752] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#12B8A6]">Community Verification Panel</h3>
              <span className="text-xs text-slate-400">{selected?.complaint?.id || 'CS-1002'}</span>
            </div>

            {communityPanel && (
              <>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="bg-[#10243A] p-3 rounded-xl">
                    <div className="text-[11px] text-slate-400">Eligible Citizens</div>
                    <div className="text-xl font-bold">{communityPanel.eligible_participants}</div>
                  </div>
                  <div className="bg-[#10243A] p-3 rounded-xl">
                    <div className="text-[11px] text-slate-400">Responses</div>
                    <div className="text-xl font-bold text-[#12B8A6]">{communityPanel.total_responses}</div>
                  </div>
                  <div className="bg-[#10243A] p-3 rounded-xl">
                    <div className="text-[11px] text-slate-400">Status</div>
                    <div className="text-xs font-bold text-amber-300 mt-1">{communityPanel.verification_status}</div>
                  </div>
                  <div className="bg-[#10243A] p-3 rounded-xl">
                    <div className="text-[11px] text-slate-400">Fixed</div>
                    <div className="text-xl font-bold text-emerald-400">{communityPanel.fixed_confirmations}</div>
                  </div>
                  <div className="bg-[#10243A] p-3 rounded-xl">
                    <div className="text-[11px] text-slate-400">Not Fixed</div>
                    <div className="text-xl font-bold text-red-400">{communityPanel.not_fixed_responses}</div>
                  </div>
                  <div className="bg-[#10243A] p-3 rounded-xl">
                    <div className="text-[11px] text-slate-400">Conflicts</div>
                    <div className="text-sm font-bold text-amber-300 mt-1">
                      {communityPanel.conflicting_feedback ? 'Detected' : 'None'}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <input
                    value={communityVoteMsg}
                    onChange={(e) => setCommunityVoteMsg(e.target.value)}
                    placeholder="Add independent observation (anonymized)..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#10243A] border border-[#2A4263] text-xs text-white"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => handleCommunityVote(communityPanel.complaint_id, 'FIXED')}
                      className="py-2.5 rounded-xl bg-[#12B8A6] text-[#0B1728] font-bold text-xs"
                    >
                      {t('citizen.verify.confirmFixed')}
                    </button>
                    <button
                      onClick={() => handleCommunityVote(communityPanel.complaint_id, 'NOT_FIXED')}
                      className="py-2.5 rounded-xl bg-red-600 text-white font-bold text-xs"
                    >
                      {t('citizen.verify.reportNotFixed')}
                    </button>
                    <button
                      onClick={() => handleCommunityVote(communityPanel.complaint_id, 'CANNOT_VERIFY')}
                      className="py-2.5 rounded-xl bg-[#17263B] border border-[#2A4263] text-slate-200 font-semibold text-xs"
                    >
                      {t('citizen.verify.cannotVerify')}
                    </button>
                  </div>
                </div>
                <div className="text-[11px] text-slate-400 leading-relaxed">
                  Privacy &amp; Anti-Abuse: Citizen identities are masked; duplicate votes are blocked; majority voting never auto-closes disputed repairs.
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: NOTIFICATIONS */}
      {tab === 'notifications' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 max-w-3xl">
          <h2 className="font-display font-bold text-lg text-[#10243A]">{t('citizen.tabs.notifications')}</h2>
          {notifications.length === 0 ? (
            <div className="text-sm text-slate-500">No notifications yet.</div>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="p-4 rounded-xl bg-[#F5F8FA] border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#12B8A6]">{n.complaint_id}</div>
                  <div className="text-sm font-medium text-[#182536] mt-0.5">{n.message}</div>
                </div>
                <button
                  onClick={() => {
                    inspectComplaint(n.complaint_id);
                    setTab('my');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#10243A] text-white text-xs font-semibold shrink-0"
                >
                  Open
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </AppShell>
  );
}
