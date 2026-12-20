import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ClipboardList, Video, Eye, AlertTriangle, ShieldAlert, CheckCircle2, Upload, Repeat, Search
} from 'lucide-react';
import { api } from '../api/client';
import { AppShell } from '../components/Layout';
import { DemoBadge, SeverityBadge, StatusBadge } from '../components/Badges';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';
import { ComplaintMap } from '../components/ComplaintMap';

export default function OfficerPortal() {
  const { t } = useTranslation();
  const [tab, setTab] = useState('queue');
  const [complaints, setComplaints] = useState([]);
  const [selected, setSelected] = useState(null);

  // Filters & search
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [sevFilter, setSevFilter] = useState('All');
  const [wardFilter, setWardFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [msg, setMsg] = useState('');

  // Photo & Video upload states
  const [afterFile, setAfterFile] = useState(null);
  const [videoFile, setVideoFile] = useState(null);
  const [evLat, setEvLat] = useState(13.0830);
  const [evLng, setEvLng] = useState(80.2710);
  const [cvReport, setCvReport] = useState(null);
  const [videoReport, setVideoReport] = useState(null);
  const [reviewReason, setReviewReason] = useState('');
  const [busy, setBusy] = useState(false);

  // Officer AI reclassification state
  const [reclassCat, setReclassCat] = useState('Road damage and potholes');
  const [reclassDept, setReclassDept] = useState('Roads');
  const [reclassSev, setReclassSev] = useState('HIGH');
  const [reclassReason, setReclassReason] = useState('');

  const loadQueue = async () => {
    try {
      const res = await api.listComplaints({
        department: deptFilter,
        severity: sevFilter,
        ward: wardFilter,
      });
      const list = res.complaints || [];
      setComplaints(list);
      if (!selected && list[0]) {
        selectCase(list[0].id);
      }
    } catch (e) {
      setMsg(e.message);
    }
  };

  useEffect(() => {
    loadQueue();
  }, [deptFilter, sevFilter, wardFilter]);

  const selectCase = async (id) => {
    try {
      const detail = await api.getComplaint(id);
      setSelected(detail);
      setEvLat(detail.complaint.lat);
      setEvLng(detail.complaint.lng);
      setReclassCat(detail.complaint.category || 'Road damage and potholes');
      setReclassDept((detail.complaint.department || 'Roads').split(' + ')[0]);
      setReclassSev(detail.complaint.severity || 'HIGH');
      setCvReport(detail.complaint.cv_audit || null);
      const vid = (detail.evidence_records || []).find((e) => e.type === 'video');
      setVideoReport(vid || null);
    } catch (e) {
      setMsg(e.message);
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!selected) return;
    try {
      await api.updateStatus(selected.complaint.id, { status: newStatus, note: `Officer updated to ${newStatus}` });
      setMsg(`Updated ${selected.complaint.id} → ${newStatus}`);
      await loadQueue();
      await selectCase(selected.complaint.id);
    } catch (e) {
      setMsg(e.message);
    }
  };

  const handleReclassify = async (e) => {
    e.preventDefault();
    if (!selected || !reclassReason.trim()) return;
    try {
      await api.reclassifyComplaint(selected.complaint.id, {
        category: reclassCat,
        department: reclassDept,
        severity: reclassSev,
        reason: reclassReason,
      });
      setReclassReason('');
      setMsg(`Reclassified ${selected.complaint.id} & logged to audit trail.`);
      await loadQueue();
      await selectCase(selected.complaint.id);
    } catch (err) {
      setMsg(err.message);
    }
  };

  const handleUploadPhotoAndCV = async () => {
    if (!selected) return;
    setBusy(true);
    setMsg('');
    try {
      let afterPath = selected.complaint.after_image_url;
      if (afterFile) {
        const up = await api.uploadPhoto(afterFile, {
          complaint_id: selected.complaint.id,
          evidence_role: 'after',
          evidence_lat: evLat,
          evidence_lng: evLng,
        });
        afterPath = up.file_url;
      }
      const cv = await api.verifyResolutionCV({
        complaint_id: selected.complaint.id,
        after_image_path: afterPath,
        evidence_lat: Number(evLat),
        evidence_lng: Number(evLng),
      });
      setCvReport(cv.cv_result);
      setMsg(`OpenCV Audit Complete: ${cv.cv_result.verdict} → Status: ${cv.next_status}`);
      await loadQueue();
      await selectCase(selected.complaint.id);
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleUploadVideo = async () => {
    if (!selected || !videoFile) {
      setMsg('Select a short .mp4 / .webm / .mov / .avi repair video first.');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      const res = await api.uploadVideo(videoFile, {
        complaint_id: selected.complaint.id,
        evidence_lat: Number(evLat),
        evidence_lng: Number(evLng),
      });
      setVideoReport(res.evidence);
      setMsg(`Video validated (${res.evidence.gps_status}) · SHA-256 logged · Status: ${res.complaint_status}`);
      await loadQueue();
      await selectCase(selected.complaint.id);
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleManualReview = async (decision) => {
    if (!selected || !reviewReason.trim()) {
      setMsg('Enter a documented reason for the manual review decision.');
      return;
    }
    try {
      await api.manualReviewDecision({
        complaint_id: selected.complaint.id,
        decision,
        reason: reviewReason,
      });
      setReviewReason('');
      setMsg(`Manual review recorded: ${decision}`);
      await loadQueue();
      await selectCase(selected.complaint.id);
    } catch (e) {
      setMsg(e.message);
    }
  };

  const criticalCount = complaints.filter((c) => c.severity === 'CRITICAL').length;
  const reviewCount = complaints.filter((c) => c.status === 'MANUAL_REVIEW').length;
  const disputeCount = complaints.filter((c) => ['DISPUTED', 'ESCALATED', 'REOPENED'].includes(c.status)).length;
  const recurringCount = complaints.filter((c) => (c.recurrence_count || 0) >= 2).length;

  let displayedList =
    tab === 'critical'
      ? complaints.filter((c) => c.severity === 'CRITICAL')
      : tab === 'review'
      ? complaints.filter((c) => c.status === 'MANUAL_REVIEW')
      : tab === 'disputes'
      ? complaints.filter((c) => ['DISPUTED', 'ESCALATED', 'REOPENED'].includes(c.status))
      : tab === 'recurring'
      ? complaints.filter((c) => (c.recurrence_count || 0) >= 2)
      : complaints;

  if (search.trim()) {
    const q = search.toLowerCase();
    displayedList = displayedList.filter(
      (c) => c.id.toLowerCase().includes(q) || (c.title || '').toLowerCase().includes(q) || (c.description || '').toLowerCase().includes(q)
    );
  }
  if (sortBy === 'risk') {
    displayedList = [...displayedList].sort((a, b) => (b.risk_score || 0) - (a.risk_score || 0));
  }

  return (
    <AppShell
      title={t('officer.portalTitle')}
      subtitle={t('officer.portalSubtitle')}
      activeTab={tab}
      onTabChange={setTab}
      navItems={[
        { id: 'queue', label: `${t('officer.tabs.all')} (${complaints.length})`, icon: ClipboardList },
        { id: 'critical', label: `${t('officer.tabs.critical')} (${criticalCount})`, icon: ShieldAlert },
        { id: 'review', label: `${t('officer.tabs.review')} (${reviewCount})`, icon: Eye },
        { id: 'disputes', label: `${t('officer.tabs.disputes')} (${disputeCount})`, icon: AlertTriangle },
        { id: 'recurring', label: `${t('officer.tabs.recurring')} (${recurringCount})`, icon: Repeat },
      ]}
    >
      {msg && (
        <div className="mb-4 p-3.5 rounded-xl bg-[#10243A] text-[#12B8A6] text-sm font-medium flex items-center justify-between">
          <span>{msg}</span>
          <button onClick={() => setMsg('')} className="text-xs text-slate-400 hover:text-white">Dismiss</button>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('officer.searchPlaceholder')}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="px-2.5 py-1.5 rounded-lg border bg-white text-xs font-semibold">
              <option value="All">All Depts</option>
              <option value="Roads">Roads</option>
              <option value="Sanitation">Sanitation</option>
              <option value="Water Supply">Water Supply</option>
              <option value="Electrical">Electrical</option>
            </select>
            <select value={sevFilter} onChange={(e) => setSevFilter(e.target.value)} className="px-2.5 py-1.5 rounded-lg border bg-white text-xs font-semibold">
              <option value="All">All Severity</option>
              <option value="CRITICAL">CRITICAL</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>
            <select value={wardFilter} onChange={(e) => setWardFilter(e.target.value)} className="px-2.5 py-1.5 rounded-lg border bg-white text-xs font-semibold">
              <option value="All">All Wards</option>
              <option value="Ward 10">Ward 10</option>
              <option value="Ward 11">Ward 11</option>
              <option value="Ward 12">Ward 12</option>
              <option value="Ward 13">Ward 13</option>
              <option value="Ward 14">Ward 14</option>
              <option value="Ward 15">Ward 15</option>
            </select>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="px-2.5 py-1.5 rounded-lg border bg-white text-xs font-semibold">
              <option value="newest">Sort: Newest</option>
              <option value="risk">Sort: Highest Risk</option>
            </select>
          </div>

          <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
            {displayedList.map((c) => (
              <button
                key={c.id}
                onClick={() => selectCase(c.id)}
                className={`w-full text-left p-4 rounded-xl border transition ${
                  selected?.complaint?.id === c.id ? 'bg-white border-[#12B8A6] shadow-sm' : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-500">{c.id} · {c.department}</span>
                  <div className="flex items-center gap-1.5">
                    {c.is_demo && <DemoBadge />}
                    <SeverityBadge severity={c.severity} />
                  </div>
                </div>
                <div className="font-semibold text-sm text-[#182536] mt-1">{c.title}</div>
                <div className="mt-2 flex items-center justify-between">
                  <StatusBadge status={c.status} />
                  <span className="text-[11px] text-slate-500">Risk {c.risk_score} · Rec {c.recurrence_count || 0}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          {!selected ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Select a complaint from the queue to inspect or upload evidence.
            </div>
          ) : (
            <>
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#12B8A6]">{selected.complaint.id} · {selected.complaint.ward}</span>
                      {selected.complaint.is_demo && <DemoBadge />}
                    </div>
                    <h2 className="font-display text-xl font-bold text-[#10243A]">{selected.complaint.title}</h2>
                    <p className="text-sm text-slate-600 mt-1">{selected.complaint.description}</p>
                  </div>
                  <button
                    onClick={() => handleStatusChange('IN_PROGRESS')}
                    className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold"
                  >
                    {t('officer.acceptWork')}
                  </button>
                </div>

                <BeforeAfterSlider
                  beforeUrl={selected.complaint.before_image_url}
                  afterUrl={selected.complaint.after_image_url}
                  diffUrl={cvReport?.diff_image_url}
                />

                <div className="grid sm:grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Evidence GPS Latitude</label>
                    <input type="number" step="0.0001" value={evLat} onChange={(e) => setEvLat(e.target.value)} className="w-full px-3 py-2 rounded-lg border text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Evidence GPS Longitude</label>
                    <input type="number" step="0.0001" value={evLng} onChange={(e) => setEvLng(e.target.value)} className="w-full px-3 py-2 rounded-lg border text-xs" />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#12B8A6]" />
                    {afterFile ? afterFile.name : t('officer.uploadAfter')}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => setAfterFile(e.target.files?.[0] || null)} />
                  </label>
                  <button
                    disabled={busy}
                    onClick={handleUploadPhotoAndCV}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10243A] text-[#12B8A6] text-xs font-bold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> {t('officer.runOpenCv')}
                  </button>

                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold cursor-pointer">
                    <Video className="w-3.5 h-3.5 text-blue-600" />
                    {videoFile ? videoFile.name : 'Select Repair Video'}
                    <input type="file" accept="video/*" className="hidden" onChange={(e) => setVideoFile(e.target.files?.[0] || null)} />
                  </label>
                  <button
                    disabled={busy}
                    onClick={handleUploadVideo}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#12B8A6] text-[#0B1728] text-xs font-bold"
                  >
                    {t('officer.uploadVideo')}
                  </button>
                </div>

                {cvReport && (
                  <div className="p-4 rounded-xl bg-[#F5F8FA] border border-slate-200 text-xs space-y-1.5">
                    <div className="font-bold text-[#10243A]">
                      OpenCV Audit Verdict: <span className="text-[#12B8A6]">{cvReport.verdict}</span>
                    </div>
                    <div className="text-slate-600">{cvReport.explanation}</div>
                    <div className="text-slate-500">
                      SSIM (ROI): {cvReport.ssim_roi} · Visual Change Ratio: {cvReport.roi_change_ratio} · GPS Consistent:{' '}
                      {String(cvReport.gps_consistent)} ({cvReport.gps_distance_m ?? 'N/A'}m)
                    </div>
                    <div className="text-[11px] text-amber-700 font-medium">{cvReport.cv_disclaimer}</div>
                  </div>
                )}

                {videoReport && (
                  <div className="p-4 rounded-xl bg-[#0B1728] text-white text-xs space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#12B8A6]">Geo-Fenced Video Proof Record</span>
                      <span className="px-2 py-0.5 rounded bg-[#10243A] text-amber-300 font-semibold">{videoReport.gps_status}</span>
                    </div>
                    <div>SHA-256: <code className="text-[#12B8A6] break-all">{videoReport.sha256}</code></div>
                    <div>Uploaded: {videoReport.server_upload_timestamp} · Distance: {videoReport.gps_distance_m ?? 'N/A'}m (Radius: {videoReport.geofence_radius_m}m)</div>
                    {videoReport.thumbnail_url && (
                      <img src={videoReport.thumbnail_url} alt="Video thumbnail" className="h-28 rounded-lg border border-[#243752]" />
                    )}
                    <div className="text-[11px] text-slate-300">{videoReport.integrity_disclaimer}</div>
                  </div>
                )}

                <ComplaintMap
                  complaints={[selected.complaint]}
                  center={[selected.complaint.lat, selected.complaint.lng]}
                  zoom={16}
                  height="190px"
                  geofenceCenter={[selected.complaint.lat, selected.complaint.lng]}
                  geofenceRadiusM={150}
                />
              </div>

              {/* Officer AI Reclassification + Manual Review */}
              <div className="grid sm:grid-cols-2 gap-4">
                <form onSubmit={handleReclassify} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                  <h3 className="font-display font-bold text-xs uppercase tracking-wider text-[#10243A]">{t('officer.reclassify')}</h3>
                  <input value={reclassCat} onChange={(e) => setReclassCat(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border text-xs" placeholder="Category" />
                  <div className="grid grid-cols-2 gap-2">
                    <input value={reclassDept} onChange={(e) => setReclassDept(e.target.value)} className="px-3 py-1.5 rounded-lg border text-xs" placeholder="Department" />
                    <select value={reclassSev} onChange={(e) => setReclassSev(e.target.value)} className="px-3 py-1.5 rounded-lg border text-xs">
                      <option value="CRITICAL">CRITICAL</option>
                      <option value="HIGH">HIGH</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="LOW">LOW</option>
                    </select>
                  </div>
                  <input required value={reclassReason} onChange={(e) => setReclassReason(e.target.value)} placeholder="Correction reason..." className="w-full px-3 py-1.5 rounded-lg border text-xs" />
                  <button type="submit" className="w-full py-2 rounded-lg bg-[#10243A] text-white text-xs font-bold">
                    Save Classification
                  </button>
                </form>

                <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                  <h3 className="font-display font-bold text-xs uppercase tracking-wider text-[#10243A]">{t('officer.manualReview')}</h3>
                  <input
                    value={reviewReason}
                    onChange={(e) => setReviewReason(e.target.value)}
                    placeholder="Document inspection reason..."
                    className="w-full px-3 py-1.5 rounded-lg border text-xs"
                  />
                  <div className="flex flex-col gap-1.5">
                    <button onClick={() => handleManualReview('APPROVE_TO_CITIZEN')} className="py-1.5 rounded-lg bg-[#12B8A6] text-[#0B1728] text-xs font-bold">
                      Approve → Citizen Verify
                    </button>
                    <button onClick={() => handleManualReview('RETURN_FOR_REWORK')} className="py-1.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold">
                      Return for Rework
                    </button>
                    <button onClick={() => handleManualReview('ESCALATE_TO_SENIOR')} className="py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold">
                      Escalate to Senior Officer
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
