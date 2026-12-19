import type {
  ArchitectNotificationRepository,
  CredentialDocumentRepository,
  CredentialRevisionRepository,
  EligibilityPolicyRepository,
  OnboardingProfileRepository,
  VerificationHistoryRepository,
} from '../../domain/ports.js';
import type {
  ArchitectNotificationEntity,
  ArchitectProfileEntity,
  CredentialDocumentEntity,
  CredentialRevisionEntity,
  CredentialStatus,
  EligibilityPolicyEntity,
  VerificationHistoryEntity,
} from '../../domain/types.js';
import {
  ArchitectNotificationModel,
  type IArchitectNotificationDocument,
} from '../models/ArchitectNotificationModel.js';
import {
  ArchitectProfileModel,
  type IArchitectProfileDocument,
} from '../models/ArchitectProfileModel.js';
import {
  CredentialDocumentModel,
  type ICredentialDocumentRecord,
} from '../models/CredentialDocumentModel.js';
import {
  CredentialRevisionModel,
  type ICredentialRevisionDocument,
} from '../models/CredentialRevisionModel.js';
import {
  EligibilityPolicyModel,
  type IEligibilityPolicyDocument,
} from '../models/EligibilityPolicyModel.js';
import {
  VerificationHistoryModel,
  type IVerificationHistoryDocument,
} from '../models/VerificationHistoryModel.js';

