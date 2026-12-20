import express, { Router } from 'express';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { createHash } from 'node:crypto';
import { config, conditionalProjectRequirements, conditionalProjectRequirementVisibility, ownershipDocumentTypes, projectPrimaryCurrency, requiredFeasibilityRequirementFields, requireExpectedProjectDates, supportedProjectCurrencies, projectRequirementsApprovalReference } from '../../../config.js';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { CustomerProject, interiorAcceptanceRevisionCondition, } from '../domain/CustomerProject.js';
import { CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE, INTENDED_USES, OWNERSHIP_TYPES, OWNERSHIP_TYPES_REQUIRING_COOWNERS, PROJECT_CATEGORIES, PROPERTY_TYPES } from '../domain/projectCategories.js';
import { ownershipMaxFilesPerUpload, ownershipSupportedFileExtensions, parseOwnershipMultipart, validateOwnershipFile } from '../domain/ownershipDocuments.js';
import { deleteOwnershipFile, storeOwnershipFile, streamOwnershipFile } from '../infrastructure/ownershipStorage.js';
import { User } from '../../auth/domain/User.js';
import { ArchitectProfileModel } from '../../onboarding/infrastructure/models/ArchitectProfileModel.js';
import { InteriorScopeModel } from '../../interior-design/infrastructure/models/InteriorScopeModel.js';
import { WorkPackageModel } from '../../construction-execution/infrastructure/models/WorkPackageModel.js';
export const customerRouter = Router();
// Role-authorized milestone updates are intentionally registered before the
// customer-only route gate; customers can read milestone progress but cannot edit it.
customerRouter.patch('/projects/:id/milestones/:milestoneId', authenticate, requireRole('admin'), async (req, res) => {
    try {
        const { status, progressPercent } = req.body;
        const hasStatus = Object.prototype.hasOwnProperty.call(req.body || {}, 'status');
        const hasProgress = Object.prototype.hasOwnProperty.call(req.body || {}, 'progressPercent');
        const validStatuses = ['pending', 'in_progress', 'blocked', 'completed', 'cancelled'];
        if (!hasStatus && !hasProgress) {
            res.status(400).json({ error: 'A milestone status or progress update is required' });
            return;
        }
        if (hasStatus && !validStatuses.includes(status)) {
            res.status(400).json({ error: 'Invalid milestone status' });
            return;
        }
        if (hasProgress && (!Number.isFinite(progressPercent) || progressPercent < 0 || progressPercent > 100)) {
            res.status(400).json({ error: 'Progress must be a number between 0 and 100' });
            return;
        }
        const project = await CustomerProject.findById(req.params.id);
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const milestone = project.milestones.find((item) => item.id === req.params.milestoneId);
        if (!milestone) {
            res.status(404).json({ error: 'Milestone not found' });
            return;
        }
        if (hasStatus && status === 'completed' && milestone.requiresQualityCertification) {
            const certified = project.inspections.some((inspection) => inspection.milestoneId === milestone.id && inspection.status === 'passed' && Boolean(inspection.certifiedAt));
            if (!certified) {
                res.status(409).json({ error: 'Milestone requires a passed quality certification before completion' });
                return;
            }
        }
        const previousValue = {
            status: milestone.status,
            progressPercent: milestone.progressPercent,
        };
        if (hasStatus)
            milestone.status = status;
        if (hasProgress)
            milestone.progressPercent = progressPercent;
        const updatedValue = {
            status: milestone.status,
            progressPercent: milestone.progressPercent,
        };
        if (previousValue.status === updatedValue.status && previousValue.progressPercent === updatedValue.progressPercent) {
            res.json({ status: 'success', data: { milestone, activity: null }, message: 'Milestone values are unchanged' });
            return;
        }
        const actorId = res.locals.subject;
        project.activityLog ||= [];
        project.activityLog.push({
            id: randomUUID(),
            projectId: project._id.toString(),
            milestoneId: milestone.id,
            action: 'Milestone updated',
            description: `Milestone "${milestone.title}" status changed from ${previousValue.status} to ${updatedValue.status}; progress changed from ${previousValue.progressPercent}% to ${updatedValue.progressPercent}%.`,
            previousValue,
            updatedValue,
            actorId,
            timestamp: new Date(),
        });
        await project.save();
        res.json({ status: 'success', data: { milestone, activity: project.activityLog[project.activityLog.length - 1] } });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update milestone';
        res.status(500).json({ error: msg });
    }
});
customerRouter.patch('/projects/:id/details/revision-requests/:requestId', authenticate, requireRole('admin'), async (req, res) => {
    try {
        const status = req.body?.status;
        if (!['approved', 'rejected'].includes(status)) {
            res.status(400).json({ error: 'Revision decision must be approved or rejected' });
            return;
        }
        if (status === 'rejected' && (typeof req.body?.remarks !== 'string' || !req.body.remarks.trim())) {
            res.status(400).json({ error: 'A rejection reason is required' });
            return;
        }
        const project = await CustomerProject.findById(req.params.id);
        const request = project?.projectDetailRevisionRequests?.find((item) => item.id === req.params.requestId && item.status === 'pending');
        if (!project || !request) {
            res.status(404).json({ error: 'Pending project detail revision request not found' });
            return;
        }
        if (project.ownerId === String(res.locals.subject)) {
            res.status(403).json({ error: 'A project owner cannot approve their own revision request' });
            return;
        }
        if (request.baseScopeVersion && request.baseScopeVersion !== project.scopeVersion) {
            res.status(409).json({ error: 'This revision is based on an older scope version and must be resubmitted against the current version.' });
            return;
        }
        if (status === 'approved') {
            const storedChanges = request.changes;
            const changes = storedChanges || Object.fromEntries(Object.entries({
                name: request.name, propertyType: request.propertyType, intendedUse: request.intendedUse,
                ownershipType: request.ownershipType, address: request.address, ...(request.plotInfo || {}),
            }).filter(([, value]) => value !== undefined));
            if (!Object.keys(changes).length) {
                res.status(409).json({ error: 'The stored revision request has no applicable change set.' });
                return;
            }
            if (project.ownershipType === 'Joint Ownership' && changes.ownershipType !== undefined && changes.ownershipType !== 'Joint Ownership') {
                res.status(409).json({ error: 'Joint ownership authorization cannot be bypassed by changing the ownership type.' });
                return;
            }
            const proposedOwnershipType = (changes.ownershipType || project.ownershipType);
            if (ownershipAuthorizationBlockers(project, proposedOwnershipType)) {
                res.status(409).json({ error: ownershipAuthorizationBlockers(project, proposedOwnershipType) });
                return;
            }
            const previousValue = snapshotProjectBrief(project);
            Object.assign(project, changes);
            appendRequirementsVersion(project, String(res.locals.subject), 'approved_revision', previousValue);
            project.feasibilityStatus = 'pending_review';
            project.submissionStatus = 'submitted';
            project.submittedAt = new Date();
            project.submittedBy = String(request.requestedBy || project.ownerId);
            project.submittedRequirementsVersion = project.requirementsVersion;
            project.scopeVersion = nextScopeVersion(project.scopeVersion);
            project.scopeApproved = false;
            project.scopeApprovalStatus = 'pending';
            project.interiorAcceptanceRevision = (project.interiorAcceptanceRevision || 0) + 1;
            project.scopeVersions ||= [];
            project.scopeVersions.push({ id: randomUUID(), scopeVersion: project.scopeVersion, requirementsVersion: project.requirementsVersion, brief: requirementSnapshot(project), status: 'revision_pending', requestedBy: request.requestedBy, requestedAt: request.requestedAt, reason: request.reason, impact: request.impact });
        }
        request.status = status;
        request.reviewRemarks = typeof req.body?.remarks === 'string' ? req.body.remarks.trim() : '';
        project.notifications ||= [];
        project.notifications.push({ id: randomUUID(), type: `project_revision_${status}`, message: `Your project revision request was ${status}${request.reviewRemarks ? `: ${request.reviewRemarks}` : '.'}`, recipientId: project.ownerId, createdAt: new Date(), readAt: null });
        const scopeRevision = (project.scopeVersions || []).find((item) => item.revisionRequestId === request.id);
        if (scopeRevision) {
            scopeRevision.status = status;
            scopeRevision.reviewedBy = String(res.locals.subject);
            scopeRevision.reviewedAt = new Date();
            scopeRevision.reviewRemarks = request.reviewRemarks;
        }
        request.reviewedBy = res.locals.subject;
        request.reviewedAt = new Date();
        project.activityLog ||= [];
        project.activityLog.push({
            id: randomUUID(), projectId: project._id.toString(), action: `Project detail revision ${status}`,
            description: `A customer project detail revision request was ${status}.`,
            actorId: res.locals.subject, timestamp: new Date(),
        });
        await synchronizeProgressionHolds(project, String(res.locals.subject));
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to review project detail revision';
        res.status(500).json({ error: msg });
    }
});
customerRouter.get('/ownership-reviews', authenticate, requireRole('admin'), async (_req, res) => {
    try {
        const projects = await CustomerProject.find({ 'ownershipDocuments.verificationStatus': 'Pending Verification' }).sort({ updatedAt: -1 });
        const queue = projects.flatMap((project) => (project.ownershipDocuments || [])
            .filter((document) => document.verificationStatus === 'Pending Verification')
            .map((document) => ({
            projectId: project._id.toString(), projectName: project.name, customerId: project.ownerId,
            ...(document.coOwnerId ? { coOwnerId: document.coOwnerId, coOwnerName: (project.coOwners || []).find((owner) => owner.id === document.coOwnerId)?.fullName || 'Co-owner' } : {}),
            document: Object.fromEntries(Object.entries(document).filter(([key]) => !['storageRef', 'uploadRequestId', 'uploadPayloadHash'].includes(key))),
        })));
        res.json({ status: 'success', data: queue });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Could not load ownership review queue' });
    }
});
customerRouter.patch('/projects/:projectId/ownership-documents/:documentId/review', authenticate, requireRole('admin'), async (req, res) => {
    try {
        const decision = req.body?.decision;
        const remarks = typeof req.body?.remarks === 'string' ? req.body.remarks.trim() : '';
        if (!['Verified', 'Rejected'].includes(decision)) {
            res.status(400).json({ error: 'Choose Verified or Rejected' });
            return;
        }
        if (decision === 'Rejected' && !remarks) {
            res.status(400).json({ error: 'A rejection reason is required', fields: { remarks: 'Enter the reason for rejection' } });
            return;
        }
        const project = await CustomerProject.findById(req.params.projectId);
        const documents = project?.ownershipDocuments || [];
        const document = documents.find((entry) => entry.id === req.params.documentId && entry.verificationStatus === 'Pending Verification');
        if (!project || !document) {
            res.status(404).json({ error: 'Pending ownership evidence not found' });
            return;
        }
        if (project.ownerId === res.locals.subject) {
            res.status(403).json({ error: 'Reviewers cannot approve their own ownership evidence' });
            return;
        }
        const timestamp = new Date();
        const history = Array.isArray(document.verificationHistory) ? [...document.verificationHistory] : [];
        history.push({ status: decision, remarks, actorId: res.locals.subject, timestamp });
        document.verificationHistory = history;
        document.verificationStatus = decision;
        document.reviewerRemarks = remarks;
        document.reviewedBy = res.locals.subject;
        document.reviewedAt = timestamp;
        project.ownershipDocuments = documents;
        project.markModified('ownershipDocuments');
        let previousStatus = project.ownershipVerificationStatus || 'Not Submitted';
        if (document.coOwnerId) {
            const owner = (project.coOwners || []).find((entry) => entry.id === document.coOwnerId);
            if (!owner) {
                res.status(404).json({ error: 'Co-owner authorization record not found' });
                return;
            }
            previousStatus = String(owner.authorizationStatus || 'Not Submitted');
            const ownerDocuments = documents.filter((entry) => entry.coOwnerId === owner.id && entry.verificationStatus !== 'Superseded');
            if (ownerDocuments.some((entry) => entry.verificationStatus === 'Pending Verification'))
                owner.authorizationStatus = 'Pending Verification';
            else if (ownerDocuments.some((entry) => entry.verificationStatus === 'Rejected'))
                owner.authorizationStatus = 'Rejected';
            else if (ownerDocuments.length && ownerDocuments.every((entry) => entry.verificationStatus === 'Verified'))
                owner.authorizationStatus = 'Verified';
            else
                owner.authorizationStatus = 'Not Submitted';
            owner.reviewerRemarks = remarks;
            owner.authorizationHistory = [...(Array.isArray(owner.authorizationHistory) ? owner.authorizationHistory : []), { status: decision, remarks, documentId: document.id, actorId: res.locals.subject, timestamp }];
            project.coOwners = project.coOwners || [];
            project.markModified('coOwners');
        }
        else {
            const currentDocuments = documents.filter((entry) => !entry.coOwnerId && entry.verificationStatus !== 'Superseded');
            if (currentDocuments.some((entry) => entry.verificationStatus === 'Pending Verification'))
                project.ownershipVerificationStatus = 'Pending Verification';
            else if (currentDocuments.some((entry) => entry.verificationStatus === 'Rejected'))
                project.ownershipVerificationStatus = 'Rejected';
            else if (currentDocuments.length && currentDocuments.every((entry) => entry.verificationStatus === 'Verified'))
                project.ownershipVerificationStatus = 'Verified';
            else
                project.ownershipVerificationStatus = 'Not Submitted';
            project.titleEvidenceVerified = project.ownershipVerificationStatus === 'Verified';
        }
        project.activityLog ||= [];
        project.activityLog.push({
            id: randomUUID(), projectId: project._id.toString(), documentId: String(document.id),
            documentType: String(document.documentType), filename: String(document.filename), version: Number(document.version),
            verificationStatus: decision,
            action: `${document.coOwnerId ? 'Co-owner authorization' : 'Ownership evidence'} ${decision.toLowerCase()}`,
            description: `${document.coOwnerId ? `Co-owner ${(project.coOwners || []).find((entry) => entry.id === document.coOwnerId)?.fullName || document.coOwnerId} ` : ''}Document ${String(document.id)} — ${String(document.documentType)}: ${String(document.filename)}, version ${String(document.version)}, status ${decision}${remarks ? `: ${remarks}` : ''}.`,
            previousValue: previousStatus, updatedValue: document.coOwnerId ? (project.coOwners || []).find((entry) => entry.id === document.coOwnerId)?.authorizationStatus : project.ownershipVerificationStatus,
            actorId: res.locals.subject, timestamp,
        });
        await synchronizeProgressionHolds(project, String(res.locals.subject));
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Could not record ownership review' });
    }
});
// Ensure remaining project routes require the customer/client role.
customerRouter.get('/feasibility-reviews', authenticate, requireRole('admin', 'architect'), async (_req, res) => {
    try {
        const role = res.locals.role;
        const reviewable = { $or: [{ submissionStatus: { $in: ['submitted', 'under_review'] } }, { 'feasibilityConditions.status': 'pending_verification' }] };
        const filter = role === 'architect'
            ? { ...reviewable, feasibilityReviewerId: String(res.locals.subject) }
            : reviewable;
        const projects = await CustomerProject.find(filter).sort({ submittedAt: 1 });
        res.json({ status: 'success', data: projects.map((project) => toCustomerProjectResponse(project)) });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load feasibility reviews' });
    }
});
customerRouter.get('/feasibility-reviewers', authenticate, requireRole('admin'), async (_req, res) => {
    try {
        const reviewers = await User.find({ role: 'architect', status: 'active', isVerified: true }).select('_id name email').sort({ name: 1 });
        const verifiedProfiles = await ArchitectProfileModel.find({ userId: { $in: reviewers.map((reviewer) => reviewer._id.toString()) }, credentialStatus: 'verified' }).select('userId').lean();
        const eligible = new Set(verifiedProfiles.map((profile) => profile.userId));
        res.json({ status: 'success', data: reviewers.filter((reviewer) => eligible.has(reviewer._id.toString())).map((reviewer) => ({ id: reviewer._id.toString(), name: reviewer.name, email: reviewer.email })) });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load feasibility reviewers' });
    }
});
customerRouter.get('/eligible-architects', authenticate, requireRole('client', 'admin'), async (req, res) => {
    try {
        const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
        const query = { role: 'architect', status: 'active', isVerified: true };
        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } },
            ];
        }
        const reviewers = await User.find(query).select('_id name email phone status isVerified createdAt').sort({ name: 1 });
        const verifiedProfiles = await ArchitectProfileModel.find({ userId: { $in: reviewers.map((reviewer) => reviewer._id.toString()) }, credentialStatus: 'verified' }).select('userId').lean();
        const eligible = new Set(verifiedProfiles.map((profile) => profile.userId));
        res.json({ status: 'success', data: reviewers.filter((reviewer) => eligible.has(reviewer._id.toString())).map((reviewer) => ({ id: reviewer._id.toString(), name: reviewer.name, email: reviewer.email, phone: reviewer.phone, status: reviewer.status, isVerified: reviewer.isVerified, createdAt: reviewer.createdAt })) });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load eligible architects' });
    }
});
customerRouter.get('/eligible-contractors', authenticate, requireRole('client', 'admin'), async (req, res) => {
    try {
        const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
        const { contractorSelectionService } = await import('../../contractor-selection/index.js');
        const contractors = await contractorSelectionService.listEligibleContractors({ search });
        res.json({ status: 'success', data: contractors });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load eligible contractors' });
    }
});
customerRouter.get('/project-detail-revision-requests', authenticate, requireRole('admin'), async (_req, res) => {
    try {
        const projects = await CustomerProject.find({ 'projectDetailRevisionRequests.status': 'pending' }).sort({ updatedAt: 1 });
        res.json({ status: 'success', data: projects.map((project) => ({ ...toCustomerProjectResponse(project), pendingRevisions: (project.projectDetailRevisionRequests || []).filter((revision) => revision.status === 'pending') })) });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load project revisions' });
    }
});
customerRouter.post('/projects/:id/feasibility-review/assign', authenticate, requireRole('admin'), async (req, res) => {
    try {
        const { architectId } = req.body || {};
        if (typeof architectId !== 'string' || !mongoose.isValidObjectId(architectId)) {
            res.status(400).json({ error: 'Select an active architect reviewer' });
            return;
        }
        const reviewer = await User.findById(architectId).select('role status isVerified');
        if (!reviewer || reviewer.role !== 'architect' || reviewer.status !== 'active' || reviewer.isVerified !== true) {
            res.status(400).json({ error: 'Reviewer must be an active, verified architect' });
            return;
        }
        const project = await CustomerProject.findById(req.params.id);
        if (!project || !['submitted', 'under_review'].includes(String(project.submissionStatus))) {
            res.status(404).json({ error: 'Submitted feasibility review not found' });
            return;
        }
        project.feasibilityReviewerId = architectId;
        project.submissionStatus = 'under_review';
        project.notifications ||= [];
        project.notifications.push({ id: randomUUID(), type: 'feasibility_review_assigned', message: 'A project brief has been assigned for feasibility review.', recipientId: architectId, createdAt: new Date(), readAt: null });
        appendProjectActivity(project, String(res.locals.subject), 'Feasibility reviewer assigned', 'An active, verified architect was assigned to review feasibility.');
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to assign feasibility reviewer' });
    }
});
customerRouter.post('/projects/:id/feasibility-review', authenticate, requireRole('admin', 'architect'), async (req, res) => {
    try {
        const project = await CustomerProject.findById(req.params.id);
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const actorId = String(res.locals.subject);
        const actorRole = String(res.locals.role);
        if (project.ownerId === actorId) {
            res.status(403).json({ error: 'A project owner cannot review their own feasibility assessment' });
            return;
        }
        if (actorRole === 'architect' && project.feasibilityReviewerId !== actorId) {
            res.status(403).json({ error: 'Only the assigned architect may review this project' });
            return;
        }
        if (!['submitted', 'under_review'].includes(String(project.submissionStatus))) {
            res.status(409).json({ error: 'This project is not awaiting feasibility review' });
            return;
        }
        if (project.submittedRequirementsVersion !== project.requirementsVersion) {
            res.status(409).json({ error: 'The submitted requirements have changed. The customer must resubmit the current version.' });
            return;
        }
        const { outcome, remarks, conditions } = req.body || {};
        const outcomes = ['feasible', 'conditionally_feasible', 'not_feasible', 'further_investigation_required', 'changes_requested'];
        if (!outcomes.includes(outcome)) {
            res.status(400).json({ error: 'Choose a supported feasibility outcome' });
            return;
        }
        if (outcome !== 'feasible' && (typeof remarks !== 'string' || !remarks.trim())) {
            res.status(400).json({ error: 'Reviewer remarks are required for this outcome' });
            return;
        }
        if (outcome === 'conditionally_feasible' && (!Array.isArray(conditions) || !conditions.length || conditions.some((c) => typeof c !== 'string' || !c.trim()))) {
            res.status(400).json({ error: 'Conditional feasibility requires one or more specific conditions' });
            return;
        }
        const normalizedConditions = outcome === 'conditionally_feasible' ? conditions.map((v) => v.trim()) : [];
        const now = new Date();
        const previousStatus = project.feasibilityStatus;
        project.feasibilityStatus = outcome;
        project.feasibilityRemarks = typeof remarks === 'string' ? remarks.trim() : '';
        project.feasibilityConditions = normalizedConditions.map((text, index) => ({ id: randomUUID(), text, status: 'open', index }));
        project.feasibilityReviewedRequirementsVersion = project.requirementsVersion;
        project.submissionStatus = outcome === 'changes_requested' ? 'changes_requested' : 'reviewed';
        project.feasibilityHistory ||= [];
        project.feasibilityHistory.push({ id: randomUUID(), outcome, previousStatus, remarks: project.feasibilityRemarks, conditions: normalizedConditions, requirementsVersion: project.requirementsVersion, actorId, actorRole, timestamp: now });
        project.notifications ||= [];
        project.notifications.push({ id: randomUUID(), type: 'feasibility_review_decided', message: `Feasibility review outcome: ${outcome.replaceAll('_', ' ')}.`, recipientId: project.ownerId, createdAt: now, readAt: null });
        appendProjectActivity(project, actorId, 'Feasibility review completed', `Requirements version ${project.requirementsVersion} was marked ${outcome.replaceAll('_', ' ')}.`);
        await synchronizeProgressionHolds(project, actorId);
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save feasibility review' });
    }
});
customerRouter.post('/projects/:id/feasibility-conditions/:conditionId/submit', authenticate, requireRole('client', 'admin'), async (req, res) => {
    try {
        const evidence = typeof req.body?.evidence === 'string' ? req.body.evidence.trim() : '';
        if (evidence.length < 10 || evidence.length > 5000) {
            res.status(400).json({ error: 'Provide a condition response between 10 and 5,000 characters.' });
            return;
        }
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: res.locals.subject });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const condition = (project.feasibilityConditions || []).find((item) => item.id === req.params.conditionId);
        if (!condition) {
            res.status(404).json({ error: 'Feasibility condition not found' });
            return;
        }
        if (!['open', 'rejected'].includes(String(condition.status))) {
            res.status(409).json({ error: 'This condition is already awaiting or has completed review.' });
            return;
        }
        const previousValue = { status: condition.status, response: condition.response };
        condition.status = 'pending_verification';
        condition.response = evidence;
        condition.submittedBy = String(res.locals.subject);
        condition.submittedAt = new Date();
        const conditionHistory = Array.isArray(condition.history) ? condition.history : [];
        conditionHistory.push({ action: 'submitted', previousValue, updatedValue: { status: condition.status, response: evidence }, actorId: String(res.locals.subject), timestamp: new Date() });
        condition.history = conditionHistory;
        project.markModified('feasibilityConditions');
        appendProjectActivity(project, String(res.locals.subject), 'Feasibility condition submitted', `A response was submitted for condition: ${String(condition.text || '')}.`);
        await synchronizeProgressionHolds(project, String(res.locals.subject));
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to submit feasibility condition' });
    }
});
customerRouter.post('/projects/:id/feasibility-conditions/:conditionId/review', authenticate, requireRole('admin', 'architect'), async (req, res) => {
    try {
        const { decision, remarks } = req.body || {};
        if (!['satisfied', 'rejected'].includes(decision)) {
            res.status(400).json({ error: 'Choose satisfied or rejected' });
            return;
        }
        if (decision === 'rejected' && (typeof remarks !== 'string' || !remarks.trim())) {
            res.status(400).json({ error: 'A rejection reason is required' });
            return;
        }
        const project = await CustomerProject.findById(req.params.id);
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        if (project.ownerId === String(res.locals.subject)) {
            res.status(403).json({ error: 'A project owner cannot review their own feasibility condition' });
            return;
        }
        if (res.locals.role === 'architect' && project.feasibilityReviewerId !== String(res.locals.subject)) {
            res.status(403).json({ error: 'Only the assigned architect may review feasibility conditions' });
            return;
        }
        const condition = (project.feasibilityConditions || []).find((item) => item.id === req.params.conditionId);
        if (!condition || condition.status !== 'pending_verification') {
            res.status(409).json({ error: 'A submitted feasibility condition response is required for review' });
            return;
        }
        const previousValue = { status: condition.status, remarks: condition.remarks };
        condition.status = decision;
        condition.remarks = typeof remarks === 'string' ? remarks.trim() : '';
        condition.reviewedBy = String(res.locals.subject);
        condition.reviewedAt = new Date();
        const conditionHistory = Array.isArray(condition.history) ? condition.history : [];
        conditionHistory.push({ action: decision, previousValue, updatedValue: { status: condition.status, remarks: condition.remarks }, actorId: String(res.locals.subject), timestamp: new Date() });
        condition.history = conditionHistory;
        project.markModified('feasibilityConditions');
        appendProjectActivity(project, String(res.locals.subject), 'Feasibility condition reviewed', `A feasibility condition was ${decision}.`);
        await synchronizeProgressionHolds(project, String(res.locals.subject));
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to review feasibility condition' });
    }
});
// Supporting brief documents are readable by their owner, an admin, or the
// architect assigned to the project's feasibility review. Storage references
// remain private and are never returned to the caller.
customerRouter.get('/projects/:projectId/requirement-documents/:documentId/content', authenticate, requireRole('client', 'admin', 'architect'), async (req, res) => {
    try {
        const project = await CustomerProject.findById(req.params.projectId);
        if (!project) {
            res.status(404).json({ error: 'Project or document not found' });
            return;
        }
        const actorId = String(res.locals.subject);
        const role = String(res.locals.role);
        const isOwner = role === 'client' && project.ownerId === actorId;
        const isAssignedReviewer = role === 'architect' && project.feasibilityReviewerId === actorId;
        if (!isOwner && !isAssignedReviewer && role !== 'admin') {
            res.status(404).json({ error: 'Project or document not found' });
            return;
        }
        const document = project.projectRequirementDocuments?.find((entry) => entry.id === req.params.documentId);
        if (!document || document.projectId !== project._id.toString() || document.customerId !== project.ownerId || typeof document.storageRef !== 'string') {
            res.status(404).json({ error: 'Project or document not found' });
            return;
        }
        const filename = String(document.filename || 'project-requirement').replace(/[\\/\r\n"\u0000-\u001f]/g, '_');
        const fallbackFilename = filename.replace(/[^\x20-\x7e]/g, '_');
        res.setHeader('Content-Type', String(document.mimeType || 'application/octet-stream'));
        res.setHeader('Content-Disposition', `attachment; filename="${fallbackFilename}"; filename*=UTF-8''${encodeURIComponent(filename)}`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'private, no-store');
        await streamOwnershipFile(document.storageRef, (stream) => stream.pipe(res), (error) => {
            if (!res.headersSent)
                res.status(404).json({ error: 'Supporting document is unavailable' });
            else
                res.destroy(error);
        });
    }
    catch (err) {
        res.status(404).json({ error: err instanceof Error ? err.message : 'Supporting document not found' });
    }
});
customerRouter.use(authenticate, requireRole('client', 'admin'));
customerRouter.get('/project-config', (_req, res) => {
    res.json({ status: 'success', data: { projectCategories: PROJECT_CATEGORIES, propertyTypes: PROPERTY_TYPES, intendedUses: INTENDED_USES, ownershipTypes: OWNERSHIP_TYPES, currencies: supportedProjectCurrencies, primaryCurrency: projectPrimaryCurrency, requireExpectedProjectDates, feasibilityRequiredFields: requiredFeasibilityRequirementFields, conditionalProjectRequirements, conditionalProjectRequirementVisibility, approvalReference: projectRequirementsApprovalReference } });
});
customerRouter.post('/projects/drafts', authenticate, requireRole('client', 'admin'), async (req, res) => {
    const userId = res.locals.subject;
    const key = req.get('Idempotency-Key')?.trim();
    if (!key || !/^[a-zA-Z0-9._:-]{16,128}$/.test(key)) {
        res.status(400).json({ error: 'A valid Idempotency-Key header is required' });
        return;
    }
    const protectedFields = validateNoProtectedFields(req.body || {});
    const { value, fields } = validateProjectBrief(req.body || {}, true);
    if (Object.keys(protectedFields).length || Object.keys(fields).length) {
        res.status(400).json({ error: 'Please correct the project draft fields.', fields: { ...fields, ...protectedFields } });
        return;
    }
    const hash = createHash('sha256').update(JSON.stringify(value)).digest('hex');
    try {
        const existing = await CustomerProject.findOne({ ownerId: userId, idempotencyKey: key }).select('+idempotencyPayloadHash');
        if (existing) {
            if (existing.idempotencyPayloadHash !== hash) {
                res.status(409).json({ error: 'This idempotency key was already used with different project details.' });
                return;
            }
            res.json({ status: 'success', data: toCustomerProjectResponse(existing) });
            return;
        }
        const project = await createCustomerProject(userId, key, hash, value);
        res.status(201).json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        if (err && typeof err === 'object' && 'code' in err && err.code === 11000) {
            const existing = await CustomerProject.findOne({ ownerId: userId, idempotencyKey: key }).select('+idempotencyPayloadHash');
            if (existing?.idempotencyPayloadHash === hash) {
                res.json({ status: 'success', data: toCustomerProjectResponse(existing) });
                return;
            }
            if (existing) {
                res.status(409).json({ error: 'This idempotency key was already used with different project details.' });
                return;
            }
        }
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save project draft' });
    }
});
customerRouter.patch('/projects/:id/draft', authenticate, requireRole('client', 'admin'), async (req, res) => {
    try {
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: res.locals.subject, status: 'draft', submissionStatus: 'draft' });
        if (!project) {
            res.status(404).json({ error: 'Editable project draft not found' });
            return;
        }
        const protectedFields = validateNoProtectedFields(req.body || {});
        const { value, fields } = validateProjectBrief(req.body || {}, true, project.currency);
        if (Object.keys(protectedFields).length || Object.keys(fields).length) {
            res.status(400).json({ error: 'Please correct the project draft fields.', fields: { ...fields, ...protectedFields } });
            return;
        }
        const previousValue = snapshotProjectBrief(project);
        Object.assign(project, value);
        if (JSON.stringify(previousValue) !== JSON.stringify(snapshotProjectBrief(project))) {
            appendRequirementsVersion(project, String(res.locals.subject), 'draft_updated', previousValue);
            appendProjectActivity(project, String(res.locals.subject), 'Project draft updated', 'Saved project draft details were updated.');
        }
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update project draft' });
    }
});
customerRouter.post('/projects/:id/submit-feasibility', authenticate, requireRole('client', 'admin'), async (req, res) => {
    try {
        const unexpectedFields = rejectUnexpectedPayloadFields(req.body || {}, []);
        if (Object.keys(unexpectedFields).length) {
            res.status(400).json({ error: 'Feasibility submission accepts no client-managed status fields.', fields: unexpectedFields });
            return;
        }
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: res.locals.subject });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const isInitialDraft = project.status === 'draft' && project.submissionStatus === 'draft';
        const isRequestedCorrection = project.submissionStatus === 'changes_requested';
        if (!isInitialDraft && !isRequestedCorrection) {
            res.status(409).json({ error: 'Only an editable draft or requested correction can be submitted.' });
            return;
        }
        const brief = { ...snapshotProjectBrief(project), projectRequirementDocuments: project.projectRequirementDocuments || [] };
        const { fields } = validateProjectBrief(brief, false);
        const required = validateProjectRequirements(brief, requiredFeasibilityRequirementFields);
        Object.assign(fields, required.fields);
        const ownershipBlocker = ownershipAuthorizationBlockers(project);
        if (ownershipBlocker) {
            res.status(409).json({ error: ownershipBlocker, code: 'OWNERSHIP_EVIDENCE_REQUIRED' });
            return;
        }
        if (Object.keys(fields).length) {
            res.status(400).json({ error: 'Complete the required project brief fields before submitting for feasibility review.', fields });
            return;
        }
        const now = new Date();
        project.submissionStatus = 'submitted';
        project.submittedAt = now;
        project.submittedBy = String(res.locals.subject);
        project.submittedRequirementsVersion = project.requirementsVersion;
        project.status = 'active';
        project.feasibilityStatus = 'pending_review';
        project.requirementsHistory ||= [];
        project.requirementsHistory.push({ version: project.requirementsVersion, action: 'submitted_for_feasibility', actorId: String(res.locals.subject), timestamp: now, value: requirementSnapshot(project) });
        project.notifications ||= [];
        project.notifications.push({ id: randomUUID(), type: 'feasibility_review_submitted', message: 'A project brief is ready for feasibility review.', ...(project.feasibilityReviewerId ? { recipientId: project.feasibilityReviewerId } : { recipientRole: 'admin' }), createdAt: now, readAt: null });
        appendProjectActivity(project, String(res.locals.subject), 'Feasibility review requested', `Requirements version ${project.requirementsVersion} was submitted for feasibility review.`);
        await synchronizeProgressionHolds(project, String(res.locals.subject));
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to submit feasibility review' });
    }
});
customerRouter.post('/projects/:projectId/co-owners', async (req, res) => {
    try {
        const project = await CustomerProject.findOne({ _id: req.params.projectId, ownerId: res.locals.subject });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const blocker = coOwnerEditingBlocker(project);
        if (blocker) {
            res.status(409).json({ error: blocker });
            return;
        }
        const { value, fields } = validateCoOwnerInput(req.body || {});
        Object.assign(fields, rejectUnexpectedPayloadFields(req.body || {}, ['fullName', 'relationshipToProperty', 'emailAddress', 'mobileNumber', 'ownershipShare']));
        if (value?.ownershipShare !== undefined) {
            const currentShare = (project.coOwners || []).reduce((sum, owner) => sum + (Number(owner.ownershipShare) || 0), 0);
            if (currentShare + Number(value.ownershipShare) > 100)
                fields.ownershipShare = 'Combined co-owner shares cannot exceed 100 percent.';
        }
        if (!value || Object.keys(fields).length) {
            res.status(400).json({ error: 'Enter valid co-owner details.', fields });
            return;
        }
        const timestamp = new Date();
        const coOwner = { id: randomUUID(), ...value, authorizationStatus: 'Not Submitted', authorizationDocuments: [], authorizationHistory: [], createdAt: timestamp, updatedAt: timestamp };
        project.coOwners = [...(project.coOwners || []), coOwner];
        project.markModified('coOwners');
        appendProjectActivity(project, res.locals.subject, 'Co-owner added', `${coOwner.fullName} was added to the project with authorization pending.`);
        await synchronizeProgressionHolds(project, String(res.locals.subject));
        await project.save();
        res.status(201).json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Could not add co-owner' });
    }
});
customerRouter.patch('/projects/:projectId/co-owners/:coOwnerId', async (req, res) => {
    try {
        const project = await CustomerProject.findOne({ _id: req.params.projectId, ownerId: res.locals.subject });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const blocker = coOwnerEditingBlocker(project);
        if (blocker) {
            res.status(409).json({ error: blocker });
            return;
        }
        const coOwners = project.coOwners || [];
        const owner = coOwners.find((entry) => entry.id === req.params.coOwnerId);
        if (!owner) {
            res.status(404).json({ error: 'Co-owner not found' });
            return;
        }
        const { value, fields } = validateCoOwnerInput(req.body || {});
        Object.assign(fields, rejectUnexpectedPayloadFields(req.body || {}, ['fullName', 'relationshipToProperty', 'emailAddress', 'mobileNumber', 'ownershipShare']));
        if (value?.ownershipShare !== undefined) {
            const otherShare = coOwners.filter((entry) => entry.id !== owner.id).reduce((sum, entry) => sum + (Number(entry.ownershipShare) || 0), 0);
            if (otherShare + Number(value.ownershipShare) > 100)
                fields.ownershipShare = 'Combined co-owner shares cannot exceed 100 percent.';
        }
        if (!value || Object.keys(fields).length) {
            res.status(400).json({ error: 'Enter valid co-owner details.', fields });
            return;
        }
        const changed = ['fullName', 'relationshipToProperty', 'emailAddress', 'mobileNumber', 'ownershipShare'].some((key) => (owner[key] ?? null) !== (value[key] ?? null));
        const previousValue = Object.fromEntries(['fullName', 'relationshipToProperty', 'emailAddress', 'mobileNumber', 'ownershipShare'].map((key) => [key, owner[key] ?? null]));
        const timestamp = new Date();
        Object.assign(owner, value, { updatedAt: timestamp });
        if (changed && owner.authorizationStatus !== 'Not Submitted') {
            const priorStatus = owner.authorizationStatus;
            owner.authorizationHistory = [...(Array.isArray(owner.authorizationHistory) ? owner.authorizationHistory : []), { status: priorStatus, reason: 'Co-owner details changed; renewed authorization required', actorId: res.locals.subject, timestamp }];
            owner.authorizationStatus = 'Not Submitted';
            owner.reviewerRemarks = '';
            for (const document of project.ownershipDocuments || []) {
                if (document.coOwnerId === owner.id && document.verificationStatus !== 'Superseded')
                    document.verificationStatus = 'Superseded';
            }
            project.markModified('ownershipDocuments');
        }
        project.coOwners = coOwners;
        project.markModified('coOwners');
        project.activityLog ||= [];
        project.activityLog.push({
            id: randomUUID(), projectId: project._id.toString(), action: changed && owner.authorizationStatus === 'Not Submitted' ? 'Co-owner details changed; reauthorization required' : 'Co-owner details updated',
            description: `${String(owner.fullName)} co-owner details were updated.`, previousValue, updatedValue: value,
            actorId: res.locals.subject, timestamp,
        });
        await synchronizeProgressionHolds(project, String(res.locals.subject));
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Could not update co-owner' });
    }
});
// Read only projects owned by the authenticated customer.
async function getCustomerProjects(userId) {
    return CustomerProject.find({ ownerId: userId }).sort({ createdAt: -1 });
}
function appendProjectActivity(project, actorId, action, description) {
    project.activityLog ||= [];
    project.activityLog.push({
        id: randomUUID(),
        projectId: project._id.toString(),
        action,
        description,
        actorId,
        timestamp: new Date(),
    });
}
function ownershipAuthorizationBlockers(project, ownershipType = project.ownershipType) {
    if (!OWNERSHIP_TYPES_REQUIRING_COOWNERS.includes(ownershipType))
        return null;
    const owners = project.coOwners || [];
    if (!owners.length)
        return 'Joint Ownership requires at least one co-owner with verified authorization.';
    const documents = project.ownershipDocuments || [];
    const incomplete = owners.filter((owner) => {
        const evidence = documents.filter((document) => document.coOwnerId === owner.id && document.verificationStatus !== 'Superseded');
        return owner.authorizationStatus !== 'Verified' || !evidence.length || evidence.some((document) => document.verificationStatus !== 'Verified');
    });
    if (incomplete.length) {
        const labels = incomplete.map((owner) => `${String(owner.fullName || 'Co-owner')}: ${String(owner.authorizationStatus || 'Not Submitted')}`);
        return `Project progression is blocked until all co-owner authorizations are verified. ${labels.join('; ')}`;
    }
    return null;
}
function progressionBlockers(project) {
    const blockers = [];
    const ownershipStatus = project.ownershipVerificationStatus || (project.titleEvidenceVerified ? 'Verified' : 'Not Submitted');
    const ownershipDocuments = (project.ownershipDocuments || []).filter((document) => !document.coOwnerId && document.verificationStatus !== 'Superseded');
    if (!ownershipDocuments.length || ownershipStatus !== 'Verified' || ownershipDocuments.some((document) => document.verificationStatus !== 'Verified')) {
        let message = `Ownership evidence is ${ownershipStatus}. Submit required ownership documents and wait for authorized review.`;
        const statusStr = String(ownershipStatus || '');
        if (!ownershipDocuments.length) {
            message = 'Ownership evidence is Not Submitted. Submit required ownership documents and wait for authorized review.';
        }
        else if (statusStr.includes('Pending') || ownershipDocuments.some((doc) => String(doc.verificationStatus || '').includes('Pending'))) {
            message = 'Ownership evidence submitted — awaiting authorized reviewer verification.';
        }
        blockers.push({ id: 'ownership_evidence', message });
    }
    if (OWNERSHIP_TYPES_REQUIRING_COOWNERS.includes(project.ownershipType)) {
        const owners = project.coOwners || [];
        if (!owners.length)
            blockers.push({ id: 'co_owner_authorization', message: 'Joint Ownership requires verified authorization from every applicable co-owner.' });
        for (const owner of owners)
            if (owner.authorizationStatus !== 'Verified')
                blockers.push({ id: `co_owner:${String(owner.id)}`, message: `${String(owner.fullName || 'Co-owner')} authorization is ${String(owner.authorizationStatus || 'Not Submitted')}.` });
    }
    const reviewedCurrentVersion = project.feasibilityReviewedRequirementsVersion === project.requirementsVersion && project.submittedRequirementsVersion === project.requirementsVersion && project.submissionStatus === 'reviewed';
    if (!['feasible', 'conditionally_feasible'].includes(String(project.feasibilityStatus)) || !reviewedCurrentVersion)
        blockers.push({ id: 'feasibility_review', message: `Feasibility review is incomplete or stale for requirements version ${project.requirementsVersion}.` });
    for (const condition of project.feasibilityConditions || [])
        if (condition.status !== 'satisfied')
            blockers.push({ id: `feasibility_condition:${String(condition.id)}`, message: `Feasibility condition remains ${String(condition.status || 'open')}: ${String(condition.text || 'Condition')}.` });
    return blockers;
}
function projectProgressionBlockers(project, requireApprovedScope = false) {
    const blockers = progressionBlockers(project);
    if (requireApprovedScope && (!project.scopeApproved || project.scopeApprovalStatus !== 'approved'))
        blockers.push({ id: 'scope_approval', message: `Scope version ${project.scopeVersion} has not been approved.` });
    return blockers.length ? `Project progression is blocked: ${blockers.map((blocker) => blocker.message).join(' ')}` : null;
}
async function synchronizeProgressionHolds(project, actorId) {
    const current = progressionBlockers(project);
    const now = new Date();
    const holds = Array.isArray(project.progressionHolds) ? project.progressionHolds : [];
    let changed = false;
    for (const blocker of current) {
        const existing = holds.find((hold) => hold.id === blocker.id && hold.status === 'active');
        if (!existing) {
            holds.push({ id: blocker.id, status: 'active', reason: blocker.message, placedBy: actorId, placedAt: now });
            changed = true;
            appendProjectActivity(project, actorId, 'Project progression hold placed', blocker.message);
            project.notifications ||= [];
            project.notifications.push({ id: randomUUID(), type: 'progression_hold_placed', message: blocker.message, recipientId: project.ownerId, createdAt: now, readAt: null });
            if (project.feasibilityReviewerId)
                project.notifications.push({ id: randomUUID(), type: 'progression_hold_placed', message: blocker.message, recipientId: project.feasibilityReviewerId, createdAt: now, readAt: null });
            else
                project.notifications.push({ id: randomUUID(), type: 'progression_hold_placed', message: blocker.message, recipientRole: 'admin', createdAt: now, readAt: null });
        }
    }
    for (const hold of holds) {
        if (hold.status !== 'active' || current.some((blocker) => blocker.id === hold.id))
            continue;
        hold.status = 'released';
        hold.releasedBy = actorId;
        hold.releasedAt = now;
        changed = true;
        appendProjectActivity(project, actorId, 'Project progression hold released', `A prerequisite was satisfied: ${String(hold.reason || hold.id)}.`);
        project.notifications ||= [];
        project.notifications.push({ id: randomUUID(), type: 'progression_hold_released', message: `A project progression prerequisite was satisfied: ${String(hold.reason || hold.id)}.`, recipientId: project.ownerId, createdAt: now, readAt: null });
        if (project.feasibilityReviewerId)
            project.notifications.push({ id: randomUUID(), type: 'progression_hold_released', message: `A project progression prerequisite was satisfied: ${String(hold.reason || hold.id)}.`, recipientId: project.feasibilityReviewerId, createdAt: now, readAt: null });
        else
            project.notifications.push({ id: randomUUID(), type: 'progression_hold_released', message: `A project progression prerequisite was satisfied: ${String(hold.reason || hold.id)}.`, recipientRole: 'admin', createdAt: now, readAt: null });
    }
    if (changed) {
        project.progressionHolds = holds;
        project.markModified('progressionHolds');
        await project.save();
    }
    return current;
}
async function rejectIfProjectNotReady(project, actorId, res, requireApprovedScope = true) {
    const holds = await synchronizeProgressionHolds(project, actorId);
    const blocker = projectProgressionBlockers(project, requireApprovedScope);
    if (!blocker)
        return false;
    res.status(409).json({ error: blocker, code: 'PROJECT_PROGRESSION_BLOCKED', holds });
    return true;
}
function validateCoOwnerInput(input) {
    const fullName = typeof input.fullName === 'string' ? input.fullName.trim() : '';
    const relationship = typeof input.relationshipToProperty === 'string' ? input.relationshipToProperty.trim() : '';
    const email = typeof input.emailAddress === 'string' ? input.emailAddress.trim().toLowerCase() : '';
    const mobile = typeof input.mobileNumber === 'string' ? input.mobileNumber.trim() : '';
    const fields = {};
    if (fullName.length < 2 || fullName.length > 120)
        fields.fullName = 'Enter the co-owner full name (2–120 characters).';
    if (relationship.length < 2 || relationship.length > 80)
        fields.relationshipToProperty = 'Enter the relationship to the property.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        fields.emailAddress = 'Enter a valid email address.';
    if (!/^\+?[\d\s().-]{7,20}$/.test(mobile) || mobile.replace(/\D/g, '').length < 7)
        fields.mobileNumber = 'Enter a valid mobile number.';
    let ownershipShare;
    if (input.ownershipShare !== undefined && input.ownershipShare !== null && input.ownershipShare !== '') {
        ownershipShare = Number(input.ownershipShare);
        if (!Number.isFinite(ownershipShare) || ownershipShare <= 0 || ownershipShare > 100)
            fields.ownershipShare = 'Ownership share must be greater than 0 and at most 100 percent.';
    }
    if (Object.keys(fields).length)
        return { fields };
    return { value: { fullName, relationshipToProperty: relationship, emailAddress: email, mobileNumber: mobile, ownershipShare: ownershipShare ?? null }, fields };
}
const ownershipSupportedDocumentTypes = [...new Set([...ownershipDocumentTypes, CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE])];
function coOwnerEditingBlocker(project) {
    if (project.scopeApproved || project.scopeApprovalStatus === 'approved' || project.currentPhase !== 'onboarding' || ['completed', 'cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold'].includes(String(project.status || '').toLowerCase())) {
        return 'Co-owner details can only be edited before scope approval. Request a project revision for later changes.';
    }
    return null;
}
function toCustomerProjectResponse(project) {
    const data = project.toObject();
    data.progressionBlockers = progressionBlockers(project);
    delete data.idempotencyKey;
    delete data.idempotencyPayloadHash;
    if (Array.isArray(data.ownershipDocuments)) {
        data.ownershipDocuments = data.ownershipDocuments.map((document) => {
            const safeDocument = { ...document };
            delete safeDocument.storageRef;
            delete safeDocument.uploadRequestId;
            delete safeDocument.uploadPayloadHash;
            return safeDocument;
        });
    }
    if (Array.isArray(data.projectRequirementDocuments)) {
        data.projectRequirementDocuments = data.projectRequirementDocuments.map((document) => { const safe = { ...document }; delete safe.storageRef; return safe; });
    }
    return data;
}
async function toCustomerProjectResponseWithHistoryActors(project) {
    const data = toCustomerProjectResponse(project);
    const history = Array.isArray(data.requirementsHistory) ? data.requirementsHistory : [];
    const actorIds = [...new Set(history
            .map((entry) => entry.actorId == null ? '' : String(entry.actorId))
            .filter((actorId) => mongoose.Types.ObjectId.isValid(actorId)))];
    let actors = [];
    if (actorIds.length) {
        try {
            actors = await User.find({ _id: { $in: actorIds } }).select('_id name role').lean();
        }
        catch {
            // Keep project history readable when an older actor account cannot be resolved.
        }
    }
    const actorsById = new Map(actors.map((actor) => [String(actor._id), actor]));
    data.requirementsHistory = history.map((entry) => {
        const actor = entry.actorId == null ? undefined : actorsById.get(String(entry.actorId));
        return {
            ...entry,
            actorName: typeof actor?.name === 'string' && actor.name.trim() ? actor.name.trim() : 'User unavailable',
            ...(typeof actor?.role === 'string' && actor.role.trim() ? { actorRole: actor.role } : {}),
        };
    });
    return data;
}
const countryAddressRules = {
    IN: { stateRequired: true, postalRequired: true, postalPattern: /^\d{6}$/, postalLabel: 'Enter a valid six-digit Indian PIN code' },
    US: { stateRequired: true, postalRequired: true, postalPattern: /^\d{5}(?:-\d{4})?$/, postalLabel: 'Enter a valid US ZIP code' },
    CA: { stateRequired: true, postalRequired: true, postalPattern: /^[A-Z]\d[A-Z][ -]?\d[A-Z]\d$/i, postalLabel: 'Enter a valid Canadian postal code' },
    GB: { stateRequired: true, postalRequired: true, postalPattern: /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i, postalLabel: 'Enter a valid UK postcode' },
    AU: { stateRequired: true, postalRequired: true, postalPattern: /^\d{4}$/, postalLabel: 'Enter a valid four-digit Australian postcode' },
};
function validateProjectAddress(input, allowIncomplete = false) {
    const source = input && typeof input === 'object' ? input : {};
    const address = Object.fromEntries(['addressLine1', 'addressLine2', 'country', 'stateProvince', 'city', 'postalCode']
        .map((field) => [field, typeof source[field] === 'string' ? source[field].trim() : '']));
    const fields = {};
    if (!allowIncomplete && !address.addressLine1)
        fields.addressLine1 = 'Address Line 1 is required';
    if (!allowIncomplete && !address.country)
        fields.country = 'Country is required';
    const rules = countryAddressRules[address.country];
    if (address.country && !rules)
        fields.country = 'This country is not supported for project addresses';
    if (rules) {
        if (rules.stateRequired && !address.stateProvince && !allowIncomplete)
            fields.stateProvince = 'State or province is required';
        if (rules.postalRequired && !address.postalCode && !allowIncomplete)
            fields.postalCode = 'Postal code is required';
        else if (address.postalCode && !rules.postalPattern.test(address.postalCode))
            fields.postalCode = rules.postalLabel;
    }
    if (!address.city && !allowIncomplete)
        fields.city = 'City is required';
    return { address: Object.keys(fields).length ? undefined : address, fields };
}
function formatProjectAddress(address) {
    const countryNames = { IN: 'India', US: 'United States', CA: 'Canada', GB: 'United Kingdom', AU: 'Australia' };
    return [address.addressLine1, address.addressLine2, address.city, address.stateProvince, address.postalCode, countryNames[address.country] || address.country]
        .filter(Boolean).join(', ');
}
function validatePlotInformation(input, allowIncomplete = false) {
    const source = input && typeof input === 'object' ? input : {};
    const fields = {};
    const plotShape = source.plotShape;
    const dimensionUnit = source.dimensionUnit;
    const areaUnit = source.areaUnit;
    const noPlotData = [plotShape, dimensionUnit, areaUnit, source.plotLength, source.plotWidth, source.totalPlotArea].every((value) => value === undefined || value === null || value === '');
    if (allowIncomplete && noPlotData)
        return { fields, value: {} };
    if (!['Rectangular', 'Square', 'Irregular'].includes(String(plotShape)) && !(allowIncomplete && (plotShape === '' || plotShape == null)))
        fields.plotShape = 'Select a supported plot shape';
    if (!['Feet', 'Metres'].includes(String(dimensionUnit)) && !(allowIncomplete && (dimensionUnit === '' || dimensionUnit == null)))
        fields.dimensionUnit = 'Select Feet or Metres';
    if (!['Square Feet', 'Square Metres'].includes(String(areaUnit)) && !(allowIncomplete && (areaUnit === '' || areaUnit == null)))
        fields.areaUnit = 'Select an area unit';
    const parsePositive = (raw, field) => {
        if (raw === '' || raw === undefined || raw === null) {
            if (!allowIncomplete)
                fields[field] = `${field === 'plotLength' ? 'Plot length' : field === 'plotWidth' ? 'Plot width' : 'Total plot area'} is required`;
            return undefined;
        }
        const value = typeof raw === 'number' ? raw : Number(raw);
        if (!Number.isFinite(value) || value <= 0) {
            fields[field] = 'Enter a valid positive number';
            return undefined;
        }
        return value;
    };
    const lengthRaw = source.plotLength;
    const widthRaw = source.plotWidth;
    let plotLength;
    let plotWidth;
    if (plotShape === 'Rectangular' || plotShape === 'Square') {
        plotLength = parsePositive(lengthRaw, 'plotLength');
        plotWidth = parsePositive(widthRaw, 'plotWidth');
    }
    else if (plotShape === 'Irregular' && ((lengthRaw !== '' && lengthRaw != null) || (widthRaw !== '' && widthRaw != null))) {
        plotLength = parsePositive(lengthRaw, 'plotLength');
        plotWidth = parsePositive(widthRaw, 'plotWidth');
    }
    if (plotShape === 'Square' && plotLength !== undefined && plotWidth !== undefined && Math.abs(plotLength - plotWidth) > Math.max(1e-8, plotLength * 1e-8)) {
        fields.plotWidth = 'Square plots require equal length and width';
    }
    let totalPlotArea;
    if (plotShape === 'Rectangular' || plotShape === 'Square') {
        if (plotLength !== undefined && plotWidth !== undefined && ['Feet', 'Metres'].includes(String(dimensionUnit)) && ['Square Feet', 'Square Metres'].includes(String(areaUnit))) {
            const squareMetres = plotLength * plotWidth * (dimensionUnit === 'Feet' ? 0.09290304 : 1);
            totalPlotArea = squareMetres * (areaUnit === 'Square Feet' ? 10.763910416709722 : 1);
            const suppliedArea = source.totalPlotArea === '' || source.totalPlotArea == null ? undefined : Number(source.totalPlotArea);
            if (suppliedArea !== undefined && (!Number.isFinite(suppliedArea) || Math.abs(suppliedArea - totalPlotArea) > Math.max(0.01, totalPlotArea * 1e-6))) {
                fields.totalPlotArea = 'Area does not match the calculated dimensions';
            }
        }
    }
    else if (plotShape === 'Irregular') {
        totalPlotArea = parsePositive(source.totalPlotArea, 'totalPlotArea');
    }
    else if (allowIncomplete) {
        for (const [field, raw] of [['plotLength', lengthRaw], ['plotWidth', widthRaw], ['totalPlotArea', source.totalPlotArea]]) {
            if (raw !== undefined && raw !== null && raw !== '') {
                const value = Number(raw);
                if (!Number.isFinite(value) || value <= 0)
                    fields[field] = 'Enter a valid positive number';
                else if (field === 'plotLength')
                    plotLength = value;
                else if (field === 'plotWidth')
                    plotWidth = value;
                else
                    totalPlotArea = value;
            }
        }
    }
    if (totalPlotArea !== undefined && (!Number.isFinite(totalPlotArea) || totalPlotArea <= 0))
        fields.totalPlotArea = 'Enter a valid positive total plot area';
    if (Object.keys(fields).length)
        return { fields };
    const plotSizeSqFt = totalPlotArea === undefined ? undefined : totalPlotArea * (areaUnit === 'Square Metres' ? 10.763910416709722 : 1);
    return {
        fields,
        value: {
            ...(['Rectangular', 'Square', 'Irregular'].includes(String(plotShape)) ? { plotShape } : {}),
            ...(plotLength !== undefined ? { plotLength } : {}), ...(plotWidth !== undefined ? { plotWidth } : {}),
            ...(['Feet', 'Metres'].includes(String(dimensionUnit)) ? { dimensionUnit } : {}),
            ...(totalPlotArea !== undefined ? { totalPlotArea } : {}),
            ...(['Square Feet', 'Square Metres'].includes(String(areaUnit)) ? { areaUnit } : {}),
            ...(plotSizeSqFt !== undefined ? { plotSizeSqFt } : {}),
        },
    };
}
function parseCalendarDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
        return undefined;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? value : undefined;
}
function validateBudgetTimeline(input, required, allowIncomplete = false, existingCurrency) {
    const fields = {};
    const value = {};
    const budgetRaw = input.totalBudget;
    if (budgetRaw === undefined || budgetRaw === null || budgetRaw === '') {
        if (required)
            fields.totalBudget = 'Estimated project budget is required';
    }
    else {
        const amount = typeof budgetRaw === 'number' ? budgetRaw : Number(budgetRaw);
        if (!Number.isFinite(amount) || amount <= 0)
            fields.totalBudget = 'Enter a positive, finite estimated budget';
        else
            value.totalBudget = amount;
    }
    const currency = typeof input.currency === 'string' ? input.currency.trim().toUpperCase() : '';
    if (!currency && (required || value.totalBudget !== undefined))
        fields.currency = 'Select a supported currency';
    else if (currency && !supportedProjectCurrencies.includes(currency) && !(allowIncomplete && currency === existingCurrency))
        fields.currency = supportedProjectCurrencies.length ? 'Select a supported currency' : 'Currency selection is unavailable until supported currencies receive approval';
    else if (currency)
        value.currency = currency;
    const startRaw = input.expectedStartDate;
    const completionRaw = input.expectedCompletionDate;
    const hasStart = startRaw !== undefined && startRaw !== null && startRaw !== '';
    const hasCompletion = completionRaw !== undefined && completionRaw !== null && completionRaw !== '';
    const expectedStartDate = hasStart ? parseCalendarDate(startRaw) : undefined;
    const expectedCompletionDate = hasCompletion ? parseCalendarDate(completionRaw) : undefined;
    if (required && requireExpectedProjectDates) {
        if (!hasStart)
            fields.expectedStartDate = 'Expected start date is required before final submission';
        if (!hasCompletion)
            fields.expectedCompletionDate = 'Expected completion date is required before final submission';
    }
    if (hasStart && !expectedStartDate)
        fields.expectedStartDate = 'Enter a valid start date';
    if (hasCompletion && !expectedCompletionDate)
        fields.expectedCompletionDate = 'Enter a valid completion date';
    if (hasStart !== hasCompletion) {
        if (!allowIncomplete) {
            if (!hasStart)
                fields.expectedStartDate = 'Enter a start date when a completion date is provided';
            if (!hasCompletion)
                fields.expectedCompletionDate = 'Enter a completion date when a start date is provided';
        }
    }
    if (allowIncomplete && expectedStartDate && !expectedCompletionDate)
        value.expectedStartDate = expectedStartDate;
    if (allowIncomplete && expectedCompletionDate && !expectedStartDate)
        value.expectedCompletionDate = expectedCompletionDate;
    if (expectedStartDate && expectedCompletionDate) {
        const startMs = Date.parse(`${expectedStartDate}T00:00:00Z`);
        const completionMs = Date.parse(`${expectedCompletionDate}T00:00:00Z`);
        if (completionMs <= startMs)
            fields.expectedCompletionDate = 'Completion date must be later than the start date';
        else {
            value.expectedStartDate = expectedStartDate;
            value.expectedCompletionDate = expectedCompletionDate;
            value.estimatedDurationDays = (completionMs - startMs) / 86_400_000;
        }
    }
    return { value, fields };
}
const requirementTextFields = [
    'projectDescription', 'projectObjectives', 'architectureTheme', 'architecturalPreferences',
    'structuralRequirements', 'interiorDesignRequirements', 'accessibilityRequirements', 'additionalRequirementsNotes', 'targetTimeline',
];
const requirementListFields = ['roomRequirements', 'materialPreferences', 'amenities'];
function validateProjectRequirements(input, requiredFields = []) {
    const value = {};
    const fields = {};
    for (const field of requirementTextFields) {
        const raw = input[field];
        if (raw === undefined)
            continue;
        if (raw === null || raw === '') {
            value[field] = '';
            continue;
        }
        if (typeof raw !== 'string' || raw.trim().length > 5000)
            fields[field] = 'Enter text up to 5,000 characters';
        else
            value[field] = raw.trim();
    }
    for (const field of requirementListFields) {
        const raw = input[field];
        if (raw === undefined)
            continue;
        if (raw === null || raw === '') {
            value[field] = [];
            continue;
        }
        const items = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/\r?\n/) : null;
        if (!items || items.length > 50 || items.some((item) => typeof item !== 'string' || item.trim().length > 200)) {
            fields[field] = 'Enter up to 50 text items, each no longer than 200 characters';
        }
        else {
            value[field] = items.map((item) => item.trim()).filter(Boolean);
        }
    }
    if (input.numberOfFloors === '' || input.numberOfFloors === null)
        value.numberOfFloors = null;
    else if (input.numberOfFloors !== undefined) {
        const floors = Number(input.numberOfFloors);
        if (!Number.isInteger(floors) || floors < 1 || floors > 200)
            fields.numberOfFloors = 'Enter a whole number of floors between 1 and 200';
        else
            value.numberOfFloors = floors;
    }
    const conditionalFields = [
        ...(conditionalProjectRequirements[`propertyType:${String(input.propertyType || '')}`] || []),
        ...(conditionalProjectRequirements[`intendedUse:${String(input.intendedUse || '')}`] || []),
    ];
    for (const field of [...new Set([...requiredFields, ...conditionalFields])]) {
        const raw = input[field];
        if (field === 'numberOfFloors') {
            const floors = raw === '' || raw == null ? NaN : Number(raw);
            if (!Number.isInteger(floors) || floors < 1 || floors > 200)
                fields[field] = 'Enter a whole number of floors between 1 and 200 before feasibility submission';
        }
        else if (requirementListFields.includes(field)) {
            const items = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/\r?\n/) : [];
            if (!items.some((item) => typeof item === 'string' && item.trim()))
                fields[field] = 'This project requirement is required before feasibility submission';
        }
        else if (field === 'projectRequirementDocuments') {
            if (!Array.isArray(raw) || raw.length === 0)
                fields[field] = 'A supporting document is required before feasibility submission';
        }
        else if (typeof raw !== 'string' || !raw.trim()) {
            fields[field] = 'This project requirement is required before feasibility submission';
        }
    }
    return { value, fields };
}
function validateProjectBrief(input, allowIncomplete, existingCurrency) {
    const fields = {};
    const value = {};
    if (input.category !== undefined) {
        if ((input.category === '' || input.category == null) && allowIncomplete)
            value.category = null;
        else if (!PROJECT_CATEGORIES.includes(input.category))
            fields.category = 'Select a supported project category';
        else
            value.category = input.category;
    }
    if (input.existingConstructionDetails !== undefined) {
        if (typeof input.existingConstructionDetails !== 'string')
            fields.existingConstructionDetails = 'Enter existing construction details as text';
        else
            value.existingConstructionDetails = input.existingConstructionDetails.trim();
    }
    if (input.name !== undefined || !allowIncomplete) {
        if (typeof input.name !== 'string' || !input.name.trim()) {
            if (!allowIncomplete)
                fields.name = 'Project name is required';
            else
                value.name = '';
        }
        else
            value.name = input.name.trim();
    }
    if (input.propertyType !== undefined || !allowIncomplete) {
        if ((input.propertyType === '' || input.propertyType == null) && allowIncomplete)
            value.propertyType = null;
        else if (!PROPERTY_TYPES.includes(input.propertyType))
            fields.propertyType = 'Select a supported property type';
        else
            value.propertyType = input.propertyType;
    }
    if (input.intendedUse !== undefined || !allowIncomplete) {
        if ((input.intendedUse === '' || input.intendedUse == null) && allowIncomplete)
            value.intendedUse = null;
        else if (!INTENDED_USES.includes(input.intendedUse))
            fields.intendedUse = 'Select a supported intended use';
        else
            value.intendedUse = input.intendedUse;
    }
    if (input.ownershipType !== undefined || !allowIncomplete) {
        if ((input.ownershipType === '' || input.ownershipType == null) && allowIncomplete)
            value.ownershipType = null;
        else if (!OWNERSHIP_TYPES.includes(input.ownershipType))
            fields.ownershipType = 'Select a supported ownership type';
        else
            value.ownershipType = input.ownershipType;
    }
    const addressResult = validateProjectAddress(input.address, allowIncomplete);
    Object.assign(fields, addressResult.fields);
    if (addressResult.address && (input.address !== undefined || !allowIncomplete)) {
        value.address = addressResult.address;
        value.location = formatProjectAddress(addressResult.address);
    }
    const plotResult = validatePlotInformation(input, allowIncomplete);
    Object.assign(fields, plotResult.fields);
    if (plotResult.value)
        Object.assign(value, plotResult.value);
    const budgetResult = validateBudgetTimeline(input, !allowIncomplete, allowIncomplete, existingCurrency);
    Object.assign(fields, budgetResult.fields);
    Object.assign(value, budgetResult.value);
    const requirementsResult = validateProjectRequirements(input);
    Object.assign(fields, requirementsResult.fields);
    Object.assign(value, requirementsResult.value);
    if (Object.keys(fields).length)
        return { value: {}, fields };
    return { value, fields };
}
function snapshotProjectBrief(project) {
    const fields = [
        'name', 'category', 'existingConstructionDetails', 'address', 'location', 'propertyType', 'intendedUse', 'ownershipType', 'plotShape', 'plotLength', 'plotWidth',
        'dimensionUnit', 'totalPlotArea', 'areaUnit', 'plotSizeSqFt', 'totalBudget', 'currency', 'expectedStartDate',
        'expectedCompletionDate', 'estimatedDurationDays', 'projectDescription', 'projectObjectives', 'numberOfFloors',
        'architectureTheme', 'architecturalPreferences', 'structuralRequirements', 'roomRequirements', 'materialPreferences',
        'amenities', 'interiorDesignRequirements', 'accessibilityRequirements', 'additionalRequirementsNotes',
        'targetTimeline',
    ];
    return Object.fromEntries(fields.map((field) => [field, project[field]]));
}
const protectedCustomerProjectFields = [
    '_id', 'id', 'ownerId', 'status', 'currentPhase', 'scopeApproved', 'scopeApprovalStatus', 'scopeVersion',
    'ownershipVerificationStatus', 'titleEvidenceVerified', 'coOwners', 'ownershipDocuments', 'projectRequirementDocuments',
    'approvedBaseCost', 'feasibilityStatus', 'feasibilityReviewerId', 'feasibilityRemarks', 'feasibilityConditions',
    'feasibilityHistory', 'feasibilityReviewedRequirementsVersion', 'submissionStatus', 'submittedRequirementsVersion', 'submittedAt', 'submittedBy',
    'requirementsVersion', 'requirementsHistory', 'scopeVersions', 'progressionHolds', 'notifications', 'activityLog',
    'projectDetailRevisionRequests', 'idempotencyKey', 'idempotencyPayloadHash', 'estimatedDurationDays',
];
const acceptedCustomerProjectFields = new Set([
    'name', 'category', 'existingConstructionDetails', 'propertyType', 'intendedUse', 'ownershipType', 'address', 'plotShape', 'plotLength', 'plotWidth', 'dimensionUnit',
    'totalPlotArea', 'areaUnit', 'plotSizeSqFt', 'totalBudget', 'currency', 'expectedStartDate', 'expectedCompletionDate',
    'projectDescription', 'projectObjectives', 'numberOfFloors', 'architectureTheme', 'architecturalPreferences', 'structuralRequirements',
    'roomRequirements', 'materialPreferences', 'amenities', 'interiorDesignRequirements', 'accessibilityRequirements', 'additionalRequirementsNotes',
    'reason', 'impact', 'scopeVersion', 'revisionReason', 'revisionImpact',
]);
function validateNoProtectedFields(input) {
    const errors = Object.fromEntries(protectedCustomerProjectFields.filter((field) => Object.hasOwn(input, field)).map((field) => [field, 'This field is managed by the system and cannot be submitted by a customer.']));
    for (const field of Object.keys(input))
        if (!acceptedCustomerProjectFields.has(field) && !Object.hasOwn(errors, field))
            errors[field] = 'This field is not accepted by the project brief API.';
    return errors;
}
function rejectUnexpectedPayloadFields(input, allowed) {
    return Object.fromEntries(Object.keys(input || {}).filter((field) => !allowed.includes(field)).map((field) => [field, 'This field is not accepted for this action.']));
}
function requirementSnapshot(project) {
    return {
        ...snapshotProjectBrief(project),
        projectRequirementDocuments: (project.projectRequirementDocuments || []).map((doc) => ({ id: doc.id, category: doc.category, filename: doc.filename, sizeBytes: doc.sizeBytes, version: doc.version, requirementsVersion: doc.requirementsVersion })),
        ...Object.fromEntries([
            ...requirementTextFields, ...requirementListFields, 'numberOfFloors',
        ].map((field) => [field, project[field]])),
    };
}
function scopeSnapshot(project, status, actorId, timestamp) {
    return {
        id: randomUUID(), scopeVersion: project.scopeVersion, requirementsVersion: project.requirementsVersion,
        brief: requirementSnapshot(project), feasibilityStatus: project.feasibilityStatus,
        feasibilityRemarks: project.feasibilityRemarks,
        feasibilityConditions: project.feasibilityConditions,
        feasibilityReviewedRequirementsVersion: project.feasibilityReviewedRequirementsVersion,
        ownershipVerificationStatus: project.ownershipVerificationStatus,
        ownershipDocuments: (project.ownershipDocuments || []).map((document) => ({ id: document.id, documentType: document.documentType, filename: document.filename, version: document.version, verificationStatus: document.verificationStatus, reviewerRemarks: document.reviewerRemarks, reviewedBy: document.reviewedBy, reviewedAt: document.reviewedAt, coOwnerId: document.coOwnerId })),
        coOwners: (project.coOwners || []).map((owner) => ({ id: owner.id, fullName: owner.fullName, authorizationStatus: owner.authorizationStatus, reviewerRemarks: owner.reviewerRemarks, authorizationHistory: owner.authorizationHistory })),
        status, approvedBy: actorId, approvedAt: timestamp,
    };
}
function appendRequirementsVersion(project, actorId, action, previousValue) {
    const timestamp = new Date();
    project.requirementsVersion = Math.max(1, Number(project.requirementsVersion) || 1) + 1;
    project.requirementsHistory ||= [];
    project.requirementsHistory.push({
        version: project.requirementsVersion,
        action,
        actorId,
        timestamp,
        ...(previousValue ? { previousValue } : {}),
        value: requirementSnapshot(project),
    });
}
function nextScopeVersion(version) {
    const match = /^v?(\d+)\.(\d+)$/.exec(version || '');
    return match ? `v${match[1]}.${Number(match[2]) + 1}` : 'v1.1';
}
async function createCustomerProject(ownerId, key, payloadHash, values) {
    const project = new CustomerProject({
        ownerId,
        idempotencyKey: key,
        idempotencyPayloadHash: payloadHash,
        ...values,
        status: 'draft',
        submissionStatus: 'draft',
        currentPhase: 'onboarding',
        scopeApproved: false,
        scopeApprovalStatus: 'pending',
        scopeVersion: 'v1.0',
        requirementsVersion: 1,
        titleEvidenceVerified: false,
        ownershipVerificationStatus: 'Not Submitted',
        ownershipDocuments: [],
        coOwners: [],
        architects: [], contractors: [], drawings: [], rfis: [], boq: [], variationOrders: [], permits: [],
        materialRequisitions: [], milestones: [], dailyLogs: [], inspections: [], roomSpecs: [], paymentMilestones: [],
        completionVerified: false, handoverAccepted: false, warranties: [],
        activityLog: [{
                id: randomUUID(), action: 'Project draft created',
                description: 'A customer project draft was created.', actorId: ownerId, timestamp: new Date(),
            }],
    });
    project.activityLog[0].projectId = project._id.toString();
    await project.save();
    return project;
}
// GET /api/v1/customer/projects - List projects for customer
customerRouter.get('/projects', async (_req, res) => {
    try {
        const userId = res.locals.subject;
        const projects = await getCustomerProjects(userId);
        res.json({ status: 'success', data: await Promise.all(projects.map(toCustomerProjectResponseWithHistoryActors)) });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch customer projects';
        res.status(500).json({ error: msg });
    }
});
// GET /api/v1/customer/financial-summary - Totals based on saved invoices and reconciled transactions.
customerRouter.get('/financial-summary', async (_req, res) => {
    try {
        const userId = res.locals.subject;
        const projects = await getCustomerProjects(userId);
        const paidByCurrency = new Map();
        const outstandingByCurrency = new Map();
        const add = (totals, currency, amount) => {
            totals.set(currency, (totals.get(currency) || 0) + amount);
        };
        const reconciledAmount = (records = []) => {
            const seen = new Set();
            return records.reduce((sum, record) => {
                if (!['confirmed', 'reconciled'].includes(String(record.status || '').toLowerCase()) || !record.confirmedAt || !record.reconciledAt)
                    return sum;
                if (record.id && seen.has(record.id))
                    return sum;
                if (record.id)
                    seen.add(record.id);
                const amount = Number(record.amount);
                return sum + (Number.isFinite(amount) && amount > 0 ? amount : 0);
            }, 0);
        };
        for (const project of projects) {
            for (const invoice of project.paymentMilestones || []) {
                if (['cancelled', 'void'].includes(String(invoice.status || '').toLowerCase()))
                    continue;
                const invoiceAmount = Number(invoice.amount);
                if (!Number.isFinite(invoiceAmount) || invoiceAmount < 0)
                    continue;
                const currency = invoice.currency || project.currency || 'USD';
                const payments = reconciledAmount(invoice.payments);
                const refunds = reconciledAmount(invoice.refunds);
                const credits = reconciledAmount(invoice.credits);
                add(paidByCurrency, currency, Math.max(0, payments - refunds));
                add(outstandingByCurrency, currency, Math.max(0, invoiceAmount - payments + refunds - credits));
            }
        }
        res.json({
            status: 'success',
            data: {
                paidByCurrency: [...paidByCurrency].map(([currency, amount]) => ({ currency, amount })),
                outstandingByCurrency: [...outstandingByCurrency].map(([currency, amount]) => ({ currency, amount })),
            },
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch financial summary';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/customer/projects - Create a new project
customerRouter.post('/projects', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const idempotencyKey = req.get('Idempotency-Key')?.trim();
        if (!idempotencyKey || !/^[a-zA-Z0-9._:-]{16,128}$/.test(idempotencyKey)) {
            res.status(400).json({ error: 'A valid Idempotency-Key header is required' });
            return;
        }
        const protectedFields = validateNoProtectedFields(req.body || {});
        const { value: projectPayload, fields } = validateProjectBrief(req.body || {}, false);
        if (Object.keys(fields).length || Object.keys(protectedFields).length) {
            res.status(400).json({ error: 'Please correct the project fields.', fields: { ...fields, ...protectedFields } });
            return;
        }
        const payloadHash = createHash('sha256').update(JSON.stringify(projectPayload)).digest('hex');
        const existingProject = await CustomerProject.findOne({ ownerId: userId, idempotencyKey })
            .select('+idempotencyPayloadHash');
        if (existingProject) {
            if (existingProject.idempotencyPayloadHash !== payloadHash) {
                res.status(409).json({ error: 'This idempotency key was already used with different project details.' });
                return;
            }
            res.status(200).json({ status: 'success', data: toCustomerProjectResponse(existingProject) });
            return;
        }
        const newProject = await createCustomerProject(userId, idempotencyKey, payloadHash, projectPayload);
        res.status(201).json({ status: 'success', data: toCustomerProjectResponse(newProject) });
    }
    catch (err) {
        if (err && typeof err === 'object' && 'code' in err && err.code === 11000) {
            const userId = res.locals.subject;
            const idempotencyKey = req.get('Idempotency-Key')?.trim();
            const project = idempotencyKey
                ? await CustomerProject.findOne({ ownerId: userId, idempotencyKey }).select('+idempotencyPayloadHash')
                : null;
            if (project) {
                const { value: normalizedPayload } = validateProjectBrief(req.body || {}, false);
                const payloadHash = createHash('sha256').update(JSON.stringify(normalizedPayload)).digest('hex');
                if (project.idempotencyPayloadHash === payloadHash) {
                    res.status(200).json({ status: 'success', data: toCustomerProjectResponse(project) });
                }
                else {
                    res.status(409).json({ error: 'This idempotency key was already used with different project details.' });
                }
                return;
            }
        }
        const msg = err instanceof Error ? err.message : 'Failed to create project';
        res.status(500).json({ error: msg });
    }
});
// GET /api/v1/customer/projects/:id - Get project details
customerRouter.get('/projects/:id', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        res.json({ status: 'success', data: await toCustomerProjectResponseWithHistoryActors(project) });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch project';
        res.status(500).json({ error: msg });
    }
});
// Customer project identity and address can be edited only before scope approval.
customerRouter.patch('/projects/:id/details', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        if (project.scopeApproved || project.scopeApprovalStatus === 'approved' || project.currentPhase !== 'onboarding' || ['completed', 'cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold'].includes(String(project.status || '').toLowerCase())) {
            res.status(409).json({ error: 'Project details can only be changed before scope approval. Request a project revision for later changes.' });
            return;
        }
        const protectedFields = validateNoProtectedFields(req.body || {});
        const { value, fields } = validateProjectBrief(req.body || {}, true, project.currency);
        if (project.ownershipType === 'Joint Ownership' && value.ownershipType !== undefined && value.ownershipType !== 'Joint Ownership')
            fields.ownershipType = 'Joint Ownership authorization cannot be bypassed by changing the ownership type.';
        if (Object.keys(fields).length || Object.keys(protectedFields).length) {
            res.status(400).json({ error: 'Please correct the project details.', fields: { ...fields, ...protectedFields } });
            return;
        }
        const previousValue = snapshotProjectBrief(project);
        Object.assign(project, value);
        const updatedValue = snapshotProjectBrief(project);
        if (JSON.stringify(previousValue) !== JSON.stringify(updatedValue)) {
            appendRequirementsVersion(project, userId, 'brief_updated', previousValue);
            if (project.submissionStatus === 'reviewed' || project.feasibilityStatus) {
                project.submissionStatus = 'changes_requested';
                project.feasibilityStatus = 'not_reviewed';
                project.feasibilityConditions = [];
                project.notifications ||= [];
                if (project.feasibilityReviewerId)
                    project.notifications.push({ id: randomUUID(), type: 'requirements_version_changed', message: `Customer updated requirements to version ${project.requirementsVersion}; feasibility must be reviewed again.`, recipientId: project.feasibilityReviewerId, createdAt: new Date(), readAt: null });
            }
            project.activityLog ||= [];
            project.activityLog.push({
                id: randomUUID(),
                projectId: project._id.toString(),
                action: 'Project details updated',
                description: 'Project requirements or details were updated.',
                previousValue,
                updatedValue,
                actorId: userId,
                timestamp: new Date(),
            });
            if (project.status !== 'draft')
                await synchronizeProgressionHolds(project, userId);
        }
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update project details';
        res.status(500).json({ error: msg });
    }
});
customerRouter.post('/projects/:id/details/revision-requests', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        if (!project.scopeApproved && project.scopeApprovalStatus !== 'approved') {
            res.status(409).json({ error: 'Use Edit Project Details before scope approval.' });
            return;
        }
        if (typeof req.body?.reason !== 'string' || req.body.reason.trim().length < 10) {
            res.status(400).json({ error: 'Explain why this revision is needed (at least 10 characters).', fields: { reason: 'A revision reason is required' } });
            return;
        }
        if (typeof req.body?.impact !== 'string' || req.body.impact.trim().length < 10) {
            res.status(400).json({ error: 'Describe the expected project, cost, or schedule impact.', fields: { impact: 'An impact summary is required' } });
            return;
        }
        if (req.body?.scopeVersion !== project.scopeVersion) {
            res.status(409).json({ error: 'The scope changed. Refresh before requesting a revision.', code: 'STALE_SCOPE_VERSION' });
            return;
        }
        if ((project.projectDetailRevisionRequests || []).some((item) => item.status === 'pending')) {
            res.status(409).json({ error: 'A project revision is already awaiting review.' });
            return;
        }
        const changesInput = (req.body.changes && typeof req.body.changes === 'object') ? req.body.changes : req.body;
        const protectedFields = validateNoProtectedFields(changesInput);
        const { value: changes, fields } = validateProjectBrief(changesInput, true, project.currency);
        if (Object.keys(fields).length || Object.keys(protectedFields).length || !Object.keys(changes).length) {
            res.status(400).json({ error: 'Please correct the proposed project revision.', fields: { ...fields, ...protectedFields, ...(!Object.keys(changes).length ? { changes: 'At least one proposed change is required' } : {}) } });
            return;
        }
        const revisionRequest = { id: randomUUID(), status: 'pending', changes, previousValue: snapshotProjectBrief(project), reason: req.body.reason.trim(), impact: req.body.impact.trim(), baseScopeVersion: project.scopeVersion, proposedRequirementsVersion: Math.max(1, Number(project.requirementsVersion) || 1) + 1, requestedBy: userId, requestedAt: new Date() };
        project.projectDetailRevisionRequests ||= [];
        project.projectDetailRevisionRequests.push(revisionRequest);
        project.scopeVersions ||= [];
        project.scopeVersions.push({ id: randomUUID(), revisionRequestId: revisionRequest.id, scopeVersion: project.scopeVersion, requirementsVersion: project.requirementsVersion + 1, changes, status: 'revision_pending', reason: revisionRequest.reason, impact: revisionRequest.impact, requestedBy: userId, requestedAt: revisionRequest.requestedAt });
        project.notifications ||= [];
        if (project.feasibilityReviewerId)
            project.notifications.push({ id: randomUUID(), type: 'project_revision_requested', message: `A project requirements revision ${revisionRequest.id} is awaiting authorized review.`, recipientId: project.feasibilityReviewerId, createdAt: revisionRequest.requestedAt, readAt: null });
        else
            project.notifications.push({ id: randomUUID(), type: 'project_revision_requested', message: `A project requirements revision ${revisionRequest.id} is awaiting administrator review.`, recipientRole: 'admin', createdAt: revisionRequest.requestedAt, readAt: null });
        project.activityLog.push({
            id: randomUUID(), projectId: project._id.toString(), action: 'Project detail revision requested',
            description: `The customer requested a project revision. Reason: ${revisionRequest.reason}. Impact: ${revisionRequest.impact}.`,
            actorId: userId, timestamp: new Date(),
        });
        await project.save();
        res.status(201).json({ status: 'success', data: { requestId: revisionRequest.id, project: toCustomerProjectResponse(project) } });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to request project detail revision';
        res.status(500).json({ error: msg });
    }
});
// GET /api/v1/customer/approvals - Return only customer-actionable approvals
// from the authenticated customer's saved project records.
customerRouter.get('/approvals', async (_req, res) => {
    try {
        const userId = res.locals.subject;
        const projects = await getCustomerProjects(userId);
        const approvals = [];
        const isStatus = (status, ...allowed) => allowed.includes(String(status || '').toLowerCase());
        for (const project of projects) {
            const projectId = project._id.toString();
            const projectName = project.name;
            const projectStatus = String(project.status || '').toLowerCase();
            if (['draft', 'completed', 'cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold'].includes(projectStatus)) {
                continue;
            }
            const scopeStatus = project.scopeApprovalStatus || (project.scopeApproved ? 'approved' : 'pending');
            if (!project.scopeApproved && isStatus(scopeStatus, 'pending')) {
                approvals.push({ id: `${projectId}:scope`, projectId, projectName, approvalType: 'Project Scope', status: scopeStatus, detail: project.scopeVersion, targetTab: 'requirements' });
            }
            const contractStatus = project.contractApprovalStatus || 'pending';
            if (project.selectedContractorId && !project.contractSigned && isStatus(contractStatus, 'pending')) {
                approvals.push({ id: `${projectId}:contract`, projectId, projectName, approvalType: 'Contract Signature', status: contractStatus, detail: project.contractors?.find((contractor) => contractor.id === project.selectedContractorId)?.name || 'Selected contractor agreement', targetTab: 'plans' });
            }
            for (const drawing of project.drawings || []) {
                if (isStatus(drawing.status, 'pending', 'under_review')) {
                    approvals.push({ id: `${projectId}:drawing:${drawing.id}`, projectId, projectName, approvalType: 'Drawing Review', status: drawing.status, detail: `${drawing.title} · ${drawing.version}`, targetTab: 'plans', approvalId: drawing.id });
                }
            }
            for (const variation of project.variationOrders || []) {
                if (isStatus(variation.status, 'pending')) {
                    approvals.push({ id: `${projectId}:variation:${variation.id}`, projectId, projectName, approvalType: 'Variation Order', status: variation.status, detail: variation.title, targetTab: 'plans', approvalId: variation.id });
                }
            }
            for (const material of project.materialRequisitions || []) {
                if (isStatus(material.status, 'requested', 'pending')) {
                    approvals.push({ id: `${projectId}:material:${material.id}`, projectId, projectName, approvalType: 'Material Requisition', status: material.status, detail: material.itemName, targetTab: 'approvals_module', approvalId: material.id });
                }
            }
            for (const room of project.roomSpecs || []) {
                if (isStatus(room.status, 'draft', 'pending')) {
                    approvals.push({ id: `${projectId}:room:${room.id}`, projectId, projectName, approvalType: 'Room Specification', status: room.status, detail: room.roomName, targetTab: 'interior', approvalId: room.id });
                }
            }
        }
        res.json({ status: 'success', data: approvals });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch pending approvals';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/customer/projects/:id/scope-approve (M02)
customerRouter.post('/projects/:id/scope-approve', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const unexpectedFields = rejectUnexpectedPayloadFields(req.body || {}, ['scopeVersion']);
        if (Object.keys(unexpectedFields).length) {
            res.status(400).json({ error: 'Scope approval accepts only the current scope version.', fields: unexpectedFields });
            return;
        }
        if (typeof req.body?.scopeVersion !== 'string' || req.body.scopeVersion !== project.scopeVersion) {
            res.status(409).json({ error: 'The scope version changed. Refresh the project and review the current version before approving.', code: 'STALE_SCOPE_VERSION' });
            return;
        }
        if (project.scopeApproved || project.scopeApprovalStatus === 'approved') {
            res.status(409).json({ error: 'This scope version has already been approved.' });
            return;
        }
        if (!['active', 'in_progress'].includes(String(project.status || '').toLowerCase())) {
            res.status(409).json({ error: 'A draft or inactive project cannot approve scope.' });
            return;
        }
        const brief = { ...snapshotProjectBrief(project), projectRequirementDocuments: project.projectRequirementDocuments || [] };
        const { fields: briefFields } = validateProjectBrief(brief, false);
        Object.assign(briefFields, validateProjectRequirements(brief, requiredFeasibilityRequirementFields).fields);
        if (Object.keys(briefFields).length) {
            res.status(409).json({ error: 'The current scope is incomplete and cannot be approved.', fields: briefFields });
            return;
        }
        const readinessHolds = await synchronizeProgressionHolds(project, userId);
        const authorizationBlocker = projectProgressionBlockers(project);
        if (authorizationBlocker) {
            res.status(409).json({ error: authorizationBlocker, code: 'PROJECT_PROGRESSION_BLOCKED', holds: readinessHolds });
            return;
        }
        const approvedAt = new Date();
        const activity = { id: randomUUID(), projectId: project._id.toString(), action: 'Scope approved', description: `Scope ${project.scopeVersion} was approved.`, actorId: userId, timestamp: approvedAt };
        const snapshot = scopeSnapshot(project, 'approved', userId, approvedAt);
        const session = await mongoose.startSession();
        let updated = null;
        try {
            await session.withTransaction(async () => {
                const interiorScope = await InteriorScopeModel.findOne({ tenantId: 'default-tenant', projectId: project._id.toString(), scopeVersion: req.body.scopeVersion }).session(session);
                if (interiorScope?.interiorIncluded) {
                    if (interiorScope.scopeVersion !== req.body.scopeVersion || interiorScope.status === 'approved' || !Array.isArray(interiorScope.mandatoryInstallationRequirements) || interiorScope.mandatoryInstallationRequirements.length === 0) {
                        throw new Error('Interior scope cannot be approved without explicit mandatory installation requirements authored for this exact project scope version.');
                    }
                    const requirementIds = interiorScope.mandatoryInstallationRequirements.map((item) => item.requirementId).filter(Boolean);
                    if (requirementIds.length !== interiorScope.mandatoryInstallationRequirements.length || new Set(requirementIds).size !== requirementIds.length || interiorScope.mandatoryInstallationRequirements.some((item) => !item.predecessorWorkPackageIds?.length || !item.installationWorkPackageIds?.length || !item.requiredInspectionTypes?.length || !item.requiredDocumentTypes?.length)) {
                        throw new Error('Interior scope contains incomplete mandatory installation, predecessor, inspection or completion-document requirements.');
                    }
                    const mappedPackageIds = [...new Set(interiorScope.mandatoryInstallationRequirements.flatMap((item) => [...item.predecessorWorkPackageIds, ...item.installationWorkPackageIds]))];
                    const mappedPackages = await WorkPackageModel.find({ tenantId: 'default-tenant', projectId: project._id.toString(), _id: { $in: mappedPackageIds } }).session(session);
                    if (mappedPackages.length !== mappedPackageIds.length || interiorScope.mandatoryInstallationRequirements.some((item) => [...item.predecessorWorkPackageIds, ...item.installationWorkPackageIds].some((id) => !Number.isSafeInteger(item.workPackageVersions?.[id]) || mappedPackages.find((wp) => wp._id.toString() === id)?.packageVersion !== item.workPackageVersions[id]))) {
                        throw new Error('A mandatory predecessor is missing or changed since the interior scope was authored. Update and resubmit the scope.');
                    }
                    const scopeUpdated = await InteriorScopeModel.findOneAndUpdate({ _id: interiorScope._id, tenantId: 'default-tenant', projectId: project._id.toString(), scopeVersion: req.body.scopeVersion, status: 'draft' }, { $set: { status: 'approved', approvedByUserId: userId, approvedAt }, $push: { approvalHistory: { scopeVersion: req.body.scopeVersion, actorId: userId, approvedAt, requirements: interiorScope.mandatoryInstallationRequirements } } }, { returnDocument: 'after', session, runValidators: true });
                    if (!scopeUpdated)
                        throw new Error('Interior scope changed during project scope approval. Refresh and retry.');
                }
                updated = await CustomerProject.findOneAndUpdate({ _id: project._id, ownerId: userId, scopeVersion: req.body.scopeVersion, ...interiorAcceptanceRevisionCondition(project.interiorAcceptanceRevision), scopeApproved: { $ne: true } }, { $set: { scopeApproved: true, scopeApprovalStatus: 'approved', currentPhase: 'design' }, $inc: { interiorAcceptanceRevision: 1 }, $push: { scopeVersions: snapshot, activityLog: activity, notifications: { id: randomUUID(), type: 'scope_approved', message: `Scope ${project.scopeVersion} was approved by the customer.`, ...(project.selectedArchitectId || project.feasibilityReviewerId ? { recipientId: project.selectedArchitectId || project.feasibilityReviewerId } : { recipientRole: 'admin' }), createdAt: approvedAt, readAt: null } } }, { returnDocument: 'after', runValidators: true, session });
                if (!updated)
                    throw new Error('The scope changed or was approved by another request. Refresh before continuing.');
            });
        }
        finally {
            await session.endSession();
        }
        if (!updated) {
            res.status(409).json({ error: 'The scope changed or was approved by another request. Refresh before continuing.', code: 'STALE_SCOPE_VERSION' });
            return;
        }
        res.json({ status: 'success', message: 'Project scope version approved successfully', data: toCustomerProjectResponse(updated) });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to approve scope';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/customer/projects/:id/select-architect (M03)
customerRouter.post('/projects/:id/select-architect', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const { architectId } = req.body || {};
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const readinessHolds = await synchronizeProgressionHolds(project, userId);
        if (!project.scopeApproved || projectProgressionBlockers(project, true)) {
            res.status(409).json({ error: projectProgressionBlockers(project, true) || 'Project scope must be approved before architect selection.', code: 'PROJECT_PROGRESSION_BLOCKED', holds: readinessHolds });
            return;
        }
        // Verify canonical mutual engagement acceptance
        const { ProjectEngagementModel } = await import('../../architect-selection/infrastructure/models/ProjectEngagementModel.js');
        const confirmedEngagement = await ProjectEngagementModel.findOne({
            projectId: req.params.id,
            customerUserId: userId,
            $or: [{ architectUserId: architectId }, { engagementCode: architectId }],
            status: 'active',
        });
        if (!confirmedEngagement) {
            res.status(409).json({
                error: 'Direct architect assignment is prohibited. Architect selection requires mutual engagement acceptance of a valid proposal version.',
                code: 'MUTUAL_ACCEPTANCE_REQUIRED',
            });
            return;
        }
        project.architects = (project.architects || []).map((a) => ({
            ...a,
            status: a.id === confirmedEngagement.architectUserId ? 'accepted' : 'rejected',
        }));
        project.selectedArchitectId = confirmedEngagement.architectUserId;
        project.currentPhase = 'design';
        appendProjectActivity(project, userId, 'Architect engagement verified', `Mutual engagement ${confirmedEngagement.engagementCode} confirmed for architect.`);
        await project.save();
        res.json({ status: 'success', message: 'Architect engagement verified and confirmed', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to select architect';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/customer/projects/:id/select-contractor (M04)
customerRouter.post('/projects/:id/select-contractor', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const { contractorId } = req.body || {};
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const readinessHolds = await synchronizeProgressionHolds(project, userId);
        const authorizationBlocker = projectProgressionBlockers(project, true);
        if (authorizationBlocker) {
            res.status(409).json({ error: authorizationBlocker, code: 'PROJECT_PROGRESSION_BLOCKED', holds: readinessHolds });
            return;
        }
        // Verify canonical mutual engagement acceptance for contractor
        const { ContractorProjectEngagementModel } = await import('../../contractor-selection/infrastructure/models/ContractorProjectEngagementModel.js');
        const confirmedEngagement = await ContractorProjectEngagementModel.findOne({
            projectId: req.params.id,
            customerUserId: userId,
            $or: [{ contractorUserId: contractorId }, { engagementCode: contractorId }],
            status: 'active',
        });
        if (!confirmedEngagement) {
            res.status(409).json({
                error: 'Direct contractor appointment is prohibited. Contractor selection requires mutual engagement acceptance of a valid proposal version.',
                code: 'MUTUAL_ACCEPTANCE_REQUIRED',
            });
            return;
        }
        project.contractors = (project.contractors || []).map((c) => ({
            ...c,
            status: c.id === confirmedEngagement.contractorUserId ? 'selected' : 'rejected',
        }));
        project.selectedContractorId = confirmedEngagement.contractorUserId;
        project.contractApprovalStatus = 'pending';
        project.currentPhase = 'contracting';
        appendProjectActivity(project, userId, 'Contractor engagement verified', `Mutual engagement ${confirmedEngagement.engagementCode} confirmed for contractor.`);
        await project.save();
        res.json({ status: 'success', message: 'Contractor engagement verified and confirmed', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to select contractor';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/customer/projects/:id/approve-drawing (M05)
customerRouter.post('/projects/:id/approve-drawing', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const { drawingId } = req.body;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        if (await rejectIfProjectNotReady(project, userId, res))
            return;
        project.drawings = project.drawings.map((d) => d.id === drawingId ? { ...d, status: 'approved' } : d);
        const drawing = project.drawings.find((item) => item.id === drawingId);
        appendProjectActivity(project, userId, 'Drawing approved', `${drawing?.title || 'A drawing'} was approved.`);
        await project.save();
        res.json({ status: 'success', message: 'Drawing revision approved', data: project });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to approve drawing';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/customer/projects/:id/request-drawing-revision (M05)
customerRouter.post('/projects/:id/request-drawing-revision', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const { drawingId, notes } = req.body;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        project.drawings = project.drawings.map((d) => d.id === drawingId ? { ...d, status: 'under_review', version: `${d.version}-rev` } : d);
        if (notes) {
            project.rfis.push({
                id: `rfi-rev-${Date.now()}`,
                subject: `Drawing Revision Requested for ${drawingId}`,
                question: notes,
                status: 'open',
                date: new Date().toISOString().split('T')[0],
            });
        }
        appendProjectActivity(project, userId, 'Drawing revision requested', `A revision was requested for drawing ${drawingId}.`);
        await project.save();
        res.json({ status: 'success', message: 'Drawing revision request submitted to architect', data: project });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to request drawing revision';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/customer/projects/:id/submit-rfi (M05)
customerRouter.post('/projects/:id/submit-rfi', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const { subject, question } = req.body;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const newRfi = {
            id: `rfi-${Date.now()}`,
            subject,
            question,
            status: 'open',
            date: new Date().toISOString().split('T')[0],
        };
        project.rfis.push(newRfi);
        appendProjectActivity(project, userId, 'RFI submitted', `Request for information submitted: ${subject}.`);
        await project.save();
        res.status(201).json({ status: 'success', message: 'RFI submitted successfully', data: project });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to submit RFI';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/customer/projects/:id/sign-contract (M06)
customerRouter.post('/projects/:id/sign-contract', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const readinessHolds = await synchronizeProgressionHolds(project, userId);
        const authorizationBlocker = projectProgressionBlockers(project, true);
        if (authorizationBlocker) {
            res.status(409).json({ error: authorizationBlocker, code: 'PROJECT_PROGRESSION_BLOCKED', holds: readinessHolds });
            return;
        }
        project.contractSigned = true;
        project.contractApprovalStatus = 'approved';
        project.contractSignedAt = new Date().toISOString();
        const selectedContractor = project.contractors?.find((contractor) => contractor.id === project.selectedContractorId);
        if (selectedContractor && Number.isFinite(Number(selectedContractor.amount))) {
            project.approvedBaseCost = Number(selectedContractor.amount);
        }
        project.currentPhase = 'approvals';
        appendProjectActivity(project, userId, 'Contract signed', 'The project contract was signed.');
        await project.save();
        res.json({ status: 'success', message: 'Contract digitally executed and approved', data: project });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to sign contract';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/customer/projects/:id/approve-variation (M06)
customerRouter.post('/projects/:id/approve-variation', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const { variationId, status } = req.body;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        if ((status || 'approved') === 'approved' && await rejectIfProjectNotReady(project, userId, res))
            return;
        project.variationOrders = project.variationOrders.map((vo) => vo.id === variationId ? { ...vo, status: status || 'approved' } : vo);
        const variation = project.variationOrders.find((item) => item.id === variationId);
        appendProjectActivity(project, userId, 'Variation order updated', `${variation?.title || 'A variation order'} was ${variation?.status || status || 'approved'}.`);
        await project.save();
        res.json({ status: 'success', message: `Variation order ${status || 'approved'}`, data: project });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to process variation order';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/customer/projects/:id/approve-material (M08)
customerRouter.post('/projects/:id/approve-material', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const { requisitionId } = req.body;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        if (await rejectIfProjectNotReady(project, userId, res))
            return;
        project.materialRequisitions = project.materialRequisitions.map((m) => m.id === requisitionId ? { ...m, status: 'approved' } : m);
        const material = project.materialRequisitions.find((item) => item.id === requisitionId);
        appendProjectActivity(project, userId, 'Material requisition approved', `${material?.itemName || 'A material requisition'} was approved.`);
        await project.save();
        res.json({ status: 'success', message: 'Material requisition budget approved', data: project });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to approve material requisition';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/customer/projects/:id/approve-room-spec (M11)
customerRouter.post('/projects/:id/approve-room-spec', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const { roomId } = req.body;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        if (await rejectIfProjectNotReady(project, userId, res))
            return;
        project.roomSpecs = project.roomSpecs.map((r) => r.id === roomId ? { ...r, status: 'approved' } : r);
        const room = project.roomSpecs.find((item) => item.id === roomId);
        appendProjectActivity(project, userId, 'Room specification approved', `${room?.roomName || 'A room specification'} was approved.`);
        await project.save();
        res.json({ status: 'success', message: 'Interior room specification approved', data: project });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to approve room spec';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/customer/projects/:id/pay-milestone (M12)
customerRouter.post('/projects/:id/pay-milestone', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const { milestoneId } = req.body;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        if (await rejectIfProjectNotReady(project, userId, res))
            return;
        const invoice = project.paymentMilestones.find((p) => p.id === milestoneId);
        if (!invoice) {
            res.status(404).json({ error: 'Invoice not found' });
            return;
        }
        res.status(503).json({ error: 'Payment processing is unavailable. An invoice is marked paid only after provider confirmation and reconciliation.' });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to process payment';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/customer/projects/:id/dispute-invoice (M12)
customerRouter.post('/projects/:id/dispute-invoice', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const { milestoneId, reason } = req.body;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        project.paymentMilestones = project.paymentMilestones.map((p) => p.id === milestoneId ? { ...p, status: 'pending' } : p);
        project.rfis.push({
            id: `rfi-dispute-${Date.now()}`,
            subject: `Invoice Billing Dispute for ${milestoneId}`,
            question: reason || 'Billing dispute raised by property owner.',
            status: 'open',
            date: new Date().toISOString().split('T')[0],
        });
        appendProjectActivity(project, userId, 'Invoice disputed', `Payment milestone ${milestoneId} was disputed.`);
        await project.save();
        res.json({ status: 'success', message: 'Invoice dispute submitted to finance team', data: project });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to dispute invoice';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/customer/projects/:id/accept-handover (M13)
customerRouter.post('/projects/:id/accept-handover', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const readinessHolds = await synchronizeProgressionHolds(project, userId);
        const authorizationBlocker = projectProgressionBlockers(project, true);
        if (authorizationBlocker) {
            res.status(409).json({ error: authorizationBlocker, code: 'PROJECT_PROGRESSION_BLOCKED', holds: readinessHolds });
            return;
        }
        project.completionVerified = true;
        project.handoverAccepted = true;
        project.status = 'completed';
        project.currentPhase = 'handover';
        appendProjectActivity(project, userId, 'Handover accepted', 'Project completion and handover were confirmed.');
        await project.save();
        res.json({ status: 'success', message: 'Turnkey handover formally accepted & warranty registered', data: project });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to accept handover';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/customer/projects/:id/warranty-claim (M13)
customerRouter.post('/projects/:id/warranty-claim', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const { assetName, description } = req.body;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const newClaim = {
            id: `war-${Date.now()}`,
            assetName,
            provider: project.contractors?.find((c) => c.status === 'selected')?.name || '',
            validUntil: '2036-12-31',
            coverageDetails: description || 'Defect claim submitted by property owner.',
            status: 'claim_pending',
        };
        project.warranties.push(newClaim);
        appendProjectActivity(project, userId, 'Warranty claim submitted', `Warranty claim submitted for ${assetName}.`);
        await project.save();
        res.status(201).json({ status: 'success', message: 'Warranty claim submitted successfully', data: project });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to submit warranty claim';
        res.status(500).json({ error: msg });
    }
});
customerRouter.get('/ownership-document-config', (_req, res) => {
    res.json({ status: 'success', data: { documentTypes: ownershipDocumentTypes.filter((type) => type !== CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE), coOwnerAuthorizationDocumentType: CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE, maxFileSizeBytes: config.OWNERSHIP_MAX_FILE_SIZE_BYTES, maxFilesPerUpload: ownershipMaxFilesPerUpload, extensions: ownershipSupportedFileExtensions } });
});
customerRouter.get('/projects/:projectId/ownership-documents', async (req, res) => {
    try {
        const project = await CustomerProject.findOne({ _id: req.params.projectId, ownerId: res.locals.subject });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const documents = (project.ownershipDocuments || []).map((document) => {
            const safeDocument = { ...document };
            delete safeDocument.storageRef;
            delete safeDocument.uploadRequestId;
            delete safeDocument.uploadPayloadHash;
            return safeDocument;
        });
        res.json({ status: 'success', data: documents });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Could not load ownership documents' });
    }
});
const ownershipMultipartParser = express.raw({ type: 'multipart/form-data', limit: config.OWNERSHIP_MAX_FILE_SIZE_BYTES * ownershipMaxFilesPerUpload + 256 * 1024 });
const ownershipUploadBodyParser = (req, res, next) => {
    ownershipMultipartParser(req, res, (error) => {
        if (!error) {
            next();
            return;
        }
        if (error && typeof error === 'object' && 'type' in error && error.type === 'entity.too.large') {
            res.status(413).json({ error: `The upload request is too large. Upload no more than ${ownershipMaxFilesPerUpload} files, each within the configured per-file size limit.` });
            return;
        }
        next(error);
    });
};
customerRouter.post('/projects/:projectId/ownership-documents', ownershipUploadBodyParser, async (req, res) => {
    const storedRefs = [];
    const uploadRequestId = req.get('Idempotency-Key')?.trim();
    let uploadPayloadHash = '';
    try {
        const project = await CustomerProject.findOne({ _id: req.params.projectId, ownerId: res.locals.subject });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        if (project.scopeApproved || project.scopeApprovalStatus === 'approved' || ['completed', 'cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold'].includes(String(project.status || '').toLowerCase())) {
            res.status(409).json({ error: 'Ownership evidence can only be submitted or replaced before scope approval.' });
            return;
        }
        const { files, fields } = parseOwnershipMultipart(req.body, req.get('Content-Type'));
        if (!files.length || files.length > ownershipMaxFilesPerUpload) {
            res.status(400).json({ error: `Upload between one and ${ownershipMaxFilesPerUpload} ownership documents` });
            return;
        }
        const documentType = fields.documentType?.trim();
        if (!documentType || !ownershipSupportedDocumentTypes.includes(documentType)) {
            res.status(400).json({ error: 'Select a supported ownership document type', fields: { documentType: 'Document type is required' } });
            return;
        }
        const replaceDocumentId = fields.replaceDocumentId?.trim();
        const coOwnerId = fields.coOwnerId?.trim();
        if (!uploadRequestId || !/^[a-zA-Z0-9._:-]{16,128}$/.test(uploadRequestId)) {
            res.status(400).json({ error: 'A valid Idempotency-Key header is required' });
            return;
        }
        const coOwner = coOwnerId ? (project.coOwners || []).find((owner) => owner.id === coOwnerId) : undefined;
        if (coOwnerId && !coOwner) {
            res.status(404).json({ error: 'Co-owner was not found for this project' });
            return;
        }
        if (coOwnerId && documentType !== CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE) {
            res.status(400).json({ error: `Co-owner evidence must use ${CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE}.` });
            return;
        }
        if (!coOwnerId && documentType === CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE) {
            res.status(400).json({ error: 'Select the co-owner for this authorization document.' });
            return;
        }
        if (replaceDocumentId && files.length !== 1) {
            res.status(400).json({ error: 'Replace or resubmit one document at a time' });
            return;
        }
        const oldDocuments = project.ownershipDocuments || [];
        const replaceTarget = replaceDocumentId
            ? oldDocuments.find((document) => document.id === replaceDocumentId && document.verificationStatus !== 'Superseded' && document.coOwnerId === coOwnerId)
            : undefined;
        for (const file of files) {
            const fileError = validateOwnershipFile(file, config.OWNERSHIP_MAX_FILE_SIZE_BYTES);
            if (fileError) {
                res.status(400).json({ error: fileError });
                return;
            }
        }
        const safeFilenames = files.map((file) => file.filename.replaceAll('\\', '/').split('/').pop()?.replace(/^\.+/, '').trim() || '');
        if (safeFilenames.some((filename) => !filename)) {
            res.status(400).json({ error: 'An uploaded filename is invalid' });
            return;
        }
        uploadPayloadHash = createHash('sha256').update(JSON.stringify({
            documentType,
            replaceDocumentId: replaceDocumentId || null,
            coOwnerId: coOwnerId || null,
            files: files.map((file, index) => ({
                filename: safeFilenames[index],
                mimeType: file.mimeType,
                contentHash: createHash('sha256').update(file.bytes).digest('hex'),
            })),
        })).digest('hex');
        const previousUpload = oldDocuments.filter((document) => document.uploadRequestId === uploadRequestId);
        if (previousUpload.length) {
            if (previousUpload.length !== files.length || previousUpload.some((document) => document.uploadPayloadHash !== uploadPayloadHash)) {
                res.status(409).json({ error: 'This idempotency key was already used with different ownership evidence.' });
                return;
            }
            res.status(200).json({ status: 'success', data: toCustomerProjectResponse(project) });
            return;
        }
        if (replaceDocumentId && (!replaceTarget || replaceTarget.documentType !== documentType)) {
            res.status(404).json({ error: 'The document to replace was not found for this project' });
            return;
        }
        const uploadedAt = new Date();
        const replacingRejected = replaceTarget?.verificationStatus === 'Rejected';
        const newDocuments = [];
        for (const [index, file] of files.entries()) {
            const documentId = randomUUID();
            const safeFilename = safeFilenames[index];
            const groupId = replaceTarget?.groupId ? String(replaceTarget.groupId) : randomUUID();
            const groupVersions = oldDocuments.filter((document) => document.groupId === groupId);
            const version = groupVersions.reduce((highest, document) => Math.max(highest, Number(document.version) || 0), 0) + 1;
            const storageRef = await storeOwnershipFile(file.bytes, documentId, { projectId: project._id.toString(), customerId: project.ownerId, documentId, version, ...(coOwnerId ? { coOwnerId } : {}) });
            storedRefs.push(storageRef);
            newDocuments.push({
                id: documentId, groupId, projectId: project._id.toString(), customerId: project.ownerId, ...(coOwnerId ? { coOwnerId } : {}),
                documentType, filename: safeFilename, extension: `.${safeFilename.split('.').pop()?.toLowerCase()}`,
                mimeType: file.mimeType, sizeBytes: file.bytes.length, storageRef, version,
                uploadRequestId, uploadPayloadHash,
                uploadedAt, uploadedBy: res.locals.subject, verificationStatus: 'Pending Verification',
                reviewerRemarks: '', verificationHistory: [],
            });
            if (replaceTarget)
                replaceTarget.verificationStatus = 'Superseded';
        }
        if (coOwner) {
            coOwner.authorizationStatus = 'Pending Verification';
            coOwner.reviewerRemarks = '';
            coOwner.updatedAt = uploadedAt;
            coOwner.authorizationDocuments = [...(Array.isArray(coOwner.authorizationDocuments) ? coOwner.authorizationDocuments : []), ...newDocuments.map((document) => document.id)];
            coOwner.authorizationHistory = [...(Array.isArray(coOwner.authorizationHistory) ? coOwner.authorizationHistory : []), { status: 'Pending Verification', actorId: res.locals.subject, timestamp: uploadedAt, documentIds: newDocuments.map((document) => document.id) }];
            project.coOwners = project.coOwners || [];
            project.markModified('coOwners');
        }
        project.ownershipDocuments = [...oldDocuments, ...newDocuments];
        if (!coOwner) {
            project.ownershipVerificationStatus = 'Pending Verification';
            project.titleEvidenceVerified = false;
        }
        project.markModified('ownershipDocuments');
        project.activityLog ||= [];
        for (const document of newDocuments) {
            const documentSubject = coOwner ? 'Co-owner authorization' : 'Ownership evidence';
            project.activityLog.push({
                id: randomUUID(), projectId: project._id.toString(), documentId: String(document.id),
                documentType: String(document.documentType), filename: String(document.filename), version: Number(document.version),
                verificationStatus: 'Pending Verification',
                action: replacingRejected ? `${documentSubject} resubmitted` : replaceTarget ? `${documentSubject} replaced` : `${documentSubject} uploaded`,
                description: `${coOwner ? `${String(coOwner.fullName)}: ` : ''}Document ${String(document.id)} — ${String(document.documentType)}: ${String(document.filename)}, version ${String(document.version)}, status Pending Verification.`,
                actorId: res.locals.subject, timestamp: uploadedAt,
            });
        }
        await synchronizeProgressionHolds(project, String(res.locals.subject));
        await project.save();
        res.status(201).json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        if (uploadRequestId && uploadPayloadHash) {
            try {
                const committedProject = await CustomerProject.findOne({ _id: req.params.projectId, ownerId: res.locals.subject });
                const committedUpload = (committedProject?.ownershipDocuments || []).filter((document) => document.uploadRequestId === uploadRequestId);
                if (committedUpload.length) {
                    const samePayload = committedUpload.length === committedUpload.filter((document) => document.uploadPayloadHash === uploadPayloadHash).length;
                    if (!samePayload) {
                        await Promise.allSettled(storedRefs.map((storageRef) => deleteOwnershipFile(storageRef)));
                        res.status(409).json({ error: 'This idempotency key was already used with different ownership evidence.' });
                        return;
                    }
                    const committedRefs = new Set(committedUpload.map((document) => document.storageRef));
                    await Promise.allSettled(storedRefs.filter((storageRef) => !committedRefs.has(storageRef)).map((storageRef) => deleteOwnershipFile(storageRef)));
                    res.status(200).json({ status: 'success', data: toCustomerProjectResponse(committedProject) });
                    return;
                }
            }
            catch {
                // Preserve the original failure response if the idempotency recovery read fails.
            }
        }
        await Promise.allSettled(storedRefs.map((storageRef) => deleteOwnershipFile(storageRef)));
        res.status(500).json({ error: err instanceof Error ? err.message : 'Ownership document upload failed' });
    }
});
customerRouter.get('/projects/:projectId/ownership-documents/:documentId/content', async (req, res) => {
    try {
        const project = res.locals.role === 'admin'
            ? await CustomerProject.findById(req.params.projectId)
            : await CustomerProject.findOne({ _id: req.params.projectId, ownerId: res.locals.subject });
        const document = project?.ownershipDocuments?.find((entry) => entry.id === req.params.documentId);
        if (!project || !document || typeof document.storageRef !== 'string') {
            res.status(404).json({ error: 'Ownership document not found' });
            return;
        }
        const filename = String(document.filename || 'ownership-document').replace(/[\\/\r\n"\u0000-\u001f]/g, '_');
        const view = req.query.view === 'true' || req.query.view === '1';
        const inlineTypes = new Set(['application/pdf', 'image/jpeg', 'image/png']);
        const mimeType = String(document.mimeType || 'application/octet-stream');
        res.setHeader('Content-Type', view && inlineTypes.has(mimeType) ? mimeType : 'application/octet-stream');
        res.setHeader('Content-Disposition', `${view ? 'inline' : 'attachment'}; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
        res.setHeader('Cache-Control', 'private, no-store');
        await streamOwnershipFile(document.storageRef, (stream) => stream.pipe(res), (error) => {
            if (!res.headersSent)
                res.status(404).json({ error: 'Ownership file is unavailable' });
            else
                res.destroy(error);
        });
    }
    catch (err) {
        res.status(404).json({ error: err instanceof Error ? err.message : 'Ownership document not found' });
    }
});
customerRouter.post('/projects/:projectId/requirement-documents', ownershipMultipartParser, async (req, res) => {
    const storedRefs = [];
    try {
        const project = await CustomerProject.findOne({ _id: req.params.projectId, ownerId: res.locals.subject });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        if (project.scopeApproved || project.scopeApprovalStatus === 'approved') {
            res.status(409).json({ error: 'Supporting documents for an approved scope must be submitted through the project revision workflow.' });
            return;
        }
        const { files, fields } = parseOwnershipMultipart(req.body, req.get('Content-Type'));
        if (!files.length || files.length > ownershipMaxFilesPerUpload) {
            res.status(400).json({ error: `Upload between one and ${ownershipMaxFilesPerUpload} supporting documents` });
            return;
        }
        const category = typeof fields.category === 'string' ? fields.category.trim() : '';
        if (!['Architecture', 'Structural', 'Amenities', 'Timeline', 'Other'].includes(category)) {
            res.status(400).json({ error: 'Select a supported supporting document category', fields: { category: 'Document category is required' } });
            return;
        }
        for (const file of files) {
            const validation = validateOwnershipFile(file, config.OWNERSHIP_MAX_FILE_SIZE_BYTES);
            if (validation) {
                res.status(400).json({ error: validation });
                return;
            }
        }
        const docs = project.projectRequirementDocuments || [];
        const uploadedAt = new Date();
        const groupId = fields.groupId || randomUUID();
        const version = docs.filter((doc) => doc.groupId === groupId).reduce((max, doc) => Math.max(max, Number(doc.version) || 0), 0) + 1;
        const safeFilenames = files.map((file) => file.filename.replaceAll('\\', '/').split('/').pop()?.replace(/^\.+/, '').trim() || '');
        if (safeFilenames.some((filename) => !filename)) {
            res.status(400).json({ error: 'An uploaded filename is invalid' });
            return;
        }
        const added = [];
        for (const [index, file] of files.entries()) {
            const documentId = randomUUID();
            const safeFilename = safeFilenames[index];
            const storageRef = await storeOwnershipFile(file.bytes, documentId, { projectId: project._id.toString(), customerId: project.ownerId, documentId, version, purpose: 'project-requirement' });
            storedRefs.push(storageRef);
            added.push({ id: documentId, groupId, projectId: project._id.toString(), customerId: project.ownerId, category, filename: safeFilename, mimeType: file.mimeType, sizeBytes: file.bytes.length, storageRef, version, requirementsVersion: project.requirementsVersion + 1, uploadedAt, uploadedBy: String(res.locals.subject), status: 'saved' });
        }
        project.projectRequirementDocuments = [...docs, ...added];
        project.markModified('projectRequirementDocuments');
        appendRequirementsVersion(project, String(res.locals.subject), 'supporting_document_added');
        for (const doc of added)
            project.activityLog.push({ id: randomUUID(), projectId: project._id.toString(), action: 'Project requirement document uploaded', description: `${String(doc.category)} supporting document ${String(doc.filename)} version ${String(doc.version)} was saved.`, actorId: String(res.locals.subject), timestamp: uploadedAt });
        await project.save();
        res.status(201).json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        await Promise.allSettled(storedRefs.map((ref) => deleteOwnershipFile(ref)));
        res.status(500).json({ error: err instanceof Error ? err.message : 'Supporting document upload failed' });
    }
});
// GET /api/v1/customer/admin-dashboard-stats (M02 Dashboard)
customerRouter.get('/admin-dashboard-stats', authenticate, requireRole('admin'), async (_req, res) => {
    try {
        const [totalCustomers, totalArchitects, totalContractors, totalSuppliers, approvalAssistants, interiorDesigners, activeProjects, pendingVerifications, recentUsers, projectStatusDist, recentActivity,] = await Promise.all([
            User.countDocuments({ role: 'client' }),
            User.countDocuments({ role: 'architect' }),
            User.countDocuments({ role: 'contractor' }),
            User.countDocuments({ role: 'supplier' }),
            User.countDocuments({ role: 'government_assistant' }),
            User.countDocuments({ role: 'interior_designer' }),
            CustomerProject.countDocuments({ status: { $in: ['active', 'in_progress'] } }),
            User.countDocuments({ isVerified: false }),
            User.find().sort({ createdAt: -1 }).limit(5).select('name email role createdAt'),
            CustomerProject.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
            CustomerProject.aggregate([
                { $unwind: '$activityLog' },
                { $sort: { 'activityLog.timestamp': -1 } },
                { $limit: 10 },
                { $project: { _id: 0, action: '$activityLog.action', description: '$activityLog.description', timestamp: '$activityLog.timestamp', actorId: '$activityLog.actorId' } }
            ]).catch(() => []),
        ]);
        res.json({
            status: 'success',
            data: {
                totalCustomers,
                totalArchitects,
                totalContractors,
                totalSuppliers,
                approvalAssistants,
                interiorDesigners,
                activeProjects,
                pendingVerifications,
                recentUsers,
                projectStatusDist,
                recentActivity,
            },
        });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load admin dashboard stats' });
    }
});
// GET /api/v1/customer/audit-trail (S02)
customerRouter.get('/audit-trail', async (_req, res) => {
    try {
        const userId = res.locals.subject;
        const projects = await getCustomerProjects(userId);
        const persistedActivities = new Map();
        for (const project of projects) {
            for (const activity of project.activityLog || []) {
                if (!activity?.id || !activity.timestamp || !activity.action || !activity.description)
                    continue;
                const timestamp = new Date(activity.timestamp);
                if (Number.isNaN(timestamp.getTime()))
                    continue;
                const key = `${project._id}:${activity.id}`;
                if (persistedActivities.has(key))
                    continue;
                persistedActivities.set(key, {
                    id: activity.id,
                    projectId: activity.projectId || project._id.toString(),
                    ...(activity.documentId ? { documentId: activity.documentId } : {}),
                    ...(activity.documentType ? { documentType: activity.documentType } : {}),
                    ...(activity.filename ? { filename: activity.filename } : {}),
                    ...(activity.version !== undefined ? { version: activity.version } : {}),
                    ...(activity.verificationStatus ? { verificationStatus: activity.verificationStatus } : {}),
                    ...(activity.milestoneId ? { milestoneId: activity.milestoneId } : {}),
                    projectName: project.name,
                    action: activity.action,
                    description: activity.description,
                    ...(activity.previousValue !== undefined ? { previousValue: activity.previousValue } : {}),
                    ...(activity.updatedValue !== undefined ? { updatedValue: activity.updatedValue } : {}),
                    ...(activity.actorId ? { actorId: activity.actorId } : {}),
                    timestamp,
                });
            }
        }
        const activities = [...persistedActivities.values()]
            .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
        res.json({ status: 'success', data: activities });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch audit trail';
        res.status(500).json({ error: msg });
    }
});
// GET /api/v1/customer/notifications (S04)
customerRouter.get('/notifications', async (_req, res) => {
    try {
        const filter = res.locals.role === 'admin'
            ? { notifications: { $elemMatch: { $or: [{ recipientId: String(res.locals.subject) }, { recipientRole: 'admin' }] } } }
            : { ownerId: res.locals.subject };
        const projects = await CustomerProject.find(filter).select('_id name notifications');
        const notifications = projects.flatMap((project) => (project.notifications || [])
            .filter((notification) => res.locals.role === 'admin'
            ? notification.recipientId === String(res.locals.subject) || notification.recipientRole === 'admin'
            : !notification.recipientRole && (!notification.recipientId || notification.recipientId === String(res.locals.subject)))
            .map((notification) => ({ ...notification, projectId: project._id.toString(), projectName: project.name, createdAt: notification.createdAt })))
            .sort((left, right) => Date.parse(String(right.createdAt || '')) - Date.parse(String(left.createdAt || '')));
        res.json({ status: 'success', data: notifications });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch notifications';
        res.status(500).json({ error: msg });
    }
});
