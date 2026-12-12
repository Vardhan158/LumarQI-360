import {createRoot} from 'react-dom/client';
import React from 'react';
import './style.css';
const modules = ["onboarding", "project-requirements", "architect-selection", "contractor-selection", "consultation-planning", "quotation-contracts", "government-approvals", "material-procurement", "construction-execution", "quality-inspection", "interior-design", "payments-documentation", "handover-warranty"];
function App(){return <main><header><small>ENGINEERING WORKSPACE</small><h1>Construction platform</h1><p>Module inventory — implementation pending. No live project data.</p></header><section>{modules.map((m,i)=><article key={m}><small>M{String(i+1).padStart(2,'0')}</small><h2>{m.replaceAll('-',' ')}</h2><p>Not implemented</p></article>)}</section></main>};
createRoot(document.getElementById('root')!).render(<App/>);
