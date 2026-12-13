import { useCallback, useEffect, useState } from 'react';
import { qualityInspectionService } from '../services/qualityInspectionService';
import { Card } from './Card';
import { Button } from './Button';
import { InputField } from './InputField';

function statusPillClass(status) {
  switch (status) {
    case 'passed':
    case 'certified':
    case 'closed':
    case 'verified':
    case 'active':
      return 'pill-green';
    case 'scheduled':
    case 'in_progress':
    case 'open':
    case 'submitted':
      return 'pill-blue';
    case 'pending_result':
    case 'rectification_required':
    case 'reinspection_required':
    case 'rectification_submitted':
      return 'pill-amber';
    case 'failed':
    case 'cancelled':
    case 'invalidated':
      return 'pill-red';
    default:
      return 'pill-slate';
  }
}

export function CustomerQualityWorkspace({ project }) {
  const [inspections, setInspections] = useState([]);
  const [defects, setDefects] = useState([]);
  const [rectifications, setRectifications] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [issueForm, setIssueForm] = useState({
    title: '',
    description: '',
    affectedLocation: '',
    severity: 'medium',
  });

  const refreshQuality = useCallback(async () => {
    if (!project?._id) return;
    setErrorMsg('');
    try {
      const [inspRes, defRes, recRes, certRes] = await Promise.all([
        qualityInspectionService.listInspections(project._id),
        qualityInspectionService.listDefects(project._id),
        qualityInspectionService.listRectifications(project._id),
        qualityInspectionService.listCertificates(project._id),
      ]);
      setInspections(inspRes.data || []);
      setDefects(defRes.data || []);
      setRectifications(recRes.data || []);
      setCertificates(certRes.data || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load quality inspection workspace.');
    } finally {
      setLoading(false);
    }
  }, [project?._id]);

  useEffect(() => {
    refreshQuality();
  }, [refreshQuality]);

  const handleReportIssue = async (e) => {
    e.preventDefault();
    if (!issueForm.title || !issueForm.description) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await qualityInspectionService.reportDefect(project._id, {
        title: issueForm.title,
        description: issueForm.description,
        affectedLocation: issueForm.affectedLocation,
        severity: issueForm.severity,
      });
      setFeedback('Quality issue reported and dispatched to assigned Quality Inspector.');
      setIssueForm({ title: '', description: '', affectedLocation: '', severity: 'medium' });
      await refreshQuality();
    } catch (err) {
      setErrorMsg(err.message || 'Could not report site issue.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-slate-500 text-sm">Loading quality inspection workspace...</div>;
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div role="alert" className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-lg font-medium">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg font-medium">
          {errorMsg}
        </div>
      )}

      {/* 12.1 Inspection Categories */}
      <Card title="Checkpoint 12.1 | Quality Inspection Categories Master">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {[
            ['Foundation inspection', 'Verify foundation requirements & soil bearing'],
            ['Structural inspection', 'Verify RCC structural framing & steel ties'],
            ['Material inspection', 'Verify batch quality & material specs'],
            ['Electrical inspection', 'Verify electrical conduit & wiring safety'],
            ['Plumbing inspection', 'Verify pressure testing & drainage slopes'],
            ['Waterproofing inspection', 'Verify membrane & terrace protection'],
            ['Finishing inspection', 'Verify wall plaster, tiles & paint quality'],
            ['Final inspection', 'Verify complete site handover readiness'],
          ].map(([cat, purpose]) => (
            <div key={cat} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <span className="font-bold text-slate-900 block">{cat}</span>
              <span className="text-[11px] text-slate-500 block leading-tight">{purpose}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* 12.2 Quality Inspection Schedule & Detailed Reports */}
      <Card title="Checkpoint 12.2 | Quality Inspection Schedule & Audit Reports">
        <div className="space-y-3">
          {inspections.map((insp) => (
            <div key={insp.id} className="p-4 bg-white border border-slate-200 rounded-xl space-y-3 text-xs">
              <div className="flex justify-between items-start">
                <div>
                  <span className="font-mono text-[10px] text-slate-400 block">{insp.inspectionReference}</span>
                  <h4 className="font-bold text-slate-900 text-sm">{insp.inspectionType}</h4>
                  <p className="text-slate-500">Phase: {insp.phaseName} • Planned Date: {new Date(insp.plannedDate).toLocaleDateString()}</p>
                </div>
                <span className={`px-2.5 py-1 font-bold text-xs rounded ${statusPillClass(insp.status)}`}>
                  {insp.status.replace('_', ' ').toUpperCase()}
                </span>
              </div>

              {insp.criteria?.length > 0 && (
                <div className="p-3 bg-slate-50 rounded-lg space-y-1.5 text-[11px]">
                  <span className="font-bold text-slate-800 block">Inspection Criteria Checklist:</span>
                  {insp.criteria.map((c, idx) => (
                    <div key={idx} className="flex justify-between text-slate-700">
                      <span>{c.requirement} ({c.specification})</span>
                      <strong className={c.accepted ? 'text-emerald-700' : 'text-amber-700'}>
                        {c.accepted ? '✓ Accepted' : 'Pending / Not Accepted'}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
          {inspections.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-4">No quality inspections scheduled yet.</p>
          )}
        </div>
      </Card>

      {/* 127 Defects & Non-Conformance Reports (NCRs) */}
      <Card title="127 | Defect and Non-Conformance Reports (NCRs)">
        <div className="space-y-3">
          {defects.map((def) => (
            <div key={def.id} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1">
              <div className="flex justify-between font-bold text-slate-900">
                <span>{def.ncrReference} ({def.severity.toUpperCase()} Severity)</span>
                <span className={`px-2 py-0.5 rounded text-[10px] ${statusPillClass(def.status)}`}>{def.status.replace('_', ' ').toUpperCase()}</span>
              </div>
              <p className="text-slate-700">{def.description}</p>
              <span className="text-slate-400 text-[11px] block">Due Date: {new Date(def.dueDate).toLocaleDateString()}</span>
            </div>
          ))}
          {defects.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-4">No defects or NCRs recorded.</p>
          )}
        </div>
      </Card>

      {/* 12.5 Report Site Quality Issue */}
      <Card title="Checkpoint 12.5 | Customer Site Quality Issue Reporting">
        <form onSubmit={handleReportIssue} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="Issue Title"
              placeholder="e.g. Hairline crack observed on 1st Floor Beam B2"
              value={issueForm.title}
              onChange={(e) => setIssueForm((prev) => ({ ...prev, title: e.target.value }))}
              required
            />
            <InputField
              label="Affected Location"
              placeholder="e.g. 1st Floor Master Bedroom / North Column C4"
              value={issueForm.affectedLocation}
              onChange={(e) => setIssueForm((prev) => ({ ...prev, affectedLocation: e.target.value }))}
            />
          </div>

          <InputField
            label="Issue Severity Level"
            type="select"
            value={issueForm.severity}
            onChange={(e) => setIssueForm((prev) => ({ ...prev, severity: e.target.value }))}
            required
            options={[
              { value: 'critical', label: '🔴 Critical (Blocks milestone & triggers immediate work-hold)' },
              { value: 'high', label: '🟠 High (Prioritized 7-day corrective action)' },
              { value: 'medium', label: '🟡 Medium (Scheduled 14-day corrective action)' },
              { value: 'low', label: '🔵 Low (Tracked through normal resolution process)' },
            ]}
          />

          <InputField
            label="Detailed Description & Evidence Observations"
            type="textarea"
            placeholder="Describe the quality issue, observed non-conformance, or structural deviation..."
            value={issueForm.description}
            onChange={(e) => setIssueForm((prev) => ({ ...prev, description: e.target.value }))}
            required
            rows={3}
          />

          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pt-2">
            <span className="text-[11px] text-slate-500 italic">
              🔒 Only authorized Quality Inspectors (R06) can formally certify technical resolution.
            </span>
            <Button variant="primary" type="submit" loading={busy}>
              Submit Site Quality Issue (12.5)
            </Button>
          </div>
        </form>
      </Card>

      {/* 131 Quality Certificates */}
      <Card title="131 | Authorized Quality Certificates">
        <div className="space-y-3">
          {certificates.map((cert) => (
            <div key={cert.id} className="p-4 bg-white border border-slate-200 rounded-xl flex justify-between items-center text-xs">
              <div>
                <span className="font-mono text-[10px] text-slate-400 block">{cert.certificateReference}</span>
                <span className="font-bold text-slate-900 text-sm">Certified by {cert.certifierName}</span>
                <p className="text-slate-500 text-[11px]">Certification Date: {new Date(cert.certificationDate).toLocaleDateString()} • Spec Version: {cert.specVersion}</p>
              </div>
              <span className={`px-2.5 py-1 font-bold text-xs rounded ${statusPillClass(cert.status)}`}>
                {cert.status.toUpperCase()}
              </span>
            </div>
          ))}
          {certificates.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-4">No quality certificates issued yet.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
