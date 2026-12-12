export type InspectionStatus =
  | 'scheduled'
  | 'in_progress'
  | 'pending_result'
  | 'passed'
  | 'failed'
  | 'rectification_required'
  | 'reinspection_required'
  | 'certified'
  | 'cancelled';

export type DefectSeverity = 'low' | 'medium' | 'high' | 'critical';

export type DefectStatus = 'open' | 'rectification_submitted' | 'verified' | 'closed';

export type CertificateStatus = 'active' | 'superseded' | 'invalidated' | 'revoked';

export interface QualityInspectionEntity {
  id: string;
  inspectionReference: string;
  tenantId: string;
  projectId: string;
  scopeVersion?: string;
  sourceDrawingPackageId?: string;
  qualityPurpose?: 'predecessor' | 'final_acceptance';
  phaseName: string;
  workPackageId?: string;
  milestoneId?: string;
  inspectionType: string;
  inspectorUserId?: string;
  inspectorName?: string;
  plannedDate: Date;
  actualDate?: Date;
  status: InspectionStatus;
  criteria: Array<{ requirement: string; specification: string; accepted: boolean; remarks?: string }>;
  inspectorRemarks?: string;
  evidenceKeys: string[];
  originalInspectionId?: string;
  ncrId?: string;
  rectificationId?: string;
  specVersion?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DefectNcrEntity {
  id: string;
  ncrReference: string;
  tenantId: string;
  projectId: string;
  inspectionId: string;
  workPackageId?: string;
  milestoneId?: string;
  description: string;
  severity: DefectSeverity;
  responsibleContractorId: string;
  dueDate: Date;
  status: DefectStatus;
  evidenceKeys: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface RectificationEntity {
  id: string;
  rectificationReference: string;
  tenantId: string;
  projectId: string;
  ncrId: string;
  assignedPersonnelId: string;
  proposedAction: string;
  startDate: Date;
  expectedCompletionDate: Date;
  actualCompletionDate?: Date;
  evidenceKeys: string[];
  status: 'in_progress' | 'submitted' | 'verified' | 'rejected';
  createdAt: Date;
  updatedAt: Date;
}

export interface QualityCertificateEntity {
  id: string;
  certificateReference: string;
  tenantId: string;
  projectId: string;
  scopeVersion?: string;
  workPackageId?: string;
  milestoneId?: string;
  inspectionId: string;
  certifierUserId: string;
  certifierName: string;
  certificationDate: Date;
  status: CertificateStatus;
  specVersion: string;
  createdAt: Date;
  updatedAt: Date;
}
