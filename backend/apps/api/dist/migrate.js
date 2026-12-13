import mongoose from 'mongoose';
import { config } from './config.js';
import { EngagementOfferModel, ProjectEngagementModel, ProjectRequestModel, ReplacementRequestModel, RequirementsReviewObservationModel, SelectionAuditModel, SelectionNotificationModel, } from './modules/architect-selection/index.js';
import { AuthAuditLogModel, OtpChallengeModel, SessionModel, UserModel, } from './modules/auth/index.js';
import { ArchitectNotificationModel, ArchitectProfileModel, CredentialDocumentModel, CredentialRevisionModel, EligibilityPolicyModel, VerificationHistoryModel, } from './modules/onboarding/index.js';
import { CustomerProject } from './modules/customer/index.js';
import { Organization, OrganizationMember } from './modules/organization/index.js';
import { ProjectScopeMappingModel } from './modules/project-requirements/index.js';
import { ArchitecturalDesignPackageModel, ConsultationAppointmentModel, SiteAssessmentModel, StructuralMepCoordinationModel, } from './modules/consultation-planning/index.js';
import { migrateInteriorScopeVersionIndex } from './modules/interior-design/infrastructure/migrations/migrateInteriorScopeVersionIndex.js';
import { migrateInteriorAcceptanceDecisionIndexes } from './modules/interior-design/infrastructure/migrations/migrateInteriorAcceptanceDecisionIndexes.js';
import { Audit, Idempotency, Membership, Outbox } from './shared/persistence/records.js';
await mongoose.connect(config.MONGO_URI, { autoIndex: false });
try {
    for (const model of [
        Membership,
        Audit,
        Outbox,
        Idempotency,
        UserModel,
        OtpChallengeModel,
        SessionModel,
        AuthAuditLogModel,
        Organization,
        OrganizationMember,
        CustomerProject,
        ProjectScopeMappingModel,
        ArchitectProfileModel,
        CredentialDocumentModel,
        CredentialRevisionModel,
        VerificationHistoryModel,
        ArchitectNotificationModel,
        EligibilityPolicyModel,
        ProjectRequestModel,
        EngagementOfferModel,
        ProjectEngagementModel,
        ReplacementRequestModel,
        RequirementsReviewObservationModel,
        SelectionAuditModel,
        SelectionNotificationModel,
        ConsultationAppointmentModel,
        SiteAssessmentModel,
        ArchitecturalDesignPackageModel,
        StructuralMepCoordinationModel,
    ]) {
        await model.createCollection();
        await model.createIndexes();
    }
    await migrateInteriorScopeVersionIndex();
    await migrateInteriorAcceptanceDecisionIndexes();
}
finally {
    await mongoose.disconnect();
}
