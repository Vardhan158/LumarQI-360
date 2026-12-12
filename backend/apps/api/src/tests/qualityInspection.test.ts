import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { CustomerProject } from '../modules/customer/domain/CustomerProject.js';
import { User } from '../modules/auth/domain/User.js';
import { QualityInspectionModel } from '../modules/quality-inspection/infrastructure/models/QualityInspectionModel.js';
import { DefectNcrModel } from '../modules/quality-inspection/infrastructure/models/DefectNcrModel.js';
import { QualityCertificateModel } from '../modules/quality-inspection/infrastructure/models/QualityCertificateModel.js';
import { DrawingPackageModel } from '../modules/consultation-planning/infrastructure/models/DrawingPackageModel.js';
import { membershipStore } from '../shared/persistence/membership.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';

let app: typeof import('../app.js').app;
let clientToken: string;
let inspectorToken: string;

const clientId = '507f1f77bcf86cd799439011';
const inspectorId = '507f1f77bcf86cd799439077';
const projectId = '607f1f77bcf86cd799439008';

beforeAll(async () => {
  app = (await import('../app.js')).app;
  clientToken = await generateToken({ id: clientId, email: 'client@example.com', name: 'Test Client', role: 'client' });
  inspectorToken = await generateToken({ id: inspectorId, email: 'inspector@example.com', name: 'Quality Inspector', role: 'quality_inspector' });
});

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(authUtils, 'isTokenRevoked').mockResolvedValue(false);
  vi.spyOn(membershipStore, 'permissions').mockResolvedValue(['project:read', 'project:write']);
  vi.spyOn(DrawingPackageModel, 'findOne').mockResolvedValue({ versionNumber: 1, status: 'approved' } as any);

  const createMockUser = (id: any) => {
    const userIdStr = typeof id === 'object' && id?._id ? String(id._id) : String(id);
    const isInspector = userIdStr === inspectorId;
    const userDoc: any = {
      _id: userIdStr,
      id: userIdStr,
      name: isInspector ? 'Quality Inspector' : 'Test Client',
      role: isInspector ? 'quality_inspector' : 'client',
      status: 'active',
      permissions: ['quality:inspect'],
      specialistDisciplines: [],
      toObject: function() { return this; },
    };
    userDoc.select = vi.fn().mockImplementation(async () => userDoc);
    return userDoc;
  };

  vi.spyOn(User, 'findById').mockImplementation((id: any) => createMockUser(id) as any);
  if (mongoose.models.User) {
    vi.spyOn(mongoose.models.User, 'findById').mockImplementation((id: any) => createMockUser(id) as any);
  }
});

describe('Checkpoint 11: Quality Inspection Tracking Tests', () => {

  it('1. GET /api/v1/customer/quality-inspection/projects/:id/inspections retrieves quality inspection schedule (Item 123)', async () => {
    const mockProject = {
      _id: projectId,
      ownerId: clientId,
    };

    vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject as any);
    vi.spyOn(QualityInspectionModel, 'find').mockReturnValue({
      sort: vi.fn().mockResolvedValue([
        { _id: 'insp-1', inspectionReference: 'Q-INSP-101', projectId, phaseName: 'Phase 1', inspectionType: 'Foundation', status: 'scheduled', criteria: [] },
      ]),
    } as any);

    const res = await request(app)
      .get(`/api/v1/customer/quality-inspection/projects/${projectId}/inspections`)
      .set('Authorization', `Bearer ${clientToken}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('success');
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0].inspectionReference).toBe('Q-INSP-101');
  });

  it('2. POST /api/v1/customer/quality-inspection/inspections/:id/result blocks customer inspection result recording (Item 130 & 134)', async () => {
    const mockProject = {
      _id: projectId,
      ownerId: clientId,
    };

    const mockInsp = {
      _id: 'insp-101',
      id: 'insp-101',
      projectId,
      status: 'scheduled',
    };

    vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject as any);
    vi.spyOn(QualityInspectionModel, 'findById').mockResolvedValue(mockInsp as any);

    const res = await request(app)
      .post('/api/v1/customer/quality-inspection/inspections/insp-101/result')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        status: 'passed',
        criteria: [],
        inspectorRemarks: 'Looks good',
      });

    expect(res.status).toBe(403);
    expect(res.body.error).toContain('Requires quality_inspector or admin role privileges');
  });

});
