import { useState } from 'react';
import { Card } from '../Card';
import { Button } from '../Button';
import { Sparkles, Layers, CheckCircle2, Sliders, CheckCircle } from 'lucide-react';

export function InteriorDesignTab({ project, onApproveRoomSpec, onToggleInteriorOptOut }) {
  const [isOptedOut, setIsOptedOut] = useState(project?.interiorIncluded === false);

  if (!project) return null;

  const handleOptOutToggle = () => {
    const nextVal = !isOptedOut;
    setIsOptedOut(nextVal);
    onToggleInteriorOptOut?.(project._id, !nextVal);
  };

  return (
    <div className="space-y-6">
      {/* Header & Opt-Out Scope Decision */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-extrabold text-slate-900">Checkpoint 13 | Interior Design & Execution</h2>
            <span className="px-2.5 py-0.5 bg-purple-100 text-purple-800 text-[10px] font-bold rounded uppercase">
              {isOptedOut ? 'Not Applicable' : 'Active Scope'}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Manage interior requirements, 3D concept designs, material selections, commercial estimates, and snagging resolution.
          </p>
        </div>

        <Button
          variant={isOptedOut ? 'primary' : 'outline'}
          size="small"
          onClick={handleOptOutToggle}
        >
          {isOptedOut ? '✓ Re-enable Interior Services' : 'Mark Interior as Not Applicable (Opt-Out)'}
        </Button>
      </div>

      {isOptedOut ? (
        <Card title="Interior Scope Not Applicable">
          <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl text-center space-y-2 text-xs text-slate-600">
            <span className="text-3xl block">🚫</span>
            <h4 className="font-bold text-slate-900 text-sm">Interior Services Excluded from Project Scope</h4>
            <p className="max-w-md mx-auto text-slate-500">
              This construction project has been authorized with civil structure handover only. Interior services are marked as Not Applicable through an authorized scope decision.
            </p>
          </div>
        </Card>
      ) : (
        <>
          {/* 13.2 Interior 10-Step Workflow Progress */}
          <Card title="13.2 | Interior Execution Workflow Timeline">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-[11px]">
              {[
                '1. Submit Requirements',
                '2. Select Designer',
                '3. Commercial Proposal',
                '4. Confirm Engagement',
                '5. 3D Concept Review',
                '6. Material Approval',
                '7. Execution Estimate',
                '8. Monitor Installation',
                '9. Inspect Work',
                '10. Final Handover',
              ].map((step, idx) => (
                <div key={idx} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-blue-600 shrink-0" />
                  <span className="truncate">{step}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* 13.1 Room-by-Room Interior Requirements */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {project.roomSpecs?.map((room) => (
              <Card key={room.id} title={`Room / Area: ${room.roomName}`}>
                <div className="flex justify-between items-center mb-3">
                  <span className="text-xs font-semibold text-slate-500">Theme / Style: <strong>{room.style || 'Modern Minimalist'}</strong></span>
                  <span className={`px-2.5 py-0.5 rounded text-xs font-bold ${room.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {room.status === 'approved' ? 'Spec Approved' : 'Draft Selection'}
                  </span>
                </div>

                {/* 13.1 Requirements Breakdown */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1.5 mb-4 text-slate-700">
                  <p><strong>Functional Usage:</strong> {room.functionalUsage || 'Residential Living & Entertainment'}</p>
                  <p><strong>Colour Palette:</strong> {room.colorPalette || 'Warm Neutral & Muted Earth Tones'}</p>
                  <p><strong>Furniture Specs:</strong> {room.furnitureSpecs || 'Custom modular wardrobes & sofa set'}</p>
                  <p><strong>Lighting Layout:</strong> {room.lightingLayout || 'Recessed LED coves & accent pendant'}</p>
                  <p><strong>Allocated Budget:</strong> ₹{(room.allocatedBudget || 350000).toLocaleString('en-IN')}</p>
                </div>

                <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Material & Finish Selections:</h5>
                <ul className="space-y-2 mb-4">
                  {room.selections?.map((sel, idx) => (
                    <li key={idx} className="flex justify-between items-center bg-slate-50 p-2.5 rounded-lg text-xs">
                      <span><strong>{sel.category}:</strong> {sel.item}</span>
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded">{sel.status}</span>
                    </li>
                  ))}
                </ul>

                {room.snags?.length > 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg mb-4 text-xs space-y-1.5">
                    <h5 className="font-bold text-amber-900">Snag List Items:</h5>
                    {room.snags.map((snag, sIdx) => (
                      <div key={sIdx} className="flex justify-between items-center text-amber-800">
                        <span>⚠️ {snag.description}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${snag.resolved ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-200 text-amber-900'}`}>
                          {snag.resolved ? 'Resolved' : 'Pending Fix'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2">
                  {room.status !== 'approved' ? (
                    <Button variant="primary" size="small" onClick={() => onApproveRoomSpec(project._id, room.id)} fullWidth>
                      Approve Room Selection
                    </Button>
                  ) : (
                    <span className="text-xs text-slate-400 font-medium">✓ Specifications Approved for Installation</span>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
