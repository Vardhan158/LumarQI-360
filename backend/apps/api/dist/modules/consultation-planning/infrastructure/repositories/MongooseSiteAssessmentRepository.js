import mongoose from 'mongoose';
import { ConsultationPlanningDomainError } from '../../domain/errors.js';
import { SiteAssessmentModel, } from '../models/SiteAssessmentModel.js';
function isDuplicateKeyError(err) {
    return (typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        err.code === 11000);
}
function mapAssessment(doc) {
    const plain = doc.toObject({
        flattenMaps: true,
        virtuals: false,
    });
    return {
        id: String(plain._id),
        tenantId: plain.tenantId,
        projectId: plain.projectId,
        customerProjectId: plain.customerProjectId,
        engagementId: plain.engagementId,
        siteVisitId: plain.siteVisitId,
        siteVisitReference: plain.siteVisitReference,
        siteVisitDate: plain.siteVisitDate,
        siteVisitTimeSlot: plain.siteVisitTimeSlot,
        assignedAssessorName: plain.assignedAssessorName,
        customerUserId: plain.customerUserId,
        customerName: plain.customerName,
        architectUserId: plain.architectUserId,
        architectName: plain.architectName,
        reportReference: plain.reportReference,
        revisionNumber: Number(plain.revisionNumber) || 1,
        parentAssessmentId: plain.parentAssessmentId,
        supersededByAssessmentId: plain.supersededByAssessmentId,
        associatedRequirementsVersion: Number(plain.associatedRequirementsVersion) || 1,
        status: plain.status,
        projectSnapshot: { ...plain.projectSnapshot },
        surveyedMeasurements: plain.surveyedMeasurements ? { ...plain.surveyedMeasurements } : {},
        measurementDiscrepancies: Array.isArray(plain.measurementDiscrepancies)
            ? plain.measurementDiscrepancies.map((d) => ({ ...d }))
            : [],
        manualDiscrepancyNotes: plain.manualDiscrepancyNotes,
        observations: plain.observations
            ? {
                ...plain.observations,
                identifiedConstraints: Array.isArray(plain.observations.identifiedConstraints)
                    ? [...plain.observations.identifiedConstraints]
                    : [],
            }
            : {},
        missingInformationRequests: Array.isArray(plain.missingInformationRequests)
            ? plain.missingInformationRequests.map((m) => ({ ...m }))
            : [],
        specialistInvestigations: Array.isArray(plain.specialistInvestigations)
            ? plain.specialistInvestigations.map((s) => ({ ...s }))
            : [],
        assessmentSummary: plain.assessmentSummary,
        identifiedRisks: Array.isArray(plain.identifiedRisks)
            ? plain.identifiedRisks.map((r) => ({ ...r }))
            : [],
        recommendedActions: Array.isArray(plain.recommendedActions)
            ? [...plain.recommendedActions]
            : [],
        feasibilityRecommendation: plain.feasibilityRecommendation,
        applicableConditions: Array.isArray(plain.applicableConditions)
            ? [...plain.applicableConditions]
            : [],
        supportingDocuments: Array.isArray(plain.supportingDocuments)
            ? plain.supportingDocuments.map((d) => ({ ...d }))
            : [],
        reviewerUserId: plain.reviewerUserId,
        reviewerName: plain.reviewerName,
        reviewerRemarks: plain.reviewerRemarks,
        reviewedAt: plain.reviewedAt,
        submittedAt: plain.submittedAt,
        submittedByUserId: plain.submittedByUserId,
        acceptedAt: plain.acceptedAt,
        acceptedByUserId: plain.acceptedByUserId,
        requirementsRevisionRequestId: plain.requirementsRevisionRequestId,
        activityHistory: Array.isArray(plain.activityHistory)
            ? plain.activityHistory.map((h) => ({ ...h }))
            : [],
        createdByUserId: plain.createdByUserId,
        lastUpdatedByUserId: plain.lastUpdatedByUserId,
        createdAt: plain.createdAt,
        updatedAt: plain.updatedAt,
    };
}
export class MongooseSiteAssessmentRepository {
    async create(input) {
        try {
            const doc = await SiteAssessmentModel.create(input);
            return mapAssessment(doc);
        }
        catch (err) {
            if (isDuplicateKeyError(err)) {
                throw new ConsultationPlanningDomainError('A site assessment revision with that reference and revision number already exists.', 409, 'DUPLICATE_ASSESSMENT_REVISION');
            }
            throw err;
        }
    }
    async findById(assessmentId) {
        if (!mongoose.isValidObjectId(assessmentId)) {
            return null;
        }
        const doc = await SiteAssessmentModel.findById(assessmentId);
        return doc ? mapAssessment(doc) : null;
    }
    async save(entity) {
        if (!mongoose.isValidObjectId(entity.id)) {
            throw new ConsultationPlanningDomainError('Site assessment identifier is invalid.', 400, 'INVALID_ASSESSMENT_ID');
        }
        const rest = { ...entity };
        delete rest.id;
        delete rest.createdAt;
        delete rest.updatedAt;
        const updated = await SiteAssessmentModel.findByIdAndUpdate(entity.id, { $set: rest }, { new: true, runValidators: true });
        if (!updated) {
            throw new ConsultationPlanningDomainError('Site assessment report not found.', 404, 'SITE_ASSESSMENT_NOT_FOUND');
        }
        return mapAssessment(updated);
    }
    async listByProject(tenantId, projectId) {
        const docs = await SiteAssessmentModel.find({ tenantId, projectId }).sort({
            createdAt: -1,
            revisionNumber: -1,
        });
        return docs.map(mapAssessment);
    }
    async listByArchitect(architectUserId, filters) {
        const query = { architectUserId };
        if (filters?.projectId)
            query.projectId = filters.projectId;
        if (filters?.status)
            query.status = filters.status;
        const docs = await SiteAssessmentModel.find(query).sort({ updatedAt: -1, revisionNumber: -1 });
        return docs.map(mapAssessment);
    }
    async listByCustomer(customerUserId, filters) {
        const query = {
            customerUserId,
            status: { $ne: 'draft' },
        };
        if (filters?.projectId)
            query.projectId = filters.projectId;
        if (filters?.status && filters.status !== 'draft')
            query.status = filters.status;
        const docs = await SiteAssessmentModel.find(query).sort({ updatedAt: -1, revisionNumber: -1 });
        return docs.map(mapAssessment);
    }
    async listByReportReference(tenantId, projectId, reportReference) {
        const docs = await SiteAssessmentModel.find({
            tenantId,
            projectId,
            reportReference,
        }).sort({ revisionNumber: 1 });
        return docs.map(mapAssessment);
    }
    async listForReviewer(filters) {
        const query = filters?.status
            ? { status: filters.status }
            : { status: { $ne: 'draft' } };
        const docs = await SiteAssessmentModel.find(query).sort({ updatedAt: -1 });
        return docs.map(mapAssessment);
    }
}
