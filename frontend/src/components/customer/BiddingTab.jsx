import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../Card';
import { CustomerSelectionWorkspace } from '../CustomerSelectionWorkspace';
import { CustomerContractorSelectionWorkspace } from '../CustomerContractorSelectionWorkspace';

export function BiddingTab({ project }) {
  const { user } = useAuth();
  const [activeTabMode, setActiveTabMode] = useState('architects'); // 'architects' | 'engagements' | 'contractors'

  if (!project) return null;

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900">Architect & Contractor Selection Workspace</h2>
        <p className="text-sm text-slate-500 mt-1">
          Review verified credentials, compare competitive proposals, invite service providers, and approve mutual master engagements.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTabMode('architects')}
          className={`px-4 py-2 text-sm font-bold rounded-lg ${
            activeTabMode === 'architects' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          Find Architects & Requests
        </button>
        <button
          type="button"
          onClick={() => setActiveTabMode('engagements')}
          className={`px-4 py-2 text-sm font-bold rounded-lg ${
            activeTabMode === 'engagements' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          Confirmed Engagements & Clarifications
        </button>
        <button
          type="button"
          onClick={() => setActiveTabMode('contractors')}
          className={`px-4 py-2 text-sm font-bold rounded-lg ${
            activeTabMode === 'contractors' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          Contractor Bids
        </button>
      </div>

      {/* Architect Selection Workspace */}
      {activeTabMode === 'architects' && (
        <Card title="Architect Proposals & Mutual Engagements">
          <CustomerSelectionWorkspace
            mode="requests"
            user={user}
            preselectedCustomerProjectId={project._id || project.id || ''}
          />
        </Card>
      )}

      {activeTabMode === 'engagements' && (
        <Card title="Confirmed Architectural Engagements & Clarifications">
          <CustomerSelectionWorkspace
            mode="engagements"
            user={user}
            preselectedCustomerProjectId={project._id || project.id || ''}
          />
        </Card>
      )}

      {/* Contractor Selection Workspace */}
      {activeTabMode === 'contractors' && (
        <Card title="General Contractor Bids & Mutual Engagements">
          <CustomerContractorSelectionWorkspace project={project} />
        </Card>
      )}
    </div>
  );
}
