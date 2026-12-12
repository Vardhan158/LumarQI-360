import { Card } from '../Card';
import { Button } from '../Button';

export function InteriorDesignTab({ project, onApproveRoomSpec }) {
  if (!project) return null;

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900">M11 • Interior Design & Finish Selections</h2>
        <p className="text-sm text-slate-500 mt-1">
          Approve room-by-room architectural specifications, review finishes, and manage snagging resolutions.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {project.roomSpecs?.map((room) => (
          <Card key={room.id} title={`Room: ${room.roomName}`}>
            <div className="flex justify-between items-center mb-3">
              <span className="text-xs font-semibold text-slate-500">Style: {room.style}</span>
              <span className={`px-2 py-0.5 rounded text-xs font-semibold ${room.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                {room.status === 'approved' ? 'Spec Approved' : 'Draft Selection'}
              </span>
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
    </div>
  );
}
