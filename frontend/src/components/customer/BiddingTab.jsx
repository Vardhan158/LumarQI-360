import { useState } from 'react';
import { Card } from '../Card';
import { CustomerSelectionWorkspace } from '../CustomerSelectionWorkspace';
import { CustomerContractorSelectionWorkspace } from '../CustomerContractorSelectionWorkspace';

export function BiddingTab({ project, onSelectArchitect, onSelectContractor }) {
  const [activeTabMode, setActiveTabMode] = useState('architects'); // 'architects' | 'contractors'

  if (!project) return null;

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900">M03 & M04 • Architect & Contractor Selection Workspace</h2>
        <p className="text-sm text-slate-500 mt-1">
          Review verified credentials, compare competitive proposals, invite service providers, and approve mutual master engagements.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="flex gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTabMode('architects')}
          className={`px-4 py-2 text-sm font-bold rounded-lg ${
            activeTabMode === 'architects' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          Canonical Architect Selection (M03)
        </button>
        <button
          type="button"
          onClick={() => setActiveTabMode('contractors')}
          className={`px-4 py-2 text-sm font-bold rounded-lg ${
            activeTabMode === 'contractors' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          Canonical Contractor Selection (M04)
        </button>
      </div>

      {/* Canonical Architect Selection Workspace */}
      {activeTabMode === 'architects' && (
        <Card title="M03 | Architect Selection & Mutual Engagements">
          <CustomerSelectionWorkspace mode="requests" />
        </Card>
      )}

      {/* Canonical Contractor Selection Workspace */}
      {activeTabMode === 'contractors' && (
        <Card title="M04 | General Contractor Selection & Mutual Engagements">
          <CustomerContractorSelectionWorkspace project={project} />
        </Card>
      )}
    </div>
  );
}
