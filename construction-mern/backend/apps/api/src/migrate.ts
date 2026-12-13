import mongoose from 'mongoose';
import { config } from './config.js';
import {
  EngagementOfferModel,
  ProjectEngagementModel,
  ProjectRequestModel,
  ReplacementRequestModel,
  RequirementsReviewObservationModel,
  SelectionAuditModel,
  SelectionNotificationModel,
} from './modules/architect-selection/index.js';
import {
  AuthAuditLogModel,
  OtpChallengeModel,
  SessionModel,
  UserModel,
} from './modules/auth/index.js';
import {
  ArchitectNotificationModel,
  ArchitectProfileModel,
  CredentialDocumentModel,
  CredentialRevisionModel,
  EligibilityPolicyModel,
  VerificationHistoryModel,
} from './modules/onboarding/index.js';
import { CustomerProject } from './modules/customer/index.js';
import { Organization, OrganizationMember } from './modules/organization/index.js';
import { ProjectScopeMappingModel } from './modules/project-requirements/index.js';
import { ConsultationAppointmentModel } from './modules/consultation-planning/index.js';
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
  ]) {
    await model.createCollection();
    await model.createIndexes();
  }
} finally {
  await mongoose.disconnect();
}