function mapProfile(doc: IArchitectProfileDocument): ArchitectProfileEntity {
  return {
    id: doc._id.toString(),
    userId: doc.userId,
    credentialStatus: doc.credentialStatus,
    licenseApplicable: doc.licenseApplicable,
    licenseNumber: doc.licenseNumber,
    licensingAuthority: doc.licensingAuthority,
    licenseIssueDate: doc.licenseIssueDate,
    licenseExpiryDate: doc.licenseExpiryDate,
    headline: doc.headline,
    bio: doc.bio,
    yearsOfExperience: doc.yearsOfExperience,
    specializations: doc.specializations ?? [],
    education: doc.education ?? [],
    firmDetails: doc.firmDetails ?? {},
    serviceLocations: doc.serviceLocations ?? [],
    portfolioProjects: doc.portfolioProjects ?? [],
    availability: doc.availability ?? {
      status: 'available',
      consultationModes: ['video', 'in_person'],
      preferredProjectTypes: [],
    },
    completionPercentage: doc.completionPercentage ?? 0,
    submittedRevisionNumber: doc.submittedRevisionNumber ?? 0,
    currentRevisionId: doc.currentRevisionId,
    submittedAt: doc.submittedAt,
    reviewedAt: doc.reviewedAt,
    reviewedBy: doc.reviewedBy,
    reviewerName: doc.reviewerName,
    verifiedAt: doc.verifiedAt,
    rejectionReason: doc.rejectionReason,
    reviewNotes: doc.reviewNotes,
    lastReminderSentAt: doc.lastReminderSentAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function mapDocument(doc: ICredentialDocumentRecord): CredentialDocumentEntity {
  return {
    id: doc._id.toString(),
    architectUserId: doc.architectUserId,
    profileId: doc.profileId,
    category: doc.category,
    title: doc.title,
    originalFileName: doc.originalFileName,
    storageKey: doc.storageKey,
    externalUrl: doc.externalUrl,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    sha256: doc.sha256,
    issueDate: doc.issueDate,
    expiryDate: doc.expiryDate,
    uploadedBy: doc.uploadedBy,
    uploadedAt: doc.uploadedAt,
  };
}

function mapRevision(doc: ICredentialRevisionDocument): CredentialRevisionEntity {
  return {
    id: doc._id.toString(),
    architectUserId: doc.architectUserId,
    profileId: doc.profileId,
    revisionNumber: doc.revisionNumber,
    statusAtSubmission: doc.statusAtSubmission,
    profileSnapshot: doc.profileSnapshot,
    documentSnapshots: doc.documentSnapshots ?? [],
    submittedBy: doc.submittedBy,
    submittedAt: doc.submittedAt,
    decision: doc.decision,
    decisionReason: doc.decisionReason,
    decisionNotes: doc.decisionNotes,
    reviewedBy: doc.reviewedBy,
    reviewedAt: doc.reviewedAt,
  };
}

function mapHistory(doc: IVerificationHistoryDocument): VerificationHistoryEntity {
  return {
    id: doc._id.toString(),
    architectUserId: doc.architectUserId,
    profileId: doc.profileId,
    revisionId: doc.revisionId,
    revisionNumber: doc.revisionNumber,
    action: doc.action,
    fromStatus: doc.fromStatus,
    toStatus: doc.toStatus,
    actorUserId: doc.actorUserId,
    actorRole: doc.actorRole,
    reason: doc.reason,
    notes: doc.notes,
    metadata: doc.metadata,
    occurredAt: doc.occurredAt,
  };
}

function mapNotification(doc: IArchitectNotificationDocument): ArchitectNotificationEntity {
  return {
    id: doc._id.toString(),
    architectUserId: doc.architectUserId,
    type: doc.type,
    title: doc.title,
    message: doc.message,
    isRead: doc.isRead,
    readAt: doc.readAt,
    metadata: doc.metadata,
    createdAt: doc.createdAt,
  };
}

function mapPolicy(doc: IEligibilityPolicyDocument): EligibilityPolicyEntity {
  return {
    id: doc._id.toString(),
    policyKey: doc.policyKey,
    version: doc.version,
    requireVerifiedCredentials: doc.requireVerifiedCredentials,
    requireActiveAccount: doc.requireActiveAccount,
    requireValidLicenseWhenApplicable: doc.requireValidLicenseWhenApplicable,
    allowEngagementWithExpiredCredentials: doc.allowEngagementWithExpiredCredentials,
    minimumCompletionPercentage: doc.minimumCompletionPercentage,
    requiredDocumentCategories: doc.requiredDocumentCategories ?? [],
    renewalReminderDaysBeforeExpiry: doc.renewalReminderDaysBeforeExpiry,
    statutoryDisclaimer: doc.statutoryDisclaimer,
    updatedBy: doc.updatedBy,
    updatedAt: doc.updatedAt,
  };
}

export class MongooseOnboardingProfileRepository implements OnboardingProfileRepository {
  async findByUserId(userId: string): Promise<ArchitectProfileEntity | null> {
    const doc = await ArchitectProfileModel.findOne({ userId });
    return doc ? mapProfile(doc) : null;
  }

  async findById(profileId: string): Promise<ArchitectProfileEntity | null> {
    const doc = await ArchitectProfileModel.findById(profileId);
    return doc ? mapProfile(doc) : null;
  }

  async create(
    data: Omit<ArchitectProfileEntity, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<ArchitectProfileEntity> {
    const created = await ArchitectProfileModel.create(data);
    return mapProfile(created);
  }

  async updateByUserId(
    userId: string,
    patch: Partial<Omit<ArchitectProfileEntity, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
  ): Promise<ArchitectProfileEntity | null> {
    const setOps: Record<string, unknown> = {};
    const unsetOps: Record<string, 1> = {};

    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) {
        unsetOps[key] = 1;
      } else {
        setOps[key] = value;
      }
    }

    const updateDoc: Record<string, unknown> = {};
    if (Object.keys(setOps).length > 0) updateDoc.$set = setOps;
    if (Object.keys(unsetOps).length > 0) updateDoc.$unset = unsetOps;

    const updated = await ArchitectProfileModel.findOneAndUpdate({ userId }, updateDoc, {
      returnDocument: 'after',
    });
    return updated ? mapProfile(updated) : null;
  }

  async list(filter?: {
    credentialStatus?: CredentialStatus;
    search?: string;
  }): Promise<ArchitectProfileEntity[]> {
    const query: Record<string, unknown> = {};
    if (filter?.credentialStatus) {
      query.credentialStatus = filter.credentialStatus;
    }
    const docs = await ArchitectProfileModel.find(query).sort({ submittedAt: -1, updatedAt: -1 });
    return docs.map(mapProfile);
  }
}

export class MongooseCredentialDocumentRepository implements CredentialDocumentRepository {
  async create(
    data: Omit<CredentialDocumentEntity, 'id' | 'uploadedAt'> & { uploadedAt?: Date }
  ): Promise<CredentialDocumentEntity> {
    const created = await CredentialDocumentModel.create({
      ...data,
      uploadedAt: data.uploadedAt ?? new Date(),
    });
    return mapDocument(created);
  }

  async findById(documentId: string): Promise<CredentialDocumentEntity | null> {
    const doc = await CredentialDocumentModel.findById(documentId);
    return doc ? mapDocument(doc) : null;
  }

  async listByArchitectUserId(architectUserId: string): Promise<CredentialDocumentEntity[]> {
    const docs = await CredentialDocumentModel.find({ architectUserId }).sort({ uploadedAt: -1 });
    return docs.map(mapDocument);
  }

  async deleteById(documentId: string): Promise<boolean> {
    const res = await CredentialDocumentModel.deleteOne({ _id: documentId });
    return res.deletedCount === 1;
  }
}

export class MongooseCredentialRevisionRepository implements CredentialRevisionRepository {
  async create(data: Omit<CredentialRevisionEntity, 'id'>): Promise<CredentialRevisionEntity> {
    const created = await CredentialRevisionModel.create(data);
    return mapRevision(created);
  }

  async findById(revisionId: string): Promise<CredentialRevisionEntity | null> {
    const doc = await CredentialRevisionModel.findById(revisionId);
    return doc ? mapRevision(doc) : null;
  }

  async listByArchitectUserId(architectUserId: string): Promise<CredentialRevisionEntity[]> {
    const docs = await CredentialRevisionModel.find({ architectUserId }).sort({
      revisionNumber: -1,
    });
    return docs.map(mapRevision);
  }

  async updateDecision(
    revisionId: string,
    patch: {
      decision: 'approved' | 'rejected' | 'under_review';
      decisionReason?: string;
      decisionNotes?: string;
      reviewedBy: string;
      reviewedAt: Date;
    }
  ): Promise<CredentialRevisionEntity | null> {
    const updated = await CredentialRevisionModel.findByIdAndUpdate(
      revisionId,
      { $set: patch },
      { returnDocument: 'after' }
    );
    return updated ? mapRevision(updated) : null;
  }
}

export class MongooseVerificationHistoryRepository implements VerificationHistoryRepository {
  async record(
    entry: Omit<VerificationHistoryEntity, 'id'>
  ): Promise<VerificationHistoryEntity> {
    const created = await VerificationHistoryModel.create(entry);
    return mapHistory(created);
  }

  async listByArchitectUserId(architectUserId: string): Promise<VerificationHistoryEntity[]> {
    const docs = await VerificationHistoryModel.find({ architectUserId })
      .sort({ occurredAt: -1 })
      .limit(100);
    return docs.map(mapHistory);
  }
}

export class MongooseArchitectNotificationRepository
  implements ArchitectNotificationRepository
{
  async create(
    notification: Omit<ArchitectNotificationEntity, 'id' | 'isRead' | 'createdAt'>
  ): Promise<ArchitectNotificationEntity> {
    const created = await ArchitectNotificationModel.create({
      ...notification,
      isRead: false,
      createdAt: new Date(),
    });
    return mapNotification(created);
  }

  async listByArchitectUserId(architectUserId: string): Promise<ArchitectNotificationEntity[]> {
    const docs = await ArchitectNotificationModel.find({ architectUserId })
      .sort({ createdAt: -1 })
      .limit(50);
    return docs.map(mapNotification);
  }

  async markAsRead(
    notificationId: string,
    architectUserId: string
  ): Promise<ArchitectNotificationEntity | null> {
    const updated = await ArchitectNotificationModel.findOneAndUpdate(
      { _id: notificationId, architectUserId },
      { $set: { isRead: true, readAt: new Date() } },
      { returnDocument: 'after' }
    );
    return updated ? mapNotification(updated) : null;
  }
}

export class MongooseEligibilityPolicyRepository implements EligibilityPolicyRepository {
  async getDefaultPolicy(): Promise<EligibilityPolicyEntity> {
    const existing = await EligibilityPolicyModel.findOne({ policyKey: 'default' });
    if (existing) {
      return mapPolicy(existing);
    }
    const created = await EligibilityPolicyModel.findOneAndUpdate(
      { policyKey: 'default' },
      {
        $setOnInsert: {
          policyKey: 'default',
          version: 1,
          requireVerifiedCredentials: true,
          requireActiveAccount: true,
          requireValidLicenseWhenApplicable: true,
          allowEngagementWithExpiredCredentials: false,
          minimumCompletionPercentage: 100,
          requiredDocumentCategories: [],
          renewalReminderDaysBeforeExpiry: 30,
          statutoryDisclaimer:
            'Platform verification reflects review of submitted onboarding materials for marketplace readiness only and does not constitute statutory licensing, government certification, or legal authorization to practice architecture.',
          updatedAt: new Date(),
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
    return mapPolicy(created);
  }

  async upsertDefaultPolicy(
    patch: Partial<
      Omit<EligibilityPolicyEntity, 'id' | 'policyKey' | 'version' | 'updatedAt'>
    >,
    updatedBy: string
  ): Promise<EligibilityPolicyEntity> {
    await this.getDefaultPolicy();
    const updated = await EligibilityPolicyModel.findOneAndUpdate(
      { policyKey: 'default' },
      {
        $set: {
          ...patch,
          updatedBy,
          updatedAt: new Date(),
        },
        $inc: { version: 1 },
      },
      { returnDocument: 'after' }
    );
    if (!updated) {
      throw new Error('Failed to update default eligibility policy');
    }
    return mapPolicy(updated);
  }
}
