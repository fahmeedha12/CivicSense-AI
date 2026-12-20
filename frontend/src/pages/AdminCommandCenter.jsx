import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutDashboard, Map, Award, AlertOctagon, FileText } from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  LineChart, Line, PieChart, Pie, Cell, Legend
} from 'recharts';
import { api } from '../api/client';
import { AppShell } from '../components/Layout';
import { DemoBadge, SeverityBadge, StatusBadge } from '../components/Badges';
import { ComplaintMap } from '../components/ComplaintMap';

const PIE_COLORS = ['#EF5350', '#F5A623', '#2563EB', '#12B8A6'];

export default function AdminCommandCenter() {
  const { t } = useTranslation();
  const [tab, setTab] = useState('overview');
  const [analytics, setAnalytics] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [contractors, setContractors] = useState([]);
  const [escalations, setEscalations] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [dept, setDept] = useState('All');
  const [ward, setWard] = useState('All');
  const [severity, setSeverity] = useState('All');

  useEffect(() => {
    Promise.all([
      api.getAdminAnalytics(),
      api.listComplaints(),
      api.getContractorPerformance(),
      api.getEscalations(),
      api.getAuditLogs(),
    ]).then(([an, cmp, con, esc, aud]) => {
      setAnalytics(an);
      setComplaints(cmp.complaints || []);
      setContractors(con.contractors || []);
      setEscalations(esc.escalations || []);
      setAuditLogs(aud.audit_logs || []);
    });
  }, []);

  const filteredMapComplaints = complaints.filter((c) => {
    if (dept !== 'All' && !(c.department || '').includes(dept)) return false;
    if (ward !== 'All' && c.ward !== ward) return false;
    if (severity !== 'All' && c.severity !== severity) return false;
    return true;
  });

  const exportReport = () => {
    const blob = new Blob([JSON.stringify({ analytics, contractors, escalations }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'civicsense_municipal_report.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const k = analytics?.kpis || {};

  return (
    <AppShell
      title={t('admin.portalTitle')}
      subtitle={t('admin.portalSubtitle')}
      activeTab={tab}
      onTabChange={setTab}
      navItems={[
        { id: 'overview', label: t('admin.tabs.overview'), icon: LayoutDashboard },
        { id: 'gis', label: t('admin.tabs.gis'), icon: Map },
        { id: 'contractors', label: t('admin.tabs.contractors'), icon: Award },
        { id: 'escalations', label: `${t('admin.tabs.escalations')} (${escalations.length})`, icon: AlertOctagon },
        { id: 'audit', label: t('admin.tabs.audit'), icon: FileText },
      ]}
    >
      {tab === 'overview' && analytics && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DemoBadge label={t('admin.demoNotice')} />
            <button onClick={exportReport} className="px-4 py-2 rounded-xl bg-[#10243A] text-[#12B8A6] text-xs font-bold">
              Export Municipal Report (JSON)
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ['Total Complaints', k.total_complaints, 'text-[#10243A]'],
              ['Critical Safety Alerts', k.critical_complaints, 'text-red-600'],
              ['Citizen-Verified', `${k.citizen_verified_resolutions} (${k.verified_resolution_pct}%)`, 'text-emerald-600'],
              ['Disputed / Escalated', `${k.disputed_closures} (${k.citizen_dispute_pct}%)`, 'text-amber-600'],
            ].map(([label, val, cls]) => (
              <div key={label} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <div className="text-xs font-semibold text-[#6B7785]">{label}</div>
                <div className={`text-2xl font-extrabold mt-1 ${cls}`}>{val}</div>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-slate-200">
              <h3 className="font-display font-bold text-sm text-[#10243A] mb-4">Pending Verification &amp; Resolution Trends (DEMO DATA)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.monthly_trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="submitted" stroke="#1D4ED8" strokeWidth={2.5} name="Submitted" />
                    <Line type="monotone" dataKey="verified" stroke="#12B8A6" strokeWidth={2.5} name="Citizen Verified" />
                    <Line type="monotone" dataKey="disputed" stroke="#EF5350" strokeWidth={2.5} name="Disputed" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-slate-200">
              <h3 className="font-display font-bold text-sm text-[#10243A] mb-4">Severity Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={analytics.severity_distribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                      {analytics.severity_distribution.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200">
            <h3 className="font-display font-bold text-sm text-[#10243A] mb-4">Department-Wise Workload, Verified &amp; Disputed</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.department_performance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="department" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="total" fill="#10243A" name="Total" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="verified" fill="#12B8A6" name="Verified" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="disputed" fill="#EF5350" name="Disputed" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'gis' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2.5">
              <select value={dept} onChange={(e) => setDept(e.target.value)} className="px-3 py-2 rounded-lg border text-xs font-semibold">
                <option value="All">All Departments</option>
                <option value="Roads">Roads</option>
                <option value="Sanitation">Sanitation</option>
                <option value="Water Supply">Water Supply</option>
                <option value="Electrical">Electrical</option>
              </select>
              <select value={ward} onChange={(e) => setWard(e.target.value)} className="px-3 py-2 rounded-lg border text-xs font-semibold">
                <option value="All">All Wards</option>
                <option value="Ward 10">Ward 10</option>
                <option value="Ward 11">Ward 11</option>
                <option value="Ward 12">Ward 12</option>
                <option value="Ward 13">Ward 13</option>
                <option value="Ward 14">Ward 14</option>
                <option value="Ward 15">Ward 15</option>
              </select>
              <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="px-3 py-2 rounded-lg border text-xs font-semibold">
                <option value="All">All Severities</option>
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>
            </div>
            <span className="text-xs font-semibold text-slate-500">Showing {filteredMapComplaints.length} demo/live markers · Dashed rings = Hotspots</span>
          </div>
          <ComplaintMap complaints={filteredMapComplaints} height="500px" />
        </div>
      )}

      {tab === 'contractors' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-lg text-[#10243A]">Fair Contractor Performance Analytics</h2>
              <p className="text-xs text-[#6B7785]">Accounts for workload, severity mix, and case complexity — never ranked by raw counts alone.</p>
            </div>
            <DemoBadge />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#10243A] text-white">
                <tr>
                  <th className="p-3 rounded-tl-lg">Contractor</th>
                  <th className="p-3">Dept</th>
                  <th className="p-3">Assigned</th>
                  <th className="p-3">Crit/High</th>
                  <th className="p-3">Complexity</th>
                  <th className="p-3">Verified</th>
                  <th className="p-3">Disputed</th>
                  <th className="p-3">Avg Hrs</th>
                  <th className="p-3 rounded-tr-lg">Fair Index</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {contractors.map((c) => (
                  <tr key={c.contractor_id} className="hover:bg-slate-50">
                    <td className="p-3 font-bold text-[#10243A]">{c.name}</td>
                    <td className="p-3">{c.department}</td>
                    <td className="p-3">{c.assigned_complaints}</td>
                    <td className="p-3">{c.critical_high_cases}</td>
                    <td className="p-3">{c.complexity_index}x</td>
                    <td className="p-3 text-emerald-700 font-semibold">{c.citizen_verified_repairs}</td>
                    <td className="p-3 text-red-600 font-semibold">{c.disputed_repairs}</td>
                    <td className="p-3">{c.avg_resolution_hours}h</td>
                    <td className="p-3 font-extrabold text-[#12B8A6]">{c.fair_performance_index}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'escalations' && (
        <div className="space-y-4">
          {escalations.map((e) => (
            <div key={e.id} className="bg-white rounded-2xl border border-red-200 p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-red-700">{e.id} · {e.complaint_id}</span>
                  <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 text-[10px] font-bold">{e.level}</span>
                </div>
                <div className="font-bold text-sm text-[#10243A]">{e.complaint?.title || 'Escalated Civic Case'}</div>
                <div className="text-xs text-slate-600">Reason: {e.reason}</div>
              </div>
              {e.complaint && (
                <div className="flex items-center gap-2">
                  <SeverityBadge severity={e.complaint.severity} />
                  <StatusBadge status={e.complaint.status} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="font-display font-bold text-lg text-[#10243A]">Immutable Platform Audit Logs</h2>
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {auditLogs.map((lg) => (
              <div key={lg.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-bold text-[#10243A]">{lg.action}</span> · Target: <span className="text-[#12B8A6] font-semibold">{lg.target_id}</span>
                  <div className="text-slate-600 mt-0.5">{lg.details}</div>
                </div>
                <div className="text-[11px] text-slate-400">{lg.timestamp}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}
