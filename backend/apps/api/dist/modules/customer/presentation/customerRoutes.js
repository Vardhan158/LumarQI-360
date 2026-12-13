import express, { Router } from 'express';
import mongoose from 'mongoose';
import { createHash, randomUUID } from 'node:crypto';
import { conditionalProjectRequirements, conditionalProjectRequirementVisibility, config, ownershipDocumentTypes, projectPrimaryCurrency, projectRequirementsApprovalReference, requiredFeasibilityRequirementFields, requireExpectedProjectDates, supportedProjectCurrencies, } from '../../../config.js';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { User } from '../../auth/index.js';
import { ArchitectProfileModel } from '../../onboarding/index.js';
import { InteriorScopeModel } from '../../interior-design/index.js';
import { WorkPackageModel } from '../../construction-execution/index.js';
import { appendProjectActivity, appendRequirementsVersion, coOwnerEditingBlocker, createCustomerProject, getCustomerProjects, nextScopeVersion, ownershipAuthorizationBlockers, ownershipSupportedDocumentTypes, projectProgressionBlockers, rejectIfProjectNotReady, rejectUnexpectedPayloadFields, requirementSnapshot, scopeSnapshot, snapshotProjectBrief, synchronizeProgressionHolds, toCustomerProjectResponse, validateCoOwnerInput, validateNoProtectedFields, validateProjectBrief, validateProjectRequirements, } from '../infrastructure/briefHelpers.js';
import { CustomerProject, interiorAcceptanceRevisionCondition, } from '../infrastructure/models/CustomerProject.js';
import { parseOwnershipMultipart, validateOwnershipFile } from '../domain/ownershipDocuments.js';
import { CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE, INTENDED_USES, OWNERSHIP_TYPES, PROPERTY_TYPES, } from '../domain/projectCategories.js';
import { deleteOwnershipFile, storeOwnershipFile, streamOwnershipFile, } from '../infrastructure/ownershipStorage.js';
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
            const certified = project.inspections.some((inspection) => inspection.milestoneId === milestone.id &&
                inspection.status === 'passed' &&
                Boolean(inspection.certifiedAt));
            if (!certified) {
                res
                    .status(409)
                    .json({ error: 'Milestone requires a passed quality certification before completion' });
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
        if (previousValue.status === updatedValue.status &&
            previousValue.progressPercent === updatedValue.progressPercent) {
            res.json({
                status: 'success',
                data: { milestone, activity: null },
                message: 'Milestone values are unchanged',
            });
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
        res.json({
            status: 'success',
            data: { milestone, activity: project.activityLog[project.activityLog.length - 1] },
        });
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
            res.status(409).json({
                error: 'This revision is based on an older scope version and must be resubmitted against the current version.',
            });
            return;
        }
        if (status === 'approved') {
            const storedChanges = request.changes;
            const changes = storedChanges ||
                Object.fromEntries(Object.entries({
                    name: request.name,
                    propertyType: request.propertyType,
                    intendedUse: request.intendedUse,
                    ownershipType: request.ownershipType,
                    address: request.address,
                    ...(request.plotInfo || {}),
                }).filter(([, value]) => value !== undefined));
            if (!Object.keys(changes).length) {
                res.status(409).json({ error: 'The stored revision request has no applicable change set.' });
                return;
            }
            if (project.ownershipType === 'Joint Ownership' &&
                changes.ownershipType !== undefined &&
                changes.ownershipType !== 'Joint Ownership') {
                res.status(409).json({
                    error: 'Joint ownership authorization cannot be bypassed by changing the ownership type.',
                });
                return;
            }
            const proposedOwnershipType = (changes.ownershipType ||
                project.ownershipType);
            const ownerBlocker = ownershipAuthorizationBlockers(project, proposedOwnershipType);
            if (ownerBlocker) {
                res.status(409).json({ error: ownerBlocker });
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
            project.scopeVersions ||= [];
            project.scopeVersions.push({
                id: randomUUID(),
                scopeVersion: project.scopeVersion,
                requirementsVersion: project.requirementsVersion,
                brief: requirementSnapshot(project),
                status: 'revision_pending',
                requestedBy: request.requestedBy,
                requestedAt: request.requestedAt,
                reason: request.reason,
                impact: request.impact,
            });
        }
        request.status = status;
        request.reviewRemarks = typeof req.body?.remarks === 'string' ? req.body.remarks.trim() : '';
        project.notifications ||= [];
        project.notifications.push({
            id: randomUUID(),
            type: `project_revision_${status}`,
            message: `Your project revision request was ${status}${request.reviewRemarks ? `: ${request.reviewRemarks}` : '.'}`,
            recipientId: project.ownerId,
            createdAt: new Date(),
            readAt: null,
        });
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
            id: randomUUID(),
            projectId: project._id.toString(),
            action: `Project detail revision ${status}`,
            description: `A customer project detail revision request was ${status}.`,
            actorId: res.locals.subject,
            timestamp: new Date(),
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
        const projects = await CustomerProject.find({
            'ownershipDocuments.verificationStatus': 'Pending Verification',
        }).sort({ updatedAt: -1 });
        const queue = projects.flatMap((project) => (project.ownershipDocuments || [])
            .filter((document) => document.verificationStatus === 'Pending Verification')
            .map((document) => ({
            projectId: project._id.toString(),
            projectName: project.name,
            customerId: project.ownerId,
            ...(document.coOwnerId
                ? {
                    coOwnerId: document.coOwnerId,
                    coOwnerName: (project.coOwners || []).find((owner) => owner.id === document.coOwnerId)?.fullName || 'Co-owner',
                }
                : {}),
            document: Object.fromEntries(Object.entries(document).filter(([key]) => key !== 'storageRef')),
        })));
        res.json({ status: 'success', data: queue });
    }
    catch (err) {
        res.status(500).json({
            error: err instanceof Error ? err.message : 'Could not load ownership review queue',
        });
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
            res.status(400).json({
                error: 'A rejection reason is required',
                fields: { remarks: 'Enter the reason for rejection' },
            });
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
        const history = Array.isArray(document.verificationHistory)
            ? [...document.verificationHistory]
            : [];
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
            if (ownerDocuments.some((entry) => entry.verificationStatus === 'Pending Verification')) {
                owner.authorizationStatus = 'Pending Verification';
            }
            else if (ownerDocuments.some((entry) => entry.verificationStatus === 'Rejected')) {
                owner.authorizationStatus = 'Rejected';
            }
            else if (ownerDocuments.length &&
                ownerDocuments.every((entry) => entry.verificationStatus === 'Verified')) {
                owner.authorizationStatus = 'Verified';
            }
            else {
                owner.authorizationStatus = 'Not Submitted';
            }
            owner.reviewerRemarks = remarks;
            owner.authorizationHistory = [
                ...(Array.isArray(owner.authorizationHistory)
                    ? owner.authorizationHistory
                    : []),
                { status: decision, remarks, documentId: document.id, actorId: res.locals.subject, timestamp },
            ];
            project.coOwners = project.coOwners || [];
            project.markModified('coOwners');
        }
        else {
            const currentDocuments = documents.filter((entry) => !entry.coOwnerId && entry.verificationStatus !== 'Superseded');
            if (currentDocuments.some((entry) => entry.verificationStatus === 'Pending Verification')) {
                project.ownershipVerificationStatus = 'Pending Verification';
            }
            else if (currentDocuments.some((entry) => entry.verificationStatus === 'Rejected')) {
                project.ownershipVerificationStatus = 'Rejected';
            }
            else if (currentDocuments.length &&
                currentDocuments.every((entry) => entry.verificationStatus === 'Verified')) {
                project.ownershipVerificationStatus = 'Verified';
            }
            else {
                project.ownershipVerificationStatus = 'Not Submitted';
            }
            project.titleEvidenceVerified = project.ownershipVerificationStatus === 'Verified';
        }
        project.activityLog ||= [];
        project.activityLog.push({
            id: randomUUID(),
            projectId: project._id.toString(),
            action: `${document.coOwnerId ? 'Co-owner authorization' : 'Ownership evidence'} ${decision.toLowerCase()}`,
            description: `${document.coOwnerId ? `Co-owner ${(project.coOwners || []).find((entry) => entry.id === document.coOwnerId)?.fullName || document.coOwnerId} ` : ''}evidence ${String(document.filename)} was marked ${decision}${remarks ? `: ${remarks}` : ''}.`,
            previousValue: previousStatus,
            updatedValue: document.coOwnerId
                ? (project.coOwners || []).find((entry) => entry.id === document.coOwnerId)?.authorizationStatus
                : project.ownershipVerificationStatus,
            actorId: res.locals.subject,
            timestamp,
        });
        await synchronizeProgressionHolds(project, String(res.locals.subject));
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res.status(500).json({
            error: err instanceof Error ? err.message : 'Could not record ownership review',
        });
    }
});
customerRouter.get('/feasibility-reviews', authenticate, requireRole('admin', 'architect'), async (_req, res) => {
    try {
        const role = res.locals.role;
        const reviewable = {
            $or: [
                { submissionStatus: { $in: ['submitted', 'under_review'] } },
                { 'feasibilityConditions.status': 'pending_verification' },
            ],
        };
        const filter = role === 'architect'
            ? { ...reviewable, feasibilityReviewerId: String(res.locals.subject) }
            : reviewable;
        const projects = await CustomerProject.find(filter).sort({ submittedAt: 1 });
        res.json({ status: 'success', data: projects.map(toCustomerProjectResponse) });
    }
    catch (err) {
        res
            .status(500)
            .json({ error: err instanceof Error ? err.message : 'Failed to load feasibility reviews' });
    }
});
customerRouter.get('/feasibility-reviewers', authenticate, requireRole('admin'), async (_req, res) => {
    try {
        const candidates = await User.find({
            role: 'architect',
            status: 'active',
            emailVerified: true,
        })
            .select('_id name email')
            .sort({ name: 1 });
        const ids = candidates.map((u) => u._id.toString());
        const profiles = await ArchitectProfileModel.find({ userId: { $in: ids } }).select('userId credentialStatus');
        const profileByUserId = new Map(profiles.map((p) => [p.userId, p.credentialStatus]));
        const reviewers = candidates.filter((u) => {
            const cred = profileByUserId.get(u._id.toString());
            return !cred || cred === 'verified';
        });
        res.json({
            status: 'success',
            data: reviewers.map((reviewer) => ({
                id: reviewer._id.toString(),
                name: reviewer.name,
                email: reviewer.email,
            })),
        });
    }
    catch (err) {
        res
            .status(500)
            .json({ error: err instanceof Error ? err.message : 'Failed to load feasibility reviewers' });
    }
});
customerRouter.get('/eligible-architects', authenticate, requireRole('client', 'admin'), async (req, res) => {
    try {
        const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
        const query = {
            role: 'architect',
            status: 'active',
            emailVerified: true,
        };
        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } },
            ];
        }
        const candidates = await User.find(query)
            .select('_id name email mobileNumber status emailVerified createdAt')
            .sort({ name: 1 });
        const ids = candidates.map((u) => u._id.toString());
        const profiles = await ArchitectProfileModel.find({ userId: { $in: ids } }).select('userId credentialStatus');
        const profileByUserId = new Map(profiles.map((p) => [p.userId, p.credentialStatus]));
        const reviewers = candidates.filter((u) => {
            const cred = profileByUserId.get(u._id.toString());
            return !cred || cred === 'verified';
        });
        res.json({
            status: 'success',
            data: reviewers.map((reviewer) => ({
                id: reviewer._id.toString(),
                name: reviewer.name,
                email: reviewer.email,
                phone: reviewer.mobileNumber,
                status: reviewer.status,
                isVerified: reviewer.emailVerified,
                createdAt: reviewer.createdAt,
            })),
        });
    }
    catch (err) {
        res
            .status(500)
            .json({ error: err instanceof Error ? err.message : 'Failed to load eligible architects' });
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
        res.status(500).json({
            error: err instanceof Error ? err.message : 'Failed to load eligible contractors',
        });
    }
});
customerRouter.get('/project-detail-revision-requests', authenticate, requireRole('admin'), async (_req, res) => {
    try {
        const projects = await CustomerProject.find({
            'projectDetailRevisionRequests.status': 'pending',
        }).sort({ updatedAt: 1 });
        res.json({
            status: 'success',
            data: projects.map((project) => ({
                ...toCustomerProjectResponse(project),
                pendingRevisions: (project.projectDetailRevisionRequests || []).filter((revision) => revision.status === 'pending'),
            })),
        });
    }
    catch (err) {
        res
            .status(500)
            .json({ error: err instanceof Error ? err.message : 'Failed to load project revisions' });
    }
});
// NOTE: Feasibility reviewer assignment NEVER grants Membership (project:read) or engagement access.
// Feasibility reviewers remain strictly isolated to R01 feasibility endpoints until mutually engaged via CP4.
customerRouter.post('/projects/:id/feasibility-review/assign', authenticate, requireRole('admin'), async (req, res) => {
    try {
        const { architectId } = req.body || {};
        if (typeof architectId !== 'string' || !mongoose.isValidObjectId(architectId)) {
            res.status(400).json({ error: 'Select an active architect reviewer' });
            return;
        }
        const reviewer = await User.findById(architectId).select('role status emailVerified');
        const profile = await ArchitectProfileModel.findOne({ userId: architectId }).select('credentialStatus');
        if (!reviewer ||
            reviewer.role !== 'architect' ||
            reviewer.status !== 'active' ||
            reviewer.emailVerified !== true ||
            (profile && profile.credentialStatus !== 'verified')) {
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
        project.notifications.push({
            id: randomUUID(),
            type: 'feasibility_review_assigned',
            message: 'A project brief has been assigned for feasibility review.',
            recipientId: architectId,
            createdAt: new Date(),
            readAt: null,
        });
        appendProjectActivity(project, String(res.locals.subject), 'Feasibility reviewer assigned', 'An active, verified architect was assigned to review feasibility.');
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res.status(500).json({
            error: err instanceof Error ? err.message : 'Failed to assign feasibility reviewer',
        });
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
            res
                .status(403)
                .json({ error: 'A project owner cannot review their own feasibility assessment' });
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
            res.status(409).json({
                error: 'The submitted requirements have changed. The customer must resubmit the current version.',
            });
            return;
        }
        const { outcome, remarks, conditions } = req.body || {};
        const outcomes = [
            'feasible',
            'conditionally_feasible',
            'not_feasible',
            'further_investigation_required',
            'changes_requested',
        ];
        if (!outcomes.includes(outcome)) {
            res.status(400).json({ error: 'Choose a supported feasibility outcome' });
            return;
        }
        if (outcome !== 'feasible' && (typeof remarks !== 'string' || !remarks.trim())) {
            res.status(400).json({ error: 'Reviewer remarks are required for this outcome' });
            return;
        }
        if (outcome === 'conditionally_feasible' &&
            (!Array.isArray(conditions) ||
                !conditions.length ||
                conditions.some((c) => typeof c !== 'string' || !c.trim()))) {
            res
                .status(400)
                .json({ error: 'Conditional feasibility requires one or more specific conditions' });
            return;
        }
        const normalizedConditions = outcome === 'conditionally_feasible' ? conditions.map((v) => v.trim()) : [];
        const now = new Date();
        const previousStatus = project.feasibilityStatus;
        project.feasibilityStatus = outcome;
        project.feasibilityRemarks = typeof remarks === 'string' ? remarks.trim() : '';
        project.feasibilityConditions = normalizedConditions.map((text, index) => ({
            id: randomUUID(),
            text,
            status: 'open',
            index,
        }));
        project.feasibilityReviewedRequirementsVersion = project.requirementsVersion;
        project.submissionStatus = outcome === 'changes_requested' ? 'changes_requested' : 'reviewed';
        project.feasibilityHistory ||= [];
        project.feasibilityHistory.push({
            id: randomUUID(),
            outcome,
            previousStatus,
            remarks: project.feasibilityRemarks,
            conditions: normalizedConditions,
            requirementsVersion: project.requirementsVersion,
            actorId,
            actorRole,
            timestamp: now,
        });
        project.notifications ||= [];
        project.notifications.push({
            id: randomUUID(),
            type: 'feasibility_review_decided',
            message: `Feasibility review outcome: ${outcome.replaceAll('_', ' ')}.`,
            recipientId: project.ownerId,
            createdAt: now,
            readAt: null,
        });
        appendProjectActivity(project, actorId, 'Feasibility review completed', `Requirements version ${project.requirementsVersion} was marked ${outcome.replaceAll('_', ' ')}.`);
        await synchronizeProgressionHolds(project, actorId);
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res
            .status(500)
            .json({ error: err instanceof Error ? err.message : 'Failed to save feasibility review' });
    }
});
customerRouter.post('/projects/:id/feasibility-conditions/:conditionId/submit', authenticate, requireRole('client', 'admin'), async (req, res) => {
    try {
        const evidence = typeof req.body?.evidence === 'string' ? req.body.evidence.trim() : '';
        if (evidence.length < 10 || evidence.length > 5000) {
            res
                .status(400)
                .json({ error: 'Provide a condition response between 10 and 5,000 characters.' });
            return;
        }
        const project = await CustomerProject.findOne({
            _id: req.params.id,
            ownerId: res.locals.subject,
        });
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
            res
                .status(409)
                .json({ error: 'This condition is already awaiting or has completed review.' });
            return;
        }
        const previousValue = { status: condition.status, response: condition.response };
        condition.status = 'pending_verification';
        condition.response = evidence;
        condition.submittedBy = String(res.locals.subject);
        condition.submittedAt = new Date();
        const conditionHistory = Array.isArray(condition.history)
            ? condition.history
            : [];
        conditionHistory.push({
            action: 'submitted',
            previousValue,
            updatedValue: { status: condition.status, response: evidence },
            actorId: String(res.locals.subject),
            timestamp: new Date(),
        });
        condition.history = conditionHistory;
        project.markModified('feasibilityConditions');
        appendProjectActivity(project, String(res.locals.subject), 'Feasibility condition submitted', `A response was submitted for condition: ${String(condition.text || '')}.`);
        await synchronizeProgressionHolds(project, String(res.locals.subject));
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res.status(500).json({
            error: err instanceof Error ? err.message : 'Failed to submit feasibility condition',
        });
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
            res
                .status(403)
                .json({ error: 'A project owner cannot review their own feasibility condition' });
            return;
        }
        if (res.locals.role === 'architect' &&
            project.feasibilityReviewerId !== String(res.locals.subject)) {
            res
                .status(403)
                .json({ error: 'Only the assigned architect may review feasibility conditions' });
            return;
        }
        const condition = (project.feasibilityConditions || []).find((item) => item.id === req.params.conditionId);
        if (!condition || condition.status !== 'pending_verification') {
            res
                .status(409)
                .json({ error: 'A submitted feasibility condition response is required for review' });
            return;
        }
        const previousValue = { status: condition.status, remarks: condition.remarks };
        condition.status = decision;
        condition.remarks = typeof remarks === 'string' ? remarks.trim() : '';
        condition.reviewedBy = String(res.locals.subject);
        condition.reviewedAt = new Date();
        const conditionHistory = Array.isArray(condition.history)
            ? condition.history
            : [];
        conditionHistory.push({
            action: decision,
            previousValue,
            updatedValue: { status: condition.status, remarks: condition.remarks },
            actorId: String(res.locals.subject),
            timestamp: new Date(),
        });
        condition.history = conditionHistory;
        project.markModified('feasibilityConditions');
        appendProjectActivity(project, String(res.locals.subject), 'Feasibility condition reviewed', `A feasibility condition was ${decision}.`);
        await synchronizeProgressionHolds(project, String(res.locals.subject));
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res.status(500).json({
            error: err instanceof Error ? err.message : 'Failed to review feasibility condition',
        });
    }
});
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
        if (!document ||
            document.projectId !== project._id.toString() ||
            document.customerId !== project.ownerId ||
            typeof document.storageRef !== 'string') {
            res.status(404).json({ error: 'Project or document not found' });
            return;
        }
        const filename = String(document.filename || 'project-requirement').replace(/[\r\n"\\]/g, '_');
        res.setHeader('Content-Type', String(document.mimeType || 'application/octet-stream'));
        res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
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
        res.status(404).json({
            error: err instanceof Error ? err.message : 'Supporting document not found',
        });
    }
});
customerRouter.use(authenticate, requireRole('client', 'admin'));
customerRouter.get('/project-config', (_req, res) => {
    res.json({
        status: 'success',
        data: {
            propertyTypes: PROPERTY_TYPES,
            intendedUses: INTENDED_USES,
            ownershipTypes: OWNERSHIP_TYPES,
            currencies: supportedProjectCurrencies,
            primaryCurrency: projectPrimaryCurrency,
            requireExpectedProjectDates,
            feasibilityRequiredFields: requiredFeasibilityRequirementFields,
            conditionalProjectRequirements,
            conditionalProjectRequirementVisibility,
            approvalReference: projectRequirementsApprovalReference,
        },
    });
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
        res.status(400).json({
            error: 'Please correct the project draft fields.',
            fields: { ...fields, ...protectedFields },
        });
        return;
    }
    const hash = createHash('sha256').update(JSON.stringify(value)).digest('hex');
    try {
        const existing = await CustomerProject.findOne({
            ownerId: userId,
            idempotencyKey: key,
        }).select('+idempotencyPayloadHash');
        if (existing) {
            if (existing.idempotencyPayloadHash !== hash) {
                res
                    .status(409)
                    .json({ error: 'This idempotency key was already used with different project details.' });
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
            const existing = await CustomerProject.findOne({
                ownerId: userId,
                idempotencyKey: key,
            }).select('+idempotencyPayloadHash');
            if (existing?.idempotencyPayloadHash === hash) {
                res.json({ status: 'success', data: toCustomerProjectResponse(existing) });
                return;
            }
            if (existing) {
                res
                    .status(409)
                    .json({ error: 'This idempotency key was already used with different project details.' });
                return;
            }
        }
        res
            .status(500)
            .json({ error: err instanceof Error ? err.message : 'Failed to save project draft' });
    }
});
customerRouter.patch('/projects/:id/draft', authenticate, requireRole('client', 'admin'), async (req, res) => {
    try {
        const project = await CustomerProject.findOne({
            _id: req.params.id,
            ownerId: res.locals.subject,
            status: 'draft',
            submissionStatus: 'draft',
        });
        if (!project) {
            res.status(404).json({ error: 'Editable project draft not found' });
            return;
        }
        const protectedFields = validateNoProtectedFields(req.body || {});
        const { value, fields } = validateProjectBrief(req.body || {}, true, project.currency);
        if (Object.keys(protectedFields).length || Object.keys(fields).length) {
            res.status(400).json({
                error: 'Please correct the project draft fields.',
                fields: { ...fields, ...protectedFields },
            });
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
        res
            .status(500)
            .json({ error: err instanceof Error ? err.message : 'Failed to update project draft' });
    }
});
customerRouter.post('/projects/:id/submit-feasibility', authenticate, requireRole('client', 'admin'), async (req, res) => {
    try {
        const unexpectedFields = rejectUnexpectedPayloadFields(req.body || {}, []);
        if (Object.keys(unexpectedFields).length) {
            res.status(400).json({
                error: 'Feasibility submission accepts no client-managed status fields.',
                fields: unexpectedFields,
            });
            return;
        }
        const project = await CustomerProject.findOne({
            _id: req.params.id,
            ownerId: res.locals.subject,
        });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const isInitialDraft = project.status === 'draft' && project.submissionStatus === 'draft';
        const isRequestedCorrection = project.submissionStatus === 'changes_requested';
        if (!isInitialDraft && !isRequestedCorrection) {
            res
                .status(409)
                .json({ error: 'Only an editable draft or requested correction can be submitted.' });
            return;
        }
        const brief = {
            ...snapshotProjectBrief(project),
            projectRequirementDocuments: project.projectRequirementDocuments || [],
        };
        const { fields } = validateProjectBrief(brief, false);
        const required = validateProjectRequirements(brief, requiredFeasibilityRequirementFields);
        Object.assign(fields, required.fields);
        const ownershipBlocker = ownershipAuthorizationBlockers(project);
        if (ownershipBlocker) {
            res.status(409).json({ error: ownershipBlocker, code: 'OWNERSHIP_EVIDENCE_REQUIRED' });
            return;
        }
        if (Object.keys(fields).length) {
            res.status(400).json({
                error: 'Complete the required project brief fields before submitting for feasibility review.',
                fields,
            });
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
        project.requirementsHistory.push({
            version: project.requirementsVersion,
            action: 'submitted_for_feasibility',
            actorId: String(res.locals.subject),
            timestamp: now,
            value: requirementSnapshot(project),
        });
        project.notifications ||= [];
        project.notifications.push({
            id: randomUUID(),
            type: 'feasibility_review_submitted',
            message: 'A project brief is ready for feasibility review.',
            ...(project.feasibilityReviewerId
                ? { recipientId: project.feasibilityReviewerId }
                : { recipientRole: 'admin' }),
            createdAt: now,
            readAt: null,
        });
        appendProjectActivity(project, String(res.locals.subject), 'Feasibility review requested', `Requirements version ${project.requirementsVersion} was submitted for feasibility review.`);
        await synchronizeProgressionHolds(project, String(res.locals.subject));
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res
            .status(500)
            .json({ error: err instanceof Error ? err.message : 'Failed to submit feasibility review' });
    }
});
customerRouter.post('/projects/:projectId/co-owners', async (req, res) => {
    try {
        const project = await CustomerProject.findOne({
            _id: req.params.projectId,
            ownerId: res.locals.subject,
        });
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
        Object.assign(fields, rejectUnexpectedPayloadFields(req.body || {}, [
            'fullName',
            'relationshipToProperty',
            'emailAddress',
            'mobileNumber',
            'ownershipShare',
        ]));
        if (value?.ownershipShare !== undefined) {
            const currentShare = (project.coOwners || []).reduce((sum, owner) => sum + (Number(owner.ownershipShare) || 0), 0);
            if (currentShare + Number(value.ownershipShare) > 100) {
                fields.ownershipShare = 'Combined co-owner shares cannot exceed 100 percent.';
            }
        }
        if (!value || Object.keys(fields).length) {
            res.status(400).json({ error: 'Enter valid co-owner details.', fields });
            return;
        }
        const timestamp = new Date();
        const coOwner = {
            id: randomUUID(),
            ...value,
            authorizationStatus: 'Not Submitted',
            authorizationDocuments: [],
            authorizationHistory: [],
            createdAt: timestamp,
            updatedAt: timestamp,
        };
        project.coOwners = [...(project.coOwners || []), coOwner];
        project.markModified('coOwners');
        appendProjectActivity(project, res.locals.subject, 'Co-owner added', `${String(coOwner.fullName)} was added to the project with authorization pending.`);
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
        const project = await CustomerProject.findOne({
            _id: req.params.projectId,
            ownerId: res.locals.subject,
        });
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
        Object.assign(fields, rejectUnexpectedPayloadFields(req.body || {}, [
            'fullName',
            'relationshipToProperty',
            'emailAddress',
            'mobileNumber',
            'ownershipShare',
        ]));
        if (value?.ownershipShare !== undefined) {
            const otherShare = coOwners
                .filter((entry) => entry.id !== owner.id)
                .reduce((sum, entry) => sum + (Number(entry.ownershipShare) || 0), 0);
            if (otherShare + Number(value.ownershipShare) > 100) {
                fields.ownershipShare = 'Combined co-owner shares cannot exceed 100 percent.';
            }
        }
        if (!value || Object.keys(fields).length) {
            res.status(400).json({ error: 'Enter valid co-owner details.', fields });
            return;
        }
        const changed = [
            'fullName',
            'relationshipToProperty',
            'emailAddress',
            'mobileNumber',
            'ownershipShare',
        ].some((key) => (owner[key] ?? null) !== (value[key] ?? null));
        const previousValue = Object.fromEntries(['fullName', 'relationshipToProperty', 'emailAddress', 'mobileNumber', 'ownershipShare'].map((key) => [key, owner[key] ?? null]));
        const timestamp = new Date();
        Object.assign(owner, value, { updatedAt: timestamp });
        if (changed && owner.authorizationStatus !== 'Not Submitted') {
            const priorStatus = owner.authorizationStatus;
            owner.authorizationHistory = [
                ...(Array.isArray(owner.authorizationHistory)
                    ? owner.authorizationHistory
                    : []),
                {
                    status: priorStatus,
                    reason: 'Co-owner details changed; renewed authorization required',
                    actorId: res.locals.subject,
                    timestamp,
                },
            ];
            owner.authorizationStatus = 'Not Submitted';
            owner.reviewerRemarks = '';
            for (const document of project.ownershipDocuments || []) {
                if (document.coOwnerId === owner.id && document.verificationStatus !== 'Superseded') {
                    document.verificationStatus = 'Superseded';
                }
            }
            project.markModified('ownershipDocuments');
        }
        project.coOwners = coOwners;
        project.markModified('coOwners');
        project.activityLog ||= [];
        project.activityLog.push({
            id: randomUUID(),
            projectId: project._id.toString(),
            action: changed && owner.authorizationStatus === 'Not Submitted'
                ? 'Co-owner details changed; reauthorization required'
                : 'Co-owner details updated',
            description: `${String(owner.fullName)} co-owner details were updated.`,
            previousValue,
            updatedValue: value,
            actorId: res.locals.subject,
            timestamp,
        });
        await synchronizeProgressionHolds(project, String(res.locals.subject));
        await project.save();
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        res
            .status(500)
            .json({ error: err instanceof Error ? err.message : 'Could not update co-owner' });
    }
});
customerRouter.get('/projects', async (_req, res) => {
    try {
        const userId = res.locals.subject;
        const projects = await getCustomerProjects(userId);
        res.json({ status: 'success', data: projects.map(toCustomerProjectResponse) });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch customer projects';
        res.status(500).json({ error: msg });
    }
});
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
                if (!['confirmed', 'reconciled'].includes(String(record.status || '').toLowerCase()) ||
                    !record.confirmedAt ||
                    !record.reconciledAt) {
                    return sum;
                }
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
                outstandingByCurrency: [...outstandingByCurrency].map(([currency, amount]) => ({
                    currency,
                    amount,
                })),
            },
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch financial summary';
        res.status(500).json({ error: msg });
    }
});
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
            res.status(400).json({
                error: 'Please correct the project fields.',
                fields: { ...fields, ...protectedFields },
            });
            return;
        }
        const payloadHash = createHash('sha256').update(JSON.stringify(projectPayload)).digest('hex');
        const existingProject = await CustomerProject.findOne({ ownerId: userId, idempotencyKey }).select('+idempotencyPayloadHash');
        if (existingProject) {
            if (existingProject.idempotencyPayloadHash !== payloadHash) {
                res
                    .status(409)
                    .json({ error: 'This idempotency key was already used with different project details.' });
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
                const payloadHash = createHash('sha256')
                    .update(JSON.stringify(normalizedPayload))
                    .digest('hex');
                if (project.idempotencyPayloadHash === payloadHash) {
                    res.status(200).json({ status: 'success', data: toCustomerProjectResponse(project) });
                }
                else {
                    res.status(409).json({
                        error: 'This idempotency key was already used with different project details.',
                    });
                }
                return;
            }
        }
        const msg = err instanceof Error ? err.message : 'Failed to create project';
        res.status(500).json({ error: msg });
    }
});
customerRouter.get('/projects/:id', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        res.json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch project';
        res.status(500).json({ error: msg });
    }
});
customerRouter.patch('/projects/:id/details', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        if (project.scopeApproved ||
            project.scopeApprovalStatus === 'approved' ||
            project.currentPhase !== 'onboarding' ||
            ['completed', 'cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold'].includes(String(project.status || '').toLowerCase())) {
            res.status(409).json({
                error: 'Project details can only be changed before scope approval. Request a project revision for later changes.',
            });
            return;
        }
        const protectedFields = validateNoProtectedFields(req.body || {});
        const { value, fields } = validateProjectBrief(req.body || {}, true, project.currency);
        if (project.ownershipType === 'Joint Ownership' &&
            value.ownershipType !== undefined &&
            value.ownershipType !== 'Joint Ownership') {
            fields.ownershipType =
                'Joint Ownership authorization cannot be bypassed by changing the ownership type.';
        }
        if (Object.keys(fields).length || Object.keys(protectedFields).length) {
            res.status(400).json({
                error: 'Please correct the project details.',
                fields: { ...fields, ...protectedFields },
            });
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
                if (project.feasibilityReviewerId) {
                    project.notifications.push({
                        id: randomUUID(),
                        type: 'requirements_version_changed',
                        message: `Customer updated requirements to version ${project.requirementsVersion}; feasibility must be reviewed again.`,
                        recipientId: project.feasibilityReviewerId,
                        createdAt: new Date(),
                        readAt: null,
                    });
                }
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
            res.status(400).json({
                error: 'Explain why this revision is needed (at least 10 characters).',
                fields: { reason: 'A revision reason is required' },
            });
            return;
        }
        if (typeof req.body?.impact !== 'string' || req.body.impact.trim().length < 10) {
            res.status(400).json({
                error: 'Describe the expected project, cost, or schedule impact.',
                fields: { impact: 'An impact summary is required' },
            });
            return;
        }
        if (req.body?.scopeVersion !== project.scopeVersion) {
            res.status(409).json({
                error: 'The scope changed. Refresh before requesting a revision.',
                code: 'STALE_SCOPE_VERSION',
            });
            return;
        }
        if ((project.projectDetailRevisionRequests || []).some((item) => item.status === 'pending')) {
            res.status(409).json({ error: 'A project revision is already awaiting review.' });
            return;
        }
        const changesInput = req.body.changes && typeof req.body.changes === 'object'
            ? req.body.changes
            : req.body;
        const protectedFields = validateNoProtectedFields(changesInput);
        const { value: changes, fields } = validateProjectBrief(changesInput, true, project.currency);
        if (Object.keys(fields).length ||
            Object.keys(protectedFields).length ||
            !Object.keys(changes).length) {
            res.status(400).json({
                error: 'Please correct the proposed project revision.',
                fields: {
                    ...fields,
                    ...protectedFields,
                    ...(!Object.keys(changes).length
                        ? { changes: 'At least one proposed change is required' }
                        : {}),
                },
            });
            return;
        }
        const revisionRequest = {
            id: randomUUID(),
            status: 'pending',
            changes,
            previousValue: snapshotProjectBrief(project),
            reason: req.body.reason.trim(),
            impact: req.body.impact.trim(),
            baseScopeVersion: project.scopeVersion,
            proposedRequirementsVersion: Math.max(1, Number(project.requirementsVersion) || 1) + 1,
            requestedBy: userId,
            requestedAt: new Date(),
        };
        project.projectDetailRevisionRequests ||= [];
        project.projectDetailRevisionRequests.push(revisionRequest);
        project.scopeVersions ||= [];
        project.scopeVersions.push({
            id: randomUUID(),
            revisionRequestId: revisionRequest.id,
            scopeVersion: project.scopeVersion,
            requirementsVersion: project.requirementsVersion + 1,
            changes,
            status: 'revision_pending',
            reason: revisionRequest.reason,
            impact: revisionRequest.impact,
            requestedBy: userId,
            requestedAt: revisionRequest.requestedAt,
        });
        project.notifications ||= [];
        if (project.feasibilityReviewerId) {
            project.notifications.push({
                id: randomUUID(),
                type: 'project_revision_requested',
                message: `A project requirements revision ${revisionRequest.id} is awaiting authorized review.`,
                recipientId: project.feasibilityReviewerId,
                createdAt: revisionRequest.requestedAt,
                readAt: null,
            });
        }
        else {
            project.notifications.push({
                id: randomUUID(),
                type: 'project_revision_requested',
                message: `A project requirements revision ${revisionRequest.id} is awaiting administrator review.`,
                recipientRole: 'admin',
                createdAt: revisionRequest.requestedAt,
                readAt: null,
            });
        }
        project.activityLog.push({
            id: randomUUID(),
            projectId: project._id.toString(),
            action: 'Project detail revision requested',
            description: `The customer requested a project revision. Reason: ${revisionRequest.reason}. Impact: ${revisionRequest.impact}.`,
            actorId: userId,
            timestamp: new Date(),
        });
        await project.save();
        res.status(201).json({
            status: 'success',
            data: { requestId: revisionRequest.id, project: toCustomerProjectResponse(project) },
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to request project detail revision';
        res.status(500).json({ error: msg });
    }
});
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
                approvals.push({
                    id: `${projectId}:scope`,
                    projectId,
                    projectName,
                    approvalType: 'Project Scope',
                    status: scopeStatus,
                    detail: project.scopeVersion,
                    targetTab: 'requirements',
                });
            }
            const contractStatus = project.contractApprovalStatus || 'pending';
            if (project.selectedContractorId && !project.contractSigned && isStatus(contractStatus, 'pending')) {
                approvals.push({
                    id: `${projectId}:contract`,
                    projectId,
                    projectName,
                    approvalType: 'Contract Signature',
                    status: contractStatus,
                    detail: project.contractors?.find((contractor) => contractor.id === project.selectedContractorId)
                        ?.name || 'Selected contractor agreement',
                    targetTab: 'plans',
                });
            }
            for (const drawing of project.drawings || []) {
                if (isStatus(drawing.status, 'pending', 'under_review')) {
                    approvals.push({
                        id: `${projectId}:drawing:${drawing.id}`,
                        projectId,
                        projectName,
                        approvalType: 'Drawing Review',
                        status: drawing.status,
                        detail: `${drawing.title} · ${drawing.version}`,
                        targetTab: 'plans',
                        approvalId: drawing.id,
                    });
                }
            }
            for (const variation of project.variationOrders || []) {
                if (isStatus(variation.status, 'pending')) {
                    approvals.push({
                        id: `${projectId}:variation:${variation.id}`,
                        projectId,
                        projectName,
                        approvalType: 'Variation Order',
                        status: variation.status,
                        detail: variation.title,
                        targetTab: 'plans',
                        approvalId: variation.id,
                    });
                }
            }
            for (const material of project.materialRequisitions || []) {
                if (isStatus(material.status, 'requested', 'pending')) {
                    approvals.push({
                        id: `${projectId}:material:${material.id}`,
                        projectId,
                        projectName,
                        approvalType: 'Material Requisition',
                        status: material.status,
                        detail: material.itemName,
                        targetTab: 'approvals_module',
                        approvalId: material.id,
                    });
                }
            }
            for (const room of project.roomSpecs || []) {
                if (isStatus(room.status, 'draft', 'pending')) {
                    approvals.push({
                        id: `${projectId}:room:${room.id}`,
                        projectId,
                        projectName,
                        approvalType: 'Room Specification',
                        status: room.status,
                        detail: room.roomName,
                        targetTab: 'interior',
                        approvalId: room.id,
                    });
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
            res.status(400).json({
                error: 'Scope approval accepts only the current scope version.',
                fields: unexpectedFields,
            });
            return;
        }
        if (typeof req.body?.scopeVersion !== 'string' || req.body.scopeVersion !== project.scopeVersion) {
            res.status(409).json({
                error: 'The scope version changed. Refresh the project and review the current version before approving.',
                code: 'STALE_SCOPE_VERSION',
            });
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
        const brief = {
            ...snapshotProjectBrief(project),
            projectRequirementDocuments: project.projectRequirementDocuments || [],
        };
        const { fields: briefFields } = validateProjectBrief(brief, false);
        Object.assign(briefFields, validateProjectRequirements(brief, requiredFeasibilityRequirementFields).fields);
        if (Object.keys(briefFields).length) {
            res.status(409).json({
                error: 'The current scope is incomplete and cannot be approved.',
                fields: briefFields,
            });
            return;
        }
        const readinessHolds = await synchronizeProgressionHolds(project, userId);
        const authorizationBlocker = projectProgressionBlockers(project);
        if (authorizationBlocker) {
            res.status(409).json({
                error: authorizationBlocker,
                code: 'PROJECT_PROGRESSION_BLOCKED',
                holds: readinessHolds,
            });
            return;
        }
        const approvedAt = new Date();
        const activity = {
            id: randomUUID(),
            projectId: project._id.toString(),
            action: 'Scope approved',
            description: `Scope ${project.scopeVersion} was approved.`,
            actorId: userId,
            timestamp: approvedAt,
        };
        const snapshot = scopeSnapshot(project, 'approved', userId, approvedAt);
        const executeApproval = async (session) => {
            const interiorScopeQuery = InteriorScopeModel.findOne({
                tenantId: 'default-tenant',
                projectId: project._id.toString(),
                scopeVersion: req.body.scopeVersion,
            });
            const interiorScope = session ? await interiorScopeQuery.session(session) : await interiorScopeQuery;
            if (interiorScope?.interiorIncluded) {
                if (interiorScope.scopeVersion !== req.body.scopeVersion ||
                    interiorScope.status === 'approved' ||
                    !Array.isArray(interiorScope.mandatoryInstallationRequirements) ||
                    interiorScope.mandatoryInstallationRequirements.length === 0) {
                    throw new Error('Interior scope cannot be approved without explicit mandatory installation requirements authored for this exact project scope version.');
                }
                const requirementIds = interiorScope.mandatoryInstallationRequirements
                    .map((item) => item.requirementId)
                    .filter(Boolean);
                if (requirementIds.length !== interiorScope.mandatoryInstallationRequirements.length ||
                    new Set(requirementIds).size !== requirementIds.length ||
                    interiorScope.mandatoryInstallationRequirements.some((item) => !item.predecessorWorkPackageIds?.length ||
                        !item.installationWorkPackageIds?.length ||
                        !item.requiredInspectionTypes?.length ||
                        !item.requiredDocumentTypes?.length)) {
                    throw new Error('Interior scope contains incomplete mandatory installation, predecessor, inspection or completion-document requirements.');
                }
                const mappedPackageIds = [
                    ...new Set(interiorScope.mandatoryInstallationRequirements.flatMap((item) => [
                        ...item.predecessorWorkPackageIds,
                        ...item.installationWorkPackageIds,
                    ])),
                ];
                const mappedPackagesQuery = WorkPackageModel.find({
                    tenantId: 'default-tenant',
                    projectId: project._id.toString(),
                    _id: { $in: mappedPackageIds },
                });
                const mappedPackages = session
                    ? await mappedPackagesQuery.session(session)
                    : await mappedPackagesQuery;
                if (mappedPackages.length !== mappedPackageIds.length ||
                    interiorScope.mandatoryInstallationRequirements.some((item) => [...item.predecessorWorkPackageIds, ...item.installationWorkPackageIds].some((id) => !Number.isSafeInteger(item.workPackageVersions?.[id]) ||
                        mappedPackages.find((wp) => wp._id.toString() === id)?.packageVersion !==
                            item.workPackageVersions[id]))) {
                    throw new Error('A mandatory predecessor is missing or changed since the interior scope was authored. Update and resubmit the scope.');
                }
                const scopeUpdated = await InteriorScopeModel.findOneAndUpdate({
                    _id: interiorScope._id,
                    tenantId: 'default-tenant',
                    projectId: project._id.toString(),
                    scopeVersion: req.body.scopeVersion,
                    status: 'draft',
                }, {
                    $set: { status: 'approved', approvedByUserId: userId, approvedAt },
                    $push: {
                        approvalHistory: {
                            scopeVersion: req.body.scopeVersion,
                            actorId: userId,
                            approvedAt,
                            requirements: interiorScope.mandatoryInstallationRequirements,
                        },
                    },
                }, { new: true, runValidators: true, ...(session ? { session } : {}) });
                if (!scopeUpdated) {
                    throw new Error('Interior scope changed during project scope approval. Refresh and retry.');
                }
            }
            const result = await CustomerProject.findOneAndUpdate({
                _id: project._id,
                ownerId: userId,
                scopeVersion: req.body.scopeVersion,
                ...interiorAcceptanceRevisionCondition(project.interiorAcceptanceRevision),
                scopeApproved: { $ne: true },
            }, {
                $set: { scopeApproved: true, scopeApprovalStatus: 'approved', currentPhase: 'design' },
                $inc: { interiorAcceptanceRevision: 1 },
                $push: {
                    scopeVersions: snapshot,
                    activityLog: activity,
                    notifications: {
                        id: randomUUID(),
                        type: 'scope_approved',
                        message: `Scope ${project.scopeVersion} was approved by the customer.`,
                        ...(project.selectedArchitectId || project.feasibilityReviewerId
                            ? { recipientId: project.selectedArchitectId || project.feasibilityReviewerId }
                            : { recipientRole: 'admin' }),
                        createdAt: approvedAt,
                        readAt: null,
                    },
                },
            }, { new: true, runValidators: true, ...(session ? { session } : {}) });
            if (!result) {
                throw new Error('The scope changed or was approved by another request. Refresh before continuing.');
            }
            return result;
        };
        let updated = null;
        const session = await mongoose.startSession();
        try {
            await session.withTransaction(async () => {
                updated = await executeApproval(session);
            });
        }
        catch (txErr) {
            const txMsg = txErr instanceof Error ? txErr.message : '';
            const txCode = txErr?.code;
            if (txCode === 20 ||
                txMsg.includes('Transaction numbers are only allowed on a replica set')) {
                updated = await executeApproval(undefined);
            }
            else {
                throw txErr;
            }
        }
        finally {
            await session.endSession();
        }
        if (!updated) {
            res.status(409).json({
                error: 'The scope changed or was approved by another request. Refresh before continuing.',
                code: 'STALE_SCOPE_VERSION',
            });
            return;
        }
        res.json({
            status: 'success',
            message: 'Project scope version approved successfully',
            data: toCustomerProjectResponse(updated),
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to approve scope';
        res.status(500).json({ error: msg });
    }
});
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
            res.status(409).json({
                error: projectProgressionBlockers(project, true) ||
                    'Project scope must be approved before architect selection.',
                code: 'PROJECT_PROGRESSION_BLOCKED',
                holds: readinessHolds,
            });
            return;
        }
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
        res.json({
            status: 'success',
            message: 'Architect engagement verified and confirmed',
            data: toCustomerProjectResponse(project),
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to select architect';
        res.status(500).json({ error: msg });
    }
});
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
            res.status(409).json({
                error: authorizationBlocker,
                code: 'PROJECT_PROGRESSION_BLOCKED',
                holds: readinessHolds,
            });
            return;
        }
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
        res.json({
            status: 'success',
            message: 'Contractor engagement verified and confirmed',
            data: toCustomerProjectResponse(project),
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to select contractor';
        res.status(500).json({ error: msg });
    }
});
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
        res.json({
            status: 'success',
            message: 'Drawing revision request submitted to architect',
            data: project,
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to request drawing revision';
        res.status(500).json({ error: msg });
    }
});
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
            res.status(409).json({
                error: authorizationBlocker,
                code: 'PROJECT_PROGRESSION_BLOCKED',
                holds: readinessHolds,
            });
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
        res.json({
            status: 'success',
            message: 'Contract digitally executed and approved',
            data: project,
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to sign contract';
        res.status(500).json({ error: msg });
    }
});
customerRouter.post('/projects/:id/approve-variation', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const { variationId, status } = req.body;
        const project = await CustomerProject.findOne({ _id: req.params.id, ownerId: userId });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        if ((status || 'approved') === 'approved' && (await rejectIfProjectNotReady(project, userId, res))) {
            return;
        }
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
        res.json({
            status: 'success',
            message: 'Material requisition budget approved',
            data: project,
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to approve material requisition';
        res.status(500).json({ error: msg });
    }
});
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
        res.json({
            status: 'success',
            message: 'Interior room specification approved',
            data: project,
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to approve room spec';
        res.status(500).json({ error: msg });
    }
});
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
        res.status(503).json({
            error: 'Payment processing is unavailable. An invoice is marked paid only after provider confirmation and reconciliation.',
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to process payment';
        res.status(500).json({ error: msg });
    }
});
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
        res.json({
            status: 'success',
            message: 'Invoice dispute submitted to finance team',
            data: project,
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to dispute invoice';
        res.status(500).json({ error: msg });
    }
});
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
            res.status(409).json({
                error: authorizationBlocker,
                code: 'PROJECT_PROGRESSION_BLOCKED',
                holds: readinessHolds,
            });
            return;
        }
        project.completionVerified = true;
        project.handoverAccepted = true;
        project.status = 'completed';
        project.currentPhase = 'handover';
        appendProjectActivity(project, userId, 'Handover accepted', 'Project completion and handover were confirmed.');
        await project.save();
        res.json({
            status: 'success',
            message: 'Turnkey handover formally accepted & warranty registered',
            data: project,
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to accept handover';
        res.status(500).json({ error: msg });
    }
});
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
        res.status(201).json({
            status: 'success',
            message: 'Warranty claim submitted successfully',
            data: project,
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to submit warranty claim';
        res.status(500).json({ error: msg });
    }
});
customerRouter.get('/ownership-document-config', (_req, res) => {
    res.json({
        status: 'success',
        data: {
            documentTypes: ownershipDocumentTypes.filter((type) => type !== CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE),
            coOwnerAuthorizationDocumentType: CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE,
            maxFileSizeBytes: config.OWNERSHIP_MAX_FILE_SIZE_BYTES,
            extensions: ['.pdf', '.jpg', '.jpeg', '.png'],
        },
    });
});
customerRouter.get('/projects/:projectId/ownership-documents', async (req, res) => {
    try {
        const project = await CustomerProject.findOne({
            _id: req.params.projectId,
            ownerId: res.locals.subject,
        });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        const documents = (project.ownershipDocuments || []).map((document) => {
            const safeDocument = { ...document };
            delete safeDocument.storageRef;
            return safeDocument;
        });
        res.json({ status: 'success', data: documents });
    }
    catch (err) {
        res.status(500).json({
            error: err instanceof Error ? err.message : 'Could not load ownership documents',
        });
    }
});
const ownershipMultipartParser = express.raw({
    type: 'multipart/form-data',
    limit: config.OWNERSHIP_MAX_FILE_SIZE_BYTES * 5 + 256 * 1024,
});
customerRouter.post('/projects/:projectId/ownership-documents', ownershipMultipartParser, async (req, res) => {
    const storedRefs = [];
    try {
        const project = await CustomerProject.findOne({
            _id: req.params.projectId,
            ownerId: res.locals.subject,
        });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        if (project.scopeApproved ||
            project.scopeApprovalStatus === 'approved' ||
            project.currentPhase !== 'onboarding' ||
            ['completed', 'cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold'].includes(String(project.status || '').toLowerCase())) {
            res.status(409).json({
                error: 'Ownership evidence can only be submitted or replaced before scope approval.',
            });
            return;
        }
        const { files, fields } = parseOwnershipMultipart(req.body, req.get('Content-Type'));
        if (!files.length || files.length > 5) {
            res.status(400).json({ error: 'Upload between one and five ownership documents' });
            return;
        }
        const documentType = fields.documentType?.trim();
        if (!documentType || !ownershipSupportedDocumentTypes.includes(documentType)) {
            res.status(400).json({
                error: 'Select a supported ownership document type',
                fields: { documentType: 'Document type is required' },
            });
            return;
        }
        const replaceDocumentId = fields.replaceDocumentId?.trim();
        const coOwnerId = fields.coOwnerId?.trim();
        const coOwner = coOwnerId
            ? (project.coOwners || []).find((owner) => owner.id === coOwnerId)
            : undefined;
        if (coOwnerId && !coOwner) {
            res.status(404).json({ error: 'Co-owner was not found for this project' });
            return;
        }
        if (coOwnerId && documentType !== CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE) {
            res.status(400).json({
                error: `Co-owner evidence must use ${CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE}.`,
            });
            return;
        }
        if (!coOwnerId && documentType === CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE) {
            res.status(400).json({
                error: 'Select the co-owner for this authorization document.',
            });
            return;
        }
        if (replaceDocumentId && files.length !== 1) {
            res.status(400).json({ error: 'Replace or resubmit one document at a time' });
            return;
        }
        const oldDocuments = project.ownershipDocuments || [];
        const replaceTarget = replaceDocumentId
            ? oldDocuments.find((document) => document.id === replaceDocumentId &&
                document.verificationStatus !== 'Superseded' &&
                document.coOwnerId === coOwnerId)
            : undefined;
        if (replaceDocumentId && (!replaceTarget || replaceTarget.documentType !== documentType)) {
            res.status(404).json({ error: 'The document to replace was not found for this project' });
            return;
        }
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
        const uploadedAt = new Date();
        const replacingRejected = replaceTarget?.verificationStatus === 'Rejected';
        const newDocuments = [];
        for (const [index, file] of files.entries()) {
            const documentId = randomUUID();
            const safeFilename = safeFilenames[index];
            const groupId = replaceTarget?.groupId ? String(replaceTarget.groupId) : randomUUID();
            const groupVersions = oldDocuments.filter((document) => document.groupId === groupId);
            const version = groupVersions.reduce((highest, document) => Math.max(highest, Number(document.version) || 0), 0) + 1;
            const storageRef = await storeOwnershipFile(file.bytes, documentId, {
                projectId: project._id.toString(),
                customerId: project.ownerId,
                documentId,
                version,
                ...(coOwnerId ? { coOwnerId } : {}),
            });
            storedRefs.push(storageRef);
            newDocuments.push({
                id: documentId,
                groupId,
                projectId: project._id.toString(),
                customerId: project.ownerId,
                ...(coOwnerId ? { coOwnerId } : {}),
                documentType,
                filename: safeFilename,
                extension: `.${safeFilename.split('.').pop()?.toLowerCase()}`,
                mimeType: file.mimeType,
                sizeBytes: file.bytes.length,
                storageRef,
                version,
                uploadedAt,
                uploadedBy: res.locals.subject,
                verificationStatus: 'Pending Verification',
                reviewerRemarks: '',
                verificationHistory: [],
            });
            if (replaceTarget)
                replaceTarget.verificationStatus = 'Superseded';
        }
        if (coOwner) {
            coOwner.authorizationStatus = 'Pending Verification';
            coOwner.reviewerRemarks = '';
            coOwner.updatedAt = uploadedAt;
            coOwner.authorizationDocuments = [
                ...(Array.isArray(coOwner.authorizationDocuments)
                    ? coOwner.authorizationDocuments
                    : []),
                ...newDocuments.map((document) => document.id),
            ];
            coOwner.authorizationHistory = [
                ...(Array.isArray(coOwner.authorizationHistory)
                    ? coOwner.authorizationHistory
                    : []),
                {
                    status: 'Pending Verification',
                    actorId: res.locals.subject,
                    timestamp: uploadedAt,
                    documentIds: newDocuments.map((document) => document.id),
                },
            ];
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
            const documentSubject = coOwner ? 'Co-owner authorization document' : 'Ownership document';
            const documentAction = replacingRejected
                ? `${documentSubject} replaced for resubmission`
                : replaceTarget
                    ? `${documentSubject} replaced`
                    : `${documentSubject} uploaded`;
            project.activityLog.push({
                id: randomUUID(),
                projectId: project._id.toString(),
                action: documentAction,
                description: `${coOwner ? `${String(coOwner.fullName)}: ` : ''}${document.documentType}: ${document.filename} (version ${document.version}) was stored.`,
                actorId: res.locals.subject,
                timestamp: uploadedAt,
            });
            project.activityLog.push({
                id: randomUUID(),
                projectId: project._id.toString(),
                action: replacingRejected
                    ? `${coOwner ? 'Co-owner authorization' : 'Ownership evidence'} resubmitted`
                    : `${coOwner ? 'Co-owner authorization' : 'Ownership evidence'} submitted`,
                description: `${coOwner ? `${String(coOwner.fullName)}: ` : ''}${document.documentType}: ${document.filename} (version ${document.version}) is pending verification.`,
                actorId: res.locals.subject,
                timestamp: uploadedAt,
            });
        }
        await synchronizeProgressionHolds(project, String(res.locals.subject));
        await project.save();
        res.status(201).json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        await Promise.allSettled(storedRefs.map((storageRef) => deleteOwnershipFile(storageRef)));
        res.status(500).json({
            error: err instanceof Error ? err.message : 'Ownership document upload failed',
        });
    }
});
customerRouter.get('/projects/:projectId/ownership-documents/:documentId/content', async (req, res) => {
    try {
        const project = res.locals.role === 'admin'
            ? await CustomerProject.findById(req.params.projectId)
            : await CustomerProject.findOne({
                _id: req.params.projectId,
                ownerId: res.locals.subject,
            });
        const document = project?.ownershipDocuments?.find((entry) => entry.id === req.params.documentId);
        if (!project || !document || typeof document.storageRef !== 'string') {
            res.status(404).json({ error: 'Ownership document not found' });
            return;
        }
        const filename = String(document.filename || 'ownership-document').replace(/[\r\n"\\]/g, '_');
        const view = req.query.view === '1';
        const inlineTypes = new Set(['application/pdf', 'image/jpeg', 'image/png']);
        res.setHeader('Content-Type', view && inlineTypes.has(String(document.mimeType))
            ? String(document.mimeType)
            : 'application/octet-stream');
        res.setHeader('Content-Disposition', `${view ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(filename)}`);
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
        res.status(404).json({
            error: err instanceof Error ? err.message : 'Ownership document not found',
        });
    }
});
customerRouter.post('/projects/:projectId/requirement-documents', ownershipMultipartParser, async (req, res) => {
    const storedRefs = [];
    try {
        const project = await CustomerProject.findOne({
            _id: req.params.projectId,
            ownerId: res.locals.subject,
        });
        if (!project) {
            res.status(404).json({ error: 'Project not found' });
            return;
        }
        if (project.scopeApproved || project.scopeApprovalStatus === 'approved') {
            res.status(409).json({
                error: 'Supporting documents for an approved scope must be submitted through the project revision workflow.',
            });
            return;
        }
        const { files, fields } = parseOwnershipMultipart(req.body, req.get('Content-Type'));
        if (!files.length || files.length > 5) {
            res.status(400).json({ error: 'Upload between one and five supporting documents' });
            return;
        }
        const category = typeof fields.category === 'string' ? fields.category.trim() : '';
        if (!['Architecture', 'Structural', 'Amenities', 'Timeline', 'Other'].includes(category)) {
            res.status(400).json({
                error: 'Select a supported supporting document category',
                fields: { category: 'Document category is required' },
            });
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
        const version = docs
            .filter((doc) => doc.groupId === groupId)
            .reduce((max, doc) => Math.max(max, Number(doc.version) || 0), 0) + 1;
        const safeFilenames = files.map((file) => file.filename.replaceAll('\\', '/').split('/').pop()?.replace(/^\.+/, '').trim() || '');
        if (safeFilenames.some((filename) => !filename)) {
            res.status(400).json({ error: 'An uploaded filename is invalid' });
            return;
        }
        const added = [];
        for (const [index, file] of files.entries()) {
            const documentId = randomUUID();
            const safeFilename = safeFilenames[index];
            const storageRef = await storeOwnershipFile(file.bytes, documentId, {
                projectId: project._id.toString(),
                customerId: project.ownerId,
                documentId,
                version,
                purpose: 'project-requirement',
            });
            storedRefs.push(storageRef);
            added.push({
                id: documentId,
                groupId,
                projectId: project._id.toString(),
                customerId: project.ownerId,
                category,
                filename: safeFilename,
                mimeType: file.mimeType,
                sizeBytes: file.bytes.length,
                storageRef,
                version,
                requirementsVersion: project.requirementsVersion + 1,
                uploadedAt,
                uploadedBy: String(res.locals.subject),
                status: 'saved',
            });
        }
        project.projectRequirementDocuments = [...docs, ...added];
        project.markModified('projectRequirementDocuments');
        appendRequirementsVersion(project, String(res.locals.subject), 'supporting_document_added');
        for (const doc of added) {
            project.activityLog.push({
                id: randomUUID(),
                projectId: project._id.toString(),
                action: 'Project requirement document uploaded',
                description: `${String(doc.category)} supporting document ${String(doc.filename)} version ${String(doc.version)} was saved.`,
                actorId: String(res.locals.subject),
                timestamp: uploadedAt,
            });
        }
        await project.save();
        res.status(201).json({ status: 'success', data: toCustomerProjectResponse(project) });
    }
    catch (err) {
        await Promise.allSettled(storedRefs.map((ref) => deleteOwnershipFile(ref)));
        res.status(500).json({
            error: err instanceof Error ? err.message : 'Supporting document upload failed',
        });
    }
});
customerRouter.get('/audit-trail', async (_req, res) => {
    try {
        const userId = res.locals.subject;
        const projects = await getCustomerProjects(userId);
        const persistedActivities = new Map();
        for (const project of projects) {
            for (const activity of project.activityLog || []) {
                if (!activity?.id || !activity.timestamp || !activity.action || !activity.description) {
                    continue;
                }
                const timestamp = new Date(activity.timestamp);
                if (Number.isNaN(timestamp.getTime()))
                    continue;
                const key = `${project._id}:${activity.id}`;
                if (persistedActivities.has(key))
                    continue;
                persistedActivities.set(key, {
                    id: activity.id,
                    projectId: activity.projectId || project._id.toString(),
                    ...(activity.milestoneId ? { milestoneId: activity.milestoneId } : {}),
                    projectName: project.name,
                    action: activity.action,
                    description: activity.description,
                    ...(activity.previousValue !== undefined
                        ? { previousValue: activity.previousValue }
                        : {}),
                    ...(activity.updatedValue !== undefined ? { updatedValue: activity.updatedValue } : {}),
                    ...(activity.actorId ? { actorId: activity.actorId } : {}),
                    timestamp,
                });
            }
        }
        const activities = [...persistedActivities.values()].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
        res.json({ status: 'success', data: activities });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch audit trail';
        res.status(500).json({ error: msg });
    }
});
// Renamed from /notifications to /project-notifications to avoid collision with
// createCustomerSelectionRouter's /api/v1/customer/notifications route.
customerRouter.get('/project-notifications', async (_req, res) => {
    try {
        const filter = res.locals.role === 'admin'
            ? {
                notifications: {
                    $elemMatch: {
                        $or: [{ recipientId: String(res.locals.subject) }, { recipientRole: 'admin' }],
                    },
                },
            }
            : { ownerId: res.locals.subject };
        const projects = await CustomerProject.find(filter).select('_id name notifications');
        const notifications = projects
            .flatMap((project) => (project.notifications || [])
            .filter((notification) => res.locals.role === 'admin'
            ? notification.recipientId === String(res.locals.subject) ||
                notification.recipientRole === 'admin'
            : !notification.recipientRole &&
                (!notification.recipientId || notification.recipientId === String(res.locals.subject)))
            .map((notification) => ({
            ...notification,
            projectId: project._id.toString(),
            projectName: project.name,
        })))
            .sort((left, right) => Date.parse(String(right.createdAt || '')) - Date.parse(String(left.createdAt || '')));
        res.json({ status: 'success', data: notifications });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch notifications';
        res.status(500).json({ error: msg });
    }
});
