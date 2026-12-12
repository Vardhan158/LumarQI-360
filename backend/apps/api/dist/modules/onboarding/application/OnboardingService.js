import crypto from 'node:crypto';
import { calculateProfileCompletion, evaluateCredentialExpiry, evaluateEngagementEligibility, } from '../domain/completeness.js';
import { OnboardingDomainError } from '../domain/errors.js';
const FORBIDDEN_PROFILE_STATUS_FIELDS = [
    'credentialStatus',
    'status',
    'verifiedAt',
    'reviewedAt',
    'reviewedBy',
    'reviewerName',
    'submittedRevisionNumber',
    'currentRevisionId',
    'submittedAt',
    'rejectionReason',
    'reviewNotes',
    'role',
    'accountStatus',
    'completionPercentage',
];
const REMINDER_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export class OnboardingService {
    accountLookup;
    profiles;
    documents;
    revisions;
    history;
    notifications;
    policies;
    storage;
    memberships;
    engagementSummary;
    constructor(accountLookup, profiles, documents, revisions, history, notifications, policies, storage, memberships, engagementSummary) {
        this.accountLookup = accountLookup;
        this.profiles = profiles;
        this.documents = documents;
        this.revisions = revisions;
        this.history = history;
        this.notifications = notifications;
        this.policies = policies;
        this.storage = storage;
        this.memberships = memberships;
        this.engagementSummary = engagementSummary;
    }
    setEngagementSummaryPort(port) {
        this.engagementSummary = port;
    }
    async checkArchitectSelectionEligibility(architectUserId, now = new Date()) {
        const account = await this.requireArchitectAccount(architectUserId, { requireActive: false });
        const policy = await this.policies.getDefaultPolicy();
        const existing = await this.ensureProfileRecord(account, policy);
        const synced = await this.syncExpiryAndReminders(account, existing, policy, now);
        const docs = await this.documents.listByArchitectUserId(architectUserId);
        const completion = calculateProfileCompletion(synced, docs, policy);
        const eligibility = evaluateEngagementEligibility(account, synced, docs, policy, now);
        return {
            account,
            credentialStatus: synced.credentialStatus,
            availability: synced.availability,
            eligibility,
            completionPercentage: completion.percentage,
        };
    }
    async listArchitectCandidatesForSelection(now = new Date()) {
        const policy = await this.policies.getDefaultPolicy();
        const profiles = await this.profiles.list({ credentialStatus: 'verified' });
        const candidates = [];
        for (const profile of profiles) {
            const account = await this.accountLookup.getAccountById(profile.userId);
            if (!account || account.role !== 'architect')
                continue;
            const synced = await this.syncExpiryAndReminders(account, profile, policy, now);
            const docs = await this.documents.listByArchitectUserId(account.id);
            const completion = calculateProfileCompletion(synced, docs, policy);
            const eligibility = evaluateEngagementEligibility(account, synced, docs, policy, now);
            if (!eligibility.eligible)
                continue;
            candidates.push({
                architectUserId: account.id,
                name: account.name,
                headline: synced.headline,
                firmName: synced.firmDetails?.firmName,
                specializations: synced.specializations,
                yearsOfExperience: synced.yearsOfExperience,
                serviceLocations: synced.serviceLocations,
                availability: synced.availability,
                credentialStatus: synced.credentialStatus,
                completionPercentage: completion.percentage,
                eligible: eligibility.eligible,
                eligibilityReasons: eligibility.reasons,
            });
        }
        return candidates;
    }
    async getArchitectDashboard(authenticatedUserId, requestedTargetId, now = new Date()) {
        if (requestedTargetId && requestedTargetId !== authenticatedUserId) {
            throw new OnboardingDomainError("Forbidden: cannot access another architect's dashboard", 403, 'FORBIDDEN_DASHBOARD_ACCESS');
        }
        const view = await this.getOrCreateMyProfile(authenticatedUserId, now);
        const authorizedProjects = this.memberships
            ? await this.memberships.listAuthorizedProjects(authenticatedUserId)
            : [];
        const selectionSummary = this.engagementSummary
            ? await this.engagementSummary.getSummaryForArchitect(authenticatedUserId, now)
            : null;
        const unreadNotificationsCount = view.notifications.filter((n) => !n.isRead).length;
        const pipelineMetrics = [
            selectionSummary
                ? {
                    key: 'pendingProjectRequests',
                    label: 'Pending Project Requests',
                    count: selectionSummary.pendingProjectRequestsCount,
                    availability: 'available',
                    owningModule: 'architect-selection',
                    targetCheckpoint: 'R02 — Checkpoint 4',
                    statusLabel: 'Live',
                    reason: 'Real-time count of pending project requests from customers awaiting your response.',
                    navigable: true,
                }
                : {
                    key: 'pendingProjectRequests',
                    label: 'Pending Project Requests',
                    count: null,
                    availability: 'module_pending',
                    owningModule: 'architect-selection',
                    targetCheckpoint: 'R02 — Checkpoint 4+',
                    statusLabel: 'Module Pending',
                    reason: 'Architect selection and project invitation workflows are not yet implemented.',
                    navigable: false,
                },
            selectionSummary
                ? {
                    key: 'assignedActiveProjects',
                    label: 'Assigned & Active Projects',
                    count: selectionSummary.assignedActiveProjectsCount,
                    availability: 'available',
                    owningModule: 'architect-selection',
                    targetCheckpoint: 'R02 — Checkpoint 4',
                    statusLabel: 'Live',
                    reason: 'Real-time count of mutually confirmed active architectural engagements assigned to you.',
                    navigable: true,
                }
                : {
                    key: 'assignedActiveProjects',
                    label: 'Assigned & Active Projects',
                    count: null,
                    availability: 'module_pending',
                    owningModule: 'architect-selection',
                    targetCheckpoint: 'R02 — Checkpoint 4+',
                    statusLabel: 'Module Pending',
                    reason: 'Project assignment and active workspace tracking belong to future checkpoints.',
                    navigable: false,
                },
            {
                key: 'upcomingConsultations',
                label: 'Upcoming Customer Consultations',
                count: null,
                availability: 'module_pending',
                owningModule: 'consultation-planning',
                targetCheckpoint: 'R03',
                statusLabel: 'Module Pending',
                reason: 'Customer consultation scheduling belongs to the Consultation & Planning module.',
                navigable: false,
            },
            {
                key: 'scheduledSiteAssessments',
                label: 'Scheduled Site Assessments & Visits',
                count: null,
                availability: 'module_pending',
                owningModule: 'consultation-planning',
                targetCheckpoint: 'R03',
                statusLabel: 'Module Pending',
                reason: 'Site assessment scheduling belongs to the Consultation & Planning module.',
                navigable: false,
            },
            {
                key: 'pendingDesignSubmissions',
                label: 'Pending Design & Drawing Submissions',
                count: null,
                availability: 'module_pending',
                owningModule: 'consultation-planning',
                targetCheckpoint: 'R03',
                statusLabel: 'Module Pending',
                reason: 'Architectural drawing upload and versioning belong to future design checkpoints.',
                navigable: false,
            },
            {
                key: 'designsAwaitingApproval',
                label: 'Designs Awaiting Approval',
                count: null,
                availability: 'module_pending',
                owningModule: 'consultation-planning',
                targetCheckpoint: 'R03',
                statusLabel: 'Module Pending',
                reason: 'Customer design review and sign-off workflows are not yet implemented.',
                navigable: false,
            },
            {
                key: 'openRfis',
                label: 'Open RFIs',
                count: null,
                availability: 'module_pending',
                owningModule: 'construction-execution',
                targetCheckpoint: 'R05',
                statusLabel: 'Module Pending',
                reason: 'Request for Information (RFI) tracking belongs to Construction Execution.',
                navigable: false,
            },
            {
                key: 'overdueTasksAndDeadlines',
                label: 'Overdue Tasks & Deadlines',
                count: null,
                availability: 'module_pending',
                owningModule: 'construction-execution',
                targetCheckpoint: 'R05',
                statusLabel: 'Module Pending',
                reason: 'Project schedule tasks and milestone deadlines belong to Construction Execution.',
                navigable: false,
            },
            {
                key: 'completedProjects',
                label: 'Completed Projects',
                count: null,
                availability: 'module_pending',
                owningModule: 'handover-warranty',
                targetCheckpoint: 'R06',
                statusLabel: 'Module Pending',
                reason: 'Project completion and handover tracking belong to the Handover & Warranty module.',
                navigable: false,
            },
        ];
        const moduleDependencies = [
            {
                moduleName: 'auth',
                label: 'Authentication & RBAC',
                status: 'implemented',
                targetCheckpoint: 'R02 — Checkpoint 1',
                coversMetrics: ['Account Identity', 'Session Security', 'Role & Status Enforcement'],
            },
            {
                moduleName: 'onboarding',
                label: 'Professional Profile & Credential Verification',
                status: 'implemented',
                targetCheckpoint: 'R02 — Checkpoint 2',
                coversMetrics: [
                    'Credential Verification & Expiry Status',
                    'Profile Completion',
                    'Uploaded Documents',
                    'Recent Activities & Notifications',
                    'Engagement Eligibility',
                ],
            },
            {
                moduleName: 'architect-selection',
                label: 'Project Requests, Engagement Offers & Assignments',
                status: selectionSummary ? 'implemented' : 'pending_future_checkpoint',
                targetCheckpoint: selectionSummary ? 'R02 — Checkpoint 4' : 'R02 — Checkpoint 4+',
                coversMetrics: ['Pending Project Requests', 'Assigned & Active Projects'],
            },
            {
                moduleName: 'consultation-planning',
                label: 'Consultation, Site Assessments & Design Approvals',
                status: 'pending_future_checkpoint',
                targetCheckpoint: 'R03',
                coversMetrics: [
                    'Upcoming Customer Consultations',
                    'Scheduled Site Assessments & Visits',
                    'Pending Design & Drawing Submissions',
                    'Designs Awaiting Approval',
                ],
            },
            {
                moduleName: 'construction-execution',
                label: 'Construction Execution, RFIs & Deadlines',
                status: 'pending_future_checkpoint',
                targetCheckpoint: 'R05',
                coversMetrics: ['Open RFIs', 'Overdue Tasks & Deadlines'],
            },
            {
                moduleName: 'handover-warranty',
                label: 'Project Handover & Completion',
                status: 'pending_future_checkpoint',
                targetCheckpoint: 'R06',
                coversMetrics: ['Completed Projects'],
            },
        ];
        return {
            architect: {
                userId: view.account.id,
                name: view.account.name,
                email: view.account.email,
                mobileNumber: view.account.mobileNumber,
                role: view.account.role,
                accountStatus: view.account.status,
            },
            credentialOverview: {
                credentialStatus: view.profile.credentialStatus,
                accountStatus: view.account.status,
                completionPercentage: view.completion.percentage,
                isReadyForSubmission: view.completion.isReadyForSubmission,
                missingSections: view.completion.missingSections,
                submittedRevisionNumber: view.profile.submittedRevisionNumber,
                submittedAt: view.profile.submittedAt,
                reviewedAt: view.profile.reviewedAt,
                reviewerName: view.profile.reviewerName,
                rejectionReason: view.profile.rejectionReason,
                licenseApplicable: view.profile.licenseApplicable,
                licenseNumber: view.profile.licenseNumber,
                licenseExpiryDate: view.profile.licenseExpiryDate,
                expiry: view.expiry,
                eligibility: view.eligibility,
                statutoryDisclaimer: view.statutoryDisclaimer,
            },
            liveMetrics: {
                profileCompletionPercentage: view.completion.percentage,
                uploadedDocumentsCount: view.documents.length,
                submittedRevisionsCount: view.revisions.length,
                unreadNotificationsCount,
                totalNotificationsCount: view.notifications.length,
                recentActivitiesCount: view.history.length,
                authorizedProjectsCount: authorizedProjects.length,
                pendingProjectRequestsCount: selectionSummary?.pendingProjectRequestsCount ?? 0,
                assignedActiveProjectsCount: selectionSummary?.assignedActiveProjectsCount ?? 0,
            },
            pipelineMetrics,
            projectAccess: {
                enforced: true,
                authorizedProjects,
                authorizedProjectCount: authorizedProjects.length,
            },
            recentActivities: view.history.slice(0, 15),
            notifications: view.notifications.slice(0, 15),
            moduleDependencies,
            generatedAt: now,
        };
    }
    async getOrCreateMyProfile(architectUserId, now = new Date()) {
        const account = await this.requireArchitectAccount(architectUserId, { requireActive: false });
        const policy = await this.policies.getDefaultPolicy();
        const profile = await this.ensureProfileRecord(account, policy);
        return this.buildProfileView(account, profile, policy, now);
    }
    async updateMyProfile(architectUserId, input, now = new Date()) {
        const account = await this.requireArchitectAccount(architectUserId, { requireActive: true });
        const policy = await this.policies.getDefaultPolicy();
        const existing = await this.ensureProfileRecord(account, policy);
        await this.rejectTamperFields(input, existing, account, now);
        if (existing.credentialStatus === 'pending_verification' ||
            existing.credentialStatus === 'under_review') {
            throw new OnboardingDomainError('Your profile is currently pending or under verification review and cannot be edited until the review completes.', 409, 'REVIEW_IN_PROGRESS');
        }
        const patch = {};
        if (input.licenseApplicable !== undefined) {
            patch.licenseApplicable = Boolean(input.licenseApplicable);
            if (!patch.licenseApplicable) {
                patch.licenseNumber = undefined;
                patch.licensingAuthority = undefined;
                patch.licenseIssueDate = undefined;
                patch.licenseExpiryDate = undefined;
            }
        }
        if (input.licenseNumber !== undefined) {
            patch.licenseNumber = input.licenseNumber.trim() || undefined;
        }
        if (input.licensingAuthority !== undefined) {
            patch.licensingAuthority = input.licensingAuthority.trim() || undefined;
        }
        if (input.licenseIssueDate !== undefined) {
            patch.licenseIssueDate = input.licenseIssueDate.trim() || undefined;
        }
        if (input.licenseExpiryDate !== undefined) {
            patch.licenseExpiryDate = input.licenseExpiryDate.trim() || undefined;
        }
        if (input.headline !== undefined) {
            patch.headline = input.headline.trim() || undefined;
        }
        if (input.bio !== undefined) {
            patch.bio = input.bio.trim() || undefined;
        }
        if (input.yearsOfExperience !== undefined) {
            patch.yearsOfExperience = Number(input.yearsOfExperience);
        }
        if (input.specializations !== undefined) {
            patch.specializations = input.specializations
                .map((s) => s.trim())
                .filter((s) => s.length > 0);
        }
        if (input.education !== undefined) {
            patch.education = input.education.map((ed) => ({
                id: ed.id?.trim() || crypto.randomUUID(),
                degree: ed.degree.trim(),
                institution: ed.institution.trim(),
                fieldOfStudy: ed.fieldOfStudy?.trim() || undefined,
                graduationYear: Number(ed.graduationYear),
                honors: ed.honors?.trim() || undefined,
            }));
        }
        if (input.firmDetails !== undefined) {
            patch.firmDetails = {
                firmName: input.firmDetails.firmName?.trim() || undefined,
                registrationNumber: input.firmDetails.registrationNumber?.trim() || undefined,
                website: input.firmDetails.website?.trim() || undefined,
                teamSize: input.firmDetails.teamSize !== undefined
                    ? Number(input.firmDetails.teamSize)
                    : undefined,
                address: input.firmDetails.address?.trim() || undefined,
                roleInFirm: input.firmDetails.roleInFirm?.trim() || undefined,
            };
        }
        if (input.serviceLocations !== undefined) {
            patch.serviceLocations = input.serviceLocations.map((loc) => ({
                city: loc.city.trim(),
                state: loc.state?.trim() || undefined,
                country: loc.country.trim(),
                serviceRadiusKm: loc.serviceRadiusKm !== undefined ? Number(loc.serviceRadiusKm) : undefined,
                remoteAvailable: Boolean(loc.remoteAvailable),
            }));
        }
        if (input.portfolioProjects !== undefined) {
            patch.portfolioProjects = input.portfolioProjects.map((proj) => ({
                id: proj.id?.trim() || crypto.randomUUID(),
                title: proj.title.trim(),
                category: proj.category.trim(),
                location: proj.location?.trim() || undefined,
                completionYear: proj.completionYear !== undefined ? Number(proj.completionYear) : undefined,
                areaSqFt: proj.areaSqFt !== undefined ? Number(proj.areaSqFt) : undefined,
                budgetRange: proj.budgetRange?.trim() || undefined,
                summary: proj.summary.trim(),
                roleDescription: proj.roleDescription?.trim() || undefined,
                referenceUrl: proj.referenceUrl?.trim() || undefined,
            }));
        }
        if (input.availability !== undefined) {
            patch.availability = {
                status: input.availability.status,
                availableFrom: input.availability.availableFrom?.trim() || undefined,
                maxConcurrentProjects: input.availability.maxConcurrentProjects !== undefined
                    ? Number(input.availability.maxConcurrentProjects)
                    : undefined,
                consultationModes: (input.availability.consultationModes || [])
                    .map((m) => m.trim())
                    .filter(Boolean),
                preferredProjectTypes: (input.availability.preferredProjectTypes || [])
                    .map((p) => p.trim())
                    .filter(Boolean),
                notes: input.availability.notes?.trim() || undefined,
            };
        }
        const credentialBearingFieldChanged = input.licenseApplicable !== undefined ||
            input.licenseNumber !== undefined ||
            input.licensingAuthority !== undefined ||
            input.licenseIssueDate !== undefined ||
            input.licenseExpiryDate !== undefined ||
            input.education !== undefined ||
            input.specializations !== undefined ||
            input.yearsOfExperience !== undefined ||
            input.firmDetails !== undefined;
        let nextStatus = existing.credentialStatus;
        if (existing.credentialStatus === 'verified' && credentialBearingFieldChanged) {
            nextStatus = 'draft';
            patch.credentialStatus = 'draft';
            patch.verifiedAt = undefined;
        }
        const docs = await this.documents.listByArchitectUserId(architectUserId);
        const mergedForCompletion = {
            ...existing,
            ...patch,
            credentialStatus: nextStatus,
        };
        const completion = calculateProfileCompletion(mergedForCompletion, docs, policy);
        patch.completionPercentage = completion.percentage;
        const updated = (await this.profiles.updateByUserId(architectUserId, patch)) ?? mergedForCompletion;
        await this.history.record({
            architectUserId,
            profileId: updated.id,
            action: 'profile_saved',
            fromStatus: existing.credentialStatus,
            toStatus: updated.credentialStatus,
            actorUserId: architectUserId,
            actorRole: account.role,
            notes: existing.credentialStatus === 'verified' && updated.credentialStatus === 'draft'
                ? 'Core credential fields updated; re-verification required.'
                : 'Professional profile updated.',
            occurredAt: now,
        });
        return this.buildProfileView(account, updated, policy, now);
    }
    async uploadDocument(architectUserId, input, now = new Date()) {
        const account = await this.requireArchitectAccount(architectUserId, { requireActive: true });
        const policy = await this.policies.getDefaultPolicy();
        const existing = await this.ensureProfileRecord(account, policy);
        if (existing.credentialStatus === 'pending_verification' ||
            existing.credentialStatus === 'under_review') {
            throw new OnboardingDomainError('Cannot upload documents while verification review is in progress.', 409, 'REVIEW_IN_PROGRESS');
        }
        const stored = await this.storage.saveFile({
            architectUserId,
            originalFileName: input.originalFileName,
            declaredMimeType: input.declaredMimeType,
            buffer: input.buffer,
        });
        const doc = await this.documents.create({
            architectUserId,
            profileId: existing.id,
            category: input.category,
            title: input.title.trim(),
            originalFileName: input.originalFileName,
            storageKey: stored.storageKey,
            mimeType: stored.mimeType,
            sizeBytes: stored.sizeBytes,
            sha256: stored.sha256,
            issueDate: input.issueDate?.trim() || undefined,
            expiryDate: input.expiryDate?.trim() || undefined,
            uploadedBy: architectUserId,
            uploadedAt: now,
        });
        const allDocs = await this.documents.listByArchitectUserId(architectUserId);
        const nextStatus = existing.credentialStatus === 'verified' ? 'draft' : existing.credentialStatus;
        const completion = calculateProfileCompletion({ ...existing, credentialStatus: nextStatus }, allDocs, policy);
        const updatedProfile = (await this.profiles.updateByUserId(architectUserId, {
            credentialStatus: nextStatus,
            ...(nextStatus === 'draft' && existing.credentialStatus === 'verified'
                ? { verifiedAt: undefined }
                : {}),
            completionPercentage: completion.percentage,
        })) ?? existing;
        await this.history.record({
            architectUserId,
            profileId: existing.id,
            action: 'document_uploaded',
            fromStatus: existing.credentialStatus,
            toStatus: updatedProfile.credentialStatus,
            actorUserId: architectUserId,
            actorRole: account.role,
            metadata: {
                documentId: doc.id,
                category: doc.category,
                title: doc.title,
                mimeType: doc.mimeType,
                sizeBytes: doc.sizeBytes,
            },
            occurredAt: now,
        });
        const profileView = await this.buildProfileView(account, updatedProfile, policy, now);
        return { document: doc, profileView };
    }
    async deleteDocument(architectUserId, documentId, now = new Date()) {
        const account = await this.requireArchitectAccount(architectUserId, { requireActive: true });
        const policy = await this.policies.getDefaultPolicy();
        const existing = await this.ensureProfileRecord(account, policy);
        const doc = await this.documents.findById(documentId);
        if (!doc) {
            throw new OnboardingDomainError('Credential document not found', 404, 'DOCUMENT_NOT_FOUND');
        }
        if (doc.architectUserId !== architectUserId) {
            throw new OnboardingDomainError('Forbidden: you cannot delete another architect\'s credential document', 403, 'FORBIDDEN_DOCUMENT_ACCESS');
        }
        if (existing.credentialStatus === 'pending_verification' ||
            existing.credentialStatus === 'under_review') {
            throw new OnboardingDomainError('Cannot delete documents while verification review is in progress.', 409, 'REVIEW_IN_PROGRESS');
        }
        await this.documents.deleteById(doc.id);
        await this.storage.deleteFile(doc.storageKey);
        const remainingDocs = await this.documents.listByArchitectUserId(architectUserId);
        const completion = calculateProfileCompletion(existing, remainingDocs, policy);
        const updatedProfile = (await this.profiles.updateByUserId(architectUserId, {
            completionPercentage: completion.percentage,
        })) ?? existing;
        await this.history.record({
            architectUserId,
            profileId: existing.id,
            action: 'document_deleted',
            fromStatus: existing.credentialStatus,
            toStatus: updatedProfile.credentialStatus,
            actorUserId: architectUserId,
            actorRole: account.role,
            metadata: {
                documentId: doc.id,
                category: doc.category,
                title: doc.title,
            },
            occurredAt: now,
        });
        return this.buildProfileView(account, updatedProfile, policy, now);
    }
    async downloadDocument(requesterId, requesterRole, documentId) {
        const doc = await this.documents.findById(documentId);
        if (!doc) {
            throw new OnboardingDomainError('Credential document not found', 404, 'DOCUMENT_NOT_FOUND');
        }
        if (requesterRole !== 'admin' && doc.architectUserId !== requesterId) {
            throw new OnboardingDomainError('Forbidden: you do not have permission to access another architect\'s private document', 403, 'FORBIDDEN_DOCUMENT_ACCESS');
        }
        const buffer = await this.storage.readFile(doc.storageKey);
        return { document: doc, buffer };
    }
    async submitForVerification(architectUserId, now = new Date()) {
        const account = await this.requireArchitectAccount(architectUserId, { requireActive: true });
        const policy = await this.policies.getDefaultPolicy();
        const existing = await this.ensureProfileRecord(account, policy);
        if (existing.credentialStatus === 'pending_verification' ||
            existing.credentialStatus === 'under_review') {
            throw new OnboardingDomainError('Credentials are already submitted and awaiting review.', 409, 'ALREADY_SUBMITTED');
        }
        if (existing.credentialStatus === 'verified') {
            throw new OnboardingDomainError('Credentials are already verified.', 409, 'ALREADY_VERIFIED');
        }
        const docs = await this.documents.listByArchitectUserId(architectUserId);
        const completion = calculateProfileCompletion(existing, docs, policy);
        if (!completion.isReadyForSubmission) {
            throw new OnboardingDomainError(`Profile completion is ${completion.percentage}%, which is below the required ${policy.minimumCompletionPercentage}% to submit for verification.`, 400, 'PROFILE_INCOMPLETE', {
                completionPercentage: completion.percentage,
                minimumRequired: policy.minimumCompletionPercentage,
                missingSections: completion.missingSections,
            });
        }
        const expiry = evaluateCredentialExpiry(existing, docs, policy.renewalReminderDaysBeforeExpiry, now);
        if (expiry.isExpired) {
            throw new OnboardingDomainError(expiry.reminderMessage ||
                'Cannot submit expired credentials. Please update your license/document expiry date.', 400, 'CREDENTIAL_EXPIRED', { expiry });
        }
        const isResubmission = existing.credentialStatus === 'rejected' ||
            existing.credentialStatus === 'expired' ||
            existing.submittedRevisionNumber > 0;
        const nextRevisionNumber = existing.submittedRevisionNumber + 1;
        const revision = await this.revisions.create({
            architectUserId,
            profileId: existing.id,
            revisionNumber: nextRevisionNumber,
            statusAtSubmission: 'pending_verification',
            profileSnapshot: {
                name: account.name,
                email: account.email,
                mobileNumber: account.mobileNumber,
                licenseApplicable: existing.licenseApplicable,
                licenseNumber: existing.licenseNumber,
                licensingAuthority: existing.licensingAuthority,
                licenseIssueDate: existing.licenseIssueDate,
                licenseExpiryDate: existing.licenseExpiryDate,
                headline: existing.headline,
                bio: existing.bio,
                yearsOfExperience: existing.yearsOfExperience,
                specializations: existing.specializations,
                education: existing.education,
                firmDetails: existing.firmDetails,
                serviceLocations: existing.serviceLocations,
                portfolioProjects: existing.portfolioProjects,
                availability: existing.availability,
                completionPercentage: completion.percentage,
            },
            documentSnapshots: docs.map((d) => ({
                documentId: d.id,
                category: d.category,
                title: d.title,
                originalFileName: d.originalFileName,
                mimeType: d.mimeType,
                sizeBytes: d.sizeBytes,
                sha256: d.sha256,
                expiryDate: d.expiryDate,
            })),
            submittedBy: architectUserId,
            submittedAt: now,
        });
        const updated = (await this.profiles.updateByUserId(architectUserId, {
            credentialStatus: 'pending_verification',
            completionPercentage: completion.percentage,
            submittedRevisionNumber: nextRevisionNumber,
            currentRevisionId: revision.id,
            submittedAt: now,
            rejectionReason: undefined,
        })) ?? existing;
        await this.history.record({
            architectUserId,
            profileId: existing.id,
            revisionId: revision.id,
            revisionNumber: nextRevisionNumber,
            action: isResubmission ? 'resubmitted_for_verification' : 'submitted_for_verification',
            fromStatus: existing.credentialStatus,
            toStatus: 'pending_verification',
            actorUserId: architectUserId,
            actorRole: account.role,
            notes: isResubmission
                ? `Resubmitted revision #${nextRevisionNumber} for verification`
                : `Submitted revision #${nextRevisionNumber} for verification`,
            occurredAt: now,
        });
        await this.notifications.create({
            architectUserId,
            type: 'VERIFICATION_SUBMITTED',
            title: isResubmission
                ? `Revision #${nextRevisionNumber} resubmitted`
                : 'Verification request submitted',
            message: `Your professional profile and ${docs.length} credential document(s) have been queued for platform verification review.`,
            metadata: {
                revisionId: revision.id,
                revisionNumber: nextRevisionNumber,
            },
        });
        return this.buildProfileView(account, updated, policy, now);
    }
    async checkEngagementEligibility(architectUserId, now = new Date()) {
        const account = await this.requireArchitectAccount(architectUserId, { requireActive: false });
        const policy = await this.policies.getDefaultPolicy();
        const existing = await this.ensureProfileRecord(account, policy);
        const synced = await this.syncExpiryAndReminders(account, existing, policy, now);
        const docs = await this.documents.listByArchitectUserId(architectUserId);
        return evaluateEngagementEligibility(account, synced, docs, policy, now);
    }
    async acceptProjectEngagement(architectUserId, input, now = new Date()) {
        const account = await this.requireArchitectAccount(architectUserId, { requireActive: false });
        const policy = await this.policies.getDefaultPolicy();
        const existing = await this.ensureProfileRecord(account, policy);
        const synced = await this.syncExpiryAndReminders(account, existing, policy, now);
        const docs = await this.documents.listByArchitectUserId(architectUserId);
        const eligibility = evaluateEngagementEligibility(account, synced, docs, policy, now);
        if (!eligibility.eligible) {
            await this.history.record({
                architectUserId,
                profileId: synced.id,
                action: 'engagement_blocked',
                fromStatus: synced.credentialStatus,
                toStatus: synced.credentialStatus,
                actorUserId: architectUserId,
                actorRole: account.role,
                reason: eligibility.reasons.join(' '),
                metadata: {
                    projectId: input.projectId,
                    reasons: eligibility.reasons,
                },
                occurredAt: now,
            });
            throw new OnboardingDomainError(`Architect is not eligible to accept new project engagements: ${eligibility.reasons.join(' ')}`, 403, 'ARCHITECT_NOT_ELIGIBLE', {
                reasons: eligibility.reasons,
                eligibility,
            });
        }
        await this.history.record({
            architectUserId,
            profileId: synced.id,
            action: 'engagement_accepted',
            fromStatus: synced.credentialStatus,
            toStatus: synced.credentialStatus,
            actorUserId: architectUserId,
            actorRole: account.role,
            notes: `Accepted engagement for project ${input.projectId}`,
            metadata: {
                projectId: input.projectId,
                projectTitle: input.projectTitle,
                notes: input.notes,
            },
            occurredAt: now,
        });
        return {
            accepted: true,
            projectId: input.projectId,
            projectTitle: input.projectTitle,
            acceptedAt: now,
            eligibility,
        };
    }
    async listNotifications(architectUserId) {
        await this.requireArchitectAccount(architectUserId, { requireActive: false });
        return this.notifications.listByArchitectUserId(architectUserId);
    }
    async markNotificationRead(architectUserId, notificationId) {
        await this.requireArchitectAccount(architectUserId, { requireActive: false });
        const updated = await this.notifications.markAsRead(notificationId, architectUserId);
        if (!updated) {
            throw new OnboardingDomainError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND');
        }
        return updated;
    }
    // Administrator Verification Governance
    async adminListVerifications(adminUserId, adminRole, filter, now = new Date()) {
        this.assertAdminActor(adminRole);
        const policy = await this.policies.getDefaultPolicy();
        const allProfiles = await this.profiles.list(filter?.credentialStatus ? { credentialStatus: filter.credentialStatus } : undefined);
        const items = [];
        for (const profile of allProfiles) {
            const account = await this.accountLookup.getAccountById(profile.userId);
            if (!account)
                continue;
            const synced = await this.syncExpiryAndReminders(account, profile, policy, now);
            if (filter?.credentialStatus && synced.credentialStatus !== filter.credentialStatus) {
                continue;
            }
            if (filter?.search) {
                const q = filter.search.trim().toLowerCase();
                const hay = [
                    account.name,
                    account.email,
                    account.mobileNumber ?? '',
                    synced.licenseNumber ?? '',
                    synced.firmDetails?.firmName ?? '',
                ]
                    .join(' ')
                    .toLowerCase();
                if (!hay.includes(q))
                    continue;
            }
            const docs = await this.documents.listByArchitectUserId(account.id);
            const expiry = evaluateCredentialExpiry(synced, docs, policy.renewalReminderDaysBeforeExpiry, now);
            items.push({
                architectUserId: account.id,
                profileId: synced.id,
                name: account.name,
                email: account.email,
                mobileNumber: account.mobileNumber,
                accountStatus: account.status,
                credentialStatus: synced.credentialStatus,
                licenseApplicable: synced.licenseApplicable,
                licenseNumber: synced.licenseNumber,
                licenseExpiryDate: synced.licenseExpiryDate,
                yearsOfExperience: synced.yearsOfExperience,
                specializations: synced.specializations,
                firmName: synced.firmDetails?.firmName,
                completionPercentage: synced.completionPercentage,
                submittedRevisionNumber: synced.submittedRevisionNumber,
                submittedAt: synced.submittedAt,
                reviewedAt: synced.reviewedAt,
                reviewedBy: synced.reviewedBy,
                reviewerName: synced.reviewerName,
                rejectionReason: synced.rejectionReason,
                documentCount: docs.length,
                expiry,
            });
        }
        // Also include self-reference check info? No, adminUserId used for audit/filtering if needed
        void adminUserId;
        return {
            items,
            statutoryDisclaimer: policy.statutoryDisclaimer,
        };
    }
    async adminGetVerificationDetail(adminUserId, adminRole, architectUserId, now = new Date()) {
        this.assertAdminActor(adminRole);
        void adminUserId;
        const account = await this.accountLookup.getAccountById(architectUserId);
        if (!account || account.role !== 'architect') {
            throw new OnboardingDomainError('Architect account not found', 404, 'ARCHITECT_NOT_FOUND');
        }
        const policy = await this.policies.getDefaultPolicy();
        const profile = await this.profiles.findByUserId(architectUserId);
        if (!profile) {
            throw new OnboardingDomainError('Architect professional profile has not been initialized yet', 404, 'PROFILE_NOT_FOUND');
        }
        return this.buildProfileView(account, profile, policy, now);
    }
    async adminStartReview(adminUserId, adminRole, architectUserId, now = new Date()) {
        this.assertAdminActor(adminRole);
        this.assertNotSelfVerification(adminUserId, architectUserId);
        const adminAccount = await this.accountLookup.getAccountById(adminUserId);
        const account = await this.accountLookup.getAccountById(architectUserId);
        if (!account || account.role !== 'architect') {
            throw new OnboardingDomainError('Architect account not found', 404, 'ARCHITECT_NOT_FOUND');
        }
        const policy = await this.policies.getDefaultPolicy();
        const profile = await this.profiles.findByUserId(architectUserId);
        if (!profile) {
            throw new OnboardingDomainError('Architect profile not found', 404, 'PROFILE_NOT_FOUND');
        }
        if (profile.credentialStatus !== 'pending_verification') {
            throw new OnboardingDomainError(`Cannot start review from status "${profile.credentialStatus}". Profile must be pending_verification.`, 409, 'INVALID_WORKFLOW_TRANSITION');
        }
        const updated = (await this.profiles.updateByUserId(architectUserId, {
            credentialStatus: 'under_review',
            reviewedBy: adminUserId,
            reviewerName: adminAccount?.name,
            reviewedAt: now,
        })) ?? profile;
        if (profile.currentRevisionId) {
            await this.revisions.updateDecision(profile.currentRevisionId, {
                decision: 'under_review',
                reviewedBy: adminUserId,
                reviewedAt: now,
            });
        }
        await this.history.record({
            architectUserId,
            profileId: profile.id,
            revisionId: profile.currentRevisionId,
            revisionNumber: profile.submittedRevisionNumber,
            action: 'review_started',
            fromStatus: 'pending_verification',
            toStatus: 'under_review',
            actorUserId: adminUserId,
            actorRole: adminRole,
            notes: 'Administrator initiated verification review.',
            occurredAt: now,
        });
        await this.notifications.create({
            architectUserId,
            type: 'REVIEW_STARTED',
            title: 'Credential review started',
            message: `An administrator has started reviewing your revision #${profile.submittedRevisionNumber}.`,
            metadata: {
                revisionId: profile.currentRevisionId,
                revisionNumber: profile.submittedRevisionNumber,
                reviewedBy: adminUserId,
            },
        });
        return this.buildProfileView(account, updated, policy, now);
    }
    async adminDecideVerification(adminUserId, adminRole, architectUserId, input, now = new Date()) {
        this.assertAdminActor(adminRole);
        this.assertNotSelfVerification(adminUserId, architectUserId);
        const adminAccount = await this.accountLookup.getAccountById(adminUserId);
        const account = await this.accountLookup.getAccountById(architectUserId);
        if (!account || account.role !== 'architect') {
            throw new OnboardingDomainError('Architect account not found', 404, 'ARCHITECT_NOT_FOUND');
        }
        const policy = await this.policies.getDefaultPolicy();
        const profile = await this.profiles.findByUserId(architectUserId);
        if (!profile) {
            throw new OnboardingDomainError('Architect profile not found', 404, 'PROFILE_NOT_FOUND');
        }
        if (profile.credentialStatus !== 'pending_verification' &&
            profile.credentialStatus !== 'under_review') {
            throw new OnboardingDomainError(`Cannot decide verification from status "${profile.credentialStatus}". Profile must be pending_verification or under_review.`, 409, 'INVALID_WORKFLOW_TRANSITION');
        }
        const trimmedReason = input.reason?.trim();
        if (input.decision === 'rejected' && (!trimmedReason || trimmedReason.length < 5)) {
            throw new OnboardingDomainError('A mandatory rejection reason of at least 5 characters is required when rejecting credentials.', 400, 'REJECTION_REASON_REQUIRED');
        }
        const docs = await this.documents.listByArchitectUserId(architectUserId);
        const expiry = evaluateCredentialExpiry(profile, docs, policy.renewalReminderDaysBeforeExpiry, now);
        if (input.decision === 'approved' && expiry.isExpired) {
            throw new OnboardingDomainError('Cannot approve credentials whose license or supporting document is already expired.', 400, 'CREDENTIAL_EXPIRED');
        }
        const nextStatus = input.decision === 'approved' ? 'verified' : 'rejected';
        const updated = (await this.profiles.updateByUserId(architectUserId, {
            credentialStatus: nextStatus,
            reviewedBy: adminUserId,
            reviewerName: adminAccount?.name ?? 'Administrator',
            reviewedAt: now,
            verifiedAt: input.decision === 'approved' ? now : undefined,
            rejectionReason: input.decision === 'rejected' ? trimmedReason : undefined,
            reviewNotes: input.notes?.trim() || undefined,
        })) ?? profile;
        if (profile.currentRevisionId) {
            await this.revisions.updateDecision(profile.currentRevisionId, {
                decision: input.decision,
                decisionReason: input.decision === 'rejected' ? trimmedReason : undefined,
                decisionNotes: input.notes?.trim() || undefined,
                reviewedBy: adminUserId,
                reviewedAt: now,
            });
        }
        await this.history.record({
            architectUserId,
            profileId: profile.id,
            revisionId: profile.currentRevisionId,
            revisionNumber: profile.submittedRevisionNumber,
            action: input.decision === 'approved' ? 'approved' : 'rejected',
            fromStatus: profile.credentialStatus,
            toStatus: nextStatus,
            actorUserId: adminUserId,
            actorRole: adminRole,
            reason: trimmedReason,
            notes: input.notes?.trim() || undefined,
            metadata: {
                reviewerName: adminAccount?.name,
                statutoryCertification: false,
            },
            occurredAt: now,
        });
        await this.notifications.create({
            architectUserId,
            type: input.decision === 'approved' ? 'VERIFICATION_APPROVED' : 'VERIFICATION_REJECTED',
            title: input.decision === 'approved'
                ? 'Platform credential verification approved'
                : 'Credential verification rejected — action required',
            message: input.decision === 'approved'
                ? `Your revision #${profile.submittedRevisionNumber} was approved by ${adminAccount?.name ?? 'an administrator'}. Note: ${policy.statutoryDisclaimer}`
                : `Your revision #${profile.submittedRevisionNumber} was rejected. Reason: ${trimmedReason}`,
            metadata: {
                revisionId: profile.currentRevisionId,
                revisionNumber: profile.submittedRevisionNumber,
                decision: input.decision,
                reason: trimmedReason,
                reviewedBy: adminUserId,
                reviewerName: adminAccount?.name,
                reviewedAt: now.toISOString(),
            },
        });
        const profileView = await this.buildProfileView(account, updated, policy, now);
        return { profileView };
    }
    async getEligibilityPolicy() {
        return this.policies.getDefaultPolicy();
    }
    async updateEligibilityPolicy(adminUserId, adminRole, input, now = new Date()) {
        this.assertAdminActor(adminRole);
        const updated = await this.policies.upsertDefaultPolicy(input, adminUserId);
        void now;
        return updated;
    }
    // Private helpers
    assertAdminActor(role) {
        if (role !== 'admin') {
            throw new OnboardingDomainError('Forbidden: administrator permissions required', 403, 'ADMIN_REQUIRED');
        }
    }
    assertNotSelfVerification(adminUserId, architectUserId) {
        if (adminUserId === architectUserId) {
            throw new OnboardingDomainError('Architects cannot review or verify their own credentials.', 403, 'SELF_VERIFICATION_PROHIBITED');
        }
    }
    async requireArchitectAccount(userId, options) {
        const account = await this.accountLookup.getAccountById(userId);
        if (!account) {
            throw new OnboardingDomainError('Account not found', 404, 'ACCOUNT_NOT_FOUND');
        }
        if (account.role !== 'architect') {
            throw new OnboardingDomainError('Only architect accounts can manage an architect professional profile', 403, 'ARCHITECT_ROLE_REQUIRED');
        }
        if (options.requireActive && account.status !== 'active') {
            throw new OnboardingDomainError(`Account is "${account.status}" and must be active to perform this action`, 403, 'ACCOUNT_NOT_ACTIVE');
        }
        return account;
    }
    async ensureProfileRecord(account, policy) {
        const existing = await this.profiles.findByUserId(account.id);
        if (existing)
            return existing;
        const seed = account.architectProfileSeed;
        const initial = {
            userId: account.id,
            credentialStatus: 'draft',
            licenseApplicable: true,
            licenseNumber: seed?.licenseNumber,
            yearsOfExperience: seed?.yearsOfExperience,
            specializations: seed?.specialization ? [seed.specialization] : [],
            education: [],
            firmDetails: seed?.firmName ? { firmName: seed.firmName } : {},
            serviceLocations: [],
            portfolioProjects: [],
            availability: {
                status: 'available',
                consultationModes: ['video', 'in_person'],
                preferredProjectTypes: [],
            },
            completionPercentage: 0,
            submittedRevisionNumber: 0,
        };
        const created = await this.profiles.create(initial);
        const docs = await this.documents.listByArchitectUserId(account.id);
        const completion = calculateProfileCompletion(created, docs, policy);
        if (completion.percentage !== created.completionPercentage) {
            return ((await this.profiles.updateByUserId(account.id, {
                completionPercentage: completion.percentage,
            })) ?? created);
        }
        return created;
    }
    async rejectTamperFields(input, profile, account, now) {
        const attempted = FORBIDDEN_PROFILE_STATUS_FIELDS.filter((field) => input[field] !== undefined);
        if (attempted.length === 0)
            return;
        await this.history.record({
            architectUserId: account.id,
            profileId: profile.id,
            action: 'tamper_attempt_blocked',
            fromStatus: profile.credentialStatus,
            toStatus: profile.credentialStatus,
            actorUserId: account.id,
            actorRole: account.role,
            reason: `Blocked unauthorized modification of fields: ${attempted.join(', ')}`,
            metadata: { attemptedFields: attempted },
            occurredAt: now,
        });
        throw new OnboardingDomainError('Unauthorized modification of credential verification status or review metadata', 403, 'UNAUTHORIZED_STATUS_MODIFICATION', { attemptedFields: attempted });
    }
    async syncExpiryAndReminders(account, profile, policy, now) {
        const docs = await this.documents.listByArchitectUserId(account.id);
        const expiry = evaluateCredentialExpiry(profile, docs, policy.renewalReminderDaysBeforeExpiry, now);
        if (profile.credentialStatus === 'verified' && expiry.isExpired) {
            const updated = (await this.profiles.updateByUserId(account.id, {
                credentialStatus: 'expired',
            })) ?? { ...profile, credentialStatus: 'expired' };
            await this.history.record({
                architectUserId: account.id,
                profileId: profile.id,
                action: 'expired',
                fromStatus: 'verified',
                toStatus: 'expired',
                actorUserId: 'system',
                actorRole: 'system',
                reason: expiry.reminderMessage || 'Credential validity period elapsed.',
                occurredAt: now,
            });
            await this.notifications.create({
                architectUserId: account.id,
                type: 'CREDENTIAL_EXPIRED',
                title: 'Professional credentials expired',
                message: expiry.reminderMessage ||
                    'Your professional license or credential document has expired. Please update and resubmit for verification.',
                metadata: {
                    licenseExpiryDate: expiry.licenseExpiryDate,
                },
            });
            return updated;
        }
        if (profile.credentialStatus === 'verified' &&
            !expiry.isExpired &&
            expiry.renewalReminderActive) {
            const lastSentMs = profile.lastReminderSentAt?.getTime() ?? 0;
            if (now.getTime() - lastSentMs >= REMINDER_COOLDOWN_MS) {
                const updated = (await this.profiles.updateByUserId(account.id, {
                    lastReminderSentAt: now,
                })) ?? { ...profile, lastReminderSentAt: now };
                await this.history.record({
                    architectUserId: account.id,
                    profileId: profile.id,
                    action: 'expiry_reminder_issued',
                    fromStatus: profile.credentialStatus,
                    toStatus: profile.credentialStatus,
                    actorUserId: 'system',
                    actorRole: 'system',
                    notes: expiry.reminderMessage,
                    occurredAt: now,
                });
                await this.notifications.create({
                    architectUserId: account.id,
                    type: 'EXPIRY_REMINDER',
                    title: 'Credential renewal reminder',
                    message: expiry.reminderMessage ||
                        'Your professional license or credential is approaching expiry. Please renew soon.',
                    metadata: {
                        daysUntilExpiry: expiry.daysUntilExpiry,
                        licenseExpiryDate: expiry.licenseExpiryDate,
                    },
                });
                return updated;
            }
        }
        return profile;
    }
    async buildProfileView(account, rawProfile, policy, now) {
        const profile = await this.syncExpiryAndReminders(account, rawProfile, policy, now);
        const docs = await this.documents.listByArchitectUserId(account.id);
        const completion = calculateProfileCompletion(profile, docs, policy);
        const finalProfile = completion.percentage !== profile.completionPercentage
            ? (await this.profiles.updateByUserId(account.id, {
                completionPercentage: completion.percentage,
            })) ?? { ...profile, completionPercentage: completion.percentage }
            : profile;
        const expiry = evaluateCredentialExpiry(finalProfile, docs, policy.renewalReminderDaysBeforeExpiry, now);
        const eligibility = evaluateEngagementEligibility(account, finalProfile, docs, policy, now);
        const [revisions, history, notifications] = await Promise.all([
            this.revisions.listByArchitectUserId(account.id),
            this.history.listByArchitectUserId(account.id),
            this.notifications.listByArchitectUserId(account.id),
        ]);
        return {
            profile: finalProfile,
            account,
            documents: docs,
            completion,
            expiry,
            eligibility,
            revisions,
            history,
            notifications,
            statutoryDisclaimer: policy.statutoryDisclaimer,
        };
    }
}
