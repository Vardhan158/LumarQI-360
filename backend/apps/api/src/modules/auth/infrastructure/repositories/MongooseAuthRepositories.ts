import mongoose from 'mongoose';
import { AuthDomainError } from '../../domain/errors.js';
import type {
  AuthAuditRepository,
  CreateOtpChallengeRecord,
  CreateSessionRecord,
  CreateUserRecord,
  OtpChallengeRepository,
  SessionRepository,
  UpdateUserPatch,
  UserRepository,
} from '../../domain/ports.js';
import type {
  AccountStatus,
  AuthAuditEntry,
  AuthProvider,
  OtpChallengeEntity,
  OtpChannel,
  OtpPurpose,
  SessionEntity,
  UserEntity,
  UserRole,
} from '../../domain/types.js';
import { AuthAuditLogModel } from '../models/AuthAuditLogModel.js';
import { OtpChallengeModel, type IOtpChallengeDocument } from '../models/OtpChallengeModel.js';
import { SessionModel, type ISessionDocument } from '../models/SessionModel.js';
import { UserModel, type IUserDocument } from '../models/UserModel.js';

function mapUser(doc: IUserDocument): UserEntity {
  const raw = doc as unknown as {
    phone?: string;
    pendingPhone?: string;
    isVerified?: boolean;
  };
  return {
    id: String(doc._id),
    name: doc.name ?? '',
    email: doc.email ?? '',
    mobileNumber: doc.mobileNumber ?? raw.phone,
    pendingMobileNumber: doc.pendingMobileNumber ?? raw.pendingPhone,
    passwordHash: doc.password,
    role: doc.role,
    status: doc.status ?? 'active',
    statusReason: doc.statusReason,
    suspendedAt: doc.suspendedAt,
    emailVerified: Boolean(doc.emailVerified ?? raw.isVerified),
    mobileVerified: Boolean(doc.mobileVerified ?? raw.isVerified),
    authProvider: doc.authProvider ?? 'local',
    providerSubject: doc.providerSubject,
    tokenVersion: doc.tokenVersion ?? 0,
    failedLoginAttempts: doc.failedLoginAttempts ?? 0,
    lockUntil: doc.lockUntil,
    lastLoginAt: doc.lastLoginAt,
    architectProfile: doc.architectProfile,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function mapOtpChallenge(doc: IOtpChallengeDocument): OtpChallengeEntity {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    channel: doc.channel,
    target: doc.target,
    purpose: doc.purpose,
    codeHash: doc.codeHash,
    attempts: doc.attempts,
    maxAttempts: doc.maxAttempts,
    expiresAt: doc.expiresAt,
    consumedAt: doc.consumedAt,
    createdAt: doc.createdAt,
  };
}

function mapSession(doc: ISessionDocument): SessionEntity {
  return {
    id: doc._id.toString(),
    sessionId: doc.sessionId,
    userId: doc.userId.toString(),
    tokenVersion: doc.tokenVersion,
    authProvider: doc.authProvider,
    ipAddress: doc.ipAddress,
    userAgent: doc.userAgent,
    expiresAt: doc.expiresAt,
    revokedAt: doc.revokedAt,
    revokedReason: doc.revokedReason,
    createdAt: doc.createdAt,
  };
}

export class MongooseUserRepository implements UserRepository {
  async findById(id: string): Promise<UserEntity | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await UserModel.findById(id).select('+password');
    return doc ? mapUser(doc) : null;
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    const doc = await UserModel.findOne({ email: email.toLowerCase().trim() })
      .select('+password')
      .exec();
    return doc ? mapUser(doc) : null;
  }

  async findByMobile(mobileNumber: string): Promise<UserEntity | null> {
    const doc = await UserModel.findOne({ mobileNumber }).select('+password').exec();
    return doc ? mapUser(doc) : null;
  }

  async findByEmailOrMobile(identifier: string): Promise<UserEntity | null> {
    const doc = await UserModel.findOne({
      $or: [{ email: identifier.toLowerCase().trim() }, { mobileNumber: identifier }],
    })
      .select('+password')
      .exec();
    return doc ? mapUser(doc) : null;
  }

  async findByProviderSubject(
    provider: AuthProvider,
    subject: string
  ): Promise<UserEntity | null> {
    const doc = await UserModel.findOne({ authProvider: provider, providerSubject: subject })
      .select('+password')
      .exec();
    return doc ? mapUser(doc) : null;
  }

  async create(data: CreateUserRecord): Promise<UserEntity> {
    try {
      const doc = await UserModel.create({
        name: data.name,
        email: data.email,
        mobileNumber: data.mobileNumber,
        password: data.passwordHash,
        role: data.role,
        status: data.status,
        emailVerified: data.emailVerified,
        mobileVerified: data.mobileVerified,
        authProvider: data.authProvider,
        providerSubject: data.providerSubject,
        architectProfile: data.architectProfile,
      });
      return mapUser(doc);
    } catch (err: unknown) {
      const mongoErr = err as { code?: number; keyPattern?: Record<string, unknown> };
      if (mongoErr?.code === 11000) {
        if (mongoErr.keyPattern?.mobileNumber) {
          throw new AuthDomainError(
            'An account with this mobile number already exists',
            409,
            'DUPLICATE_MOBILE'
          );
        }
        if (mongoErr.keyPattern?.email) {
          throw new AuthDomainError(
            'An account with this email already exists',
            409,
            'DUPLICATE_EMAIL'
          );
        }
      }
      throw err;
    }
  }

  async updateById(id: string, patch: UpdateUserPatch): Promise<UserEntity | null> {
    if (!mongoose.isValidObjectId(id)) return null;

    const updateDoc: Record<string, unknown> = {};
    const unsetDoc: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) continue;
      if (key === 'passwordHash') {
        updateDoc.password = value;
      } else if (value === null) {
        unsetDoc[key] = 1;
      } else {
        updateDoc[key] = value;
      }
    }

    const ops: Record<string, unknown> = {};
    if (Object.keys(updateDoc).length > 0) ops.$set = updateDoc;
    if (Object.keys(unsetDoc).length > 0) ops.$unset = unsetDoc;

    const doc = await UserModel.findByIdAndUpdate(id, ops, { new: true })
      .select('+password')
      .exec();
    return doc ? mapUser(doc) : null;
  }

  async incrementTokenVersion(id: string): Promise<UserEntity | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await UserModel.findByIdAndUpdate(
      id,
      { $inc: { tokenVersion: 1 } },
      { new: true }
    )
      .select('+password')
      .exec();
    return doc ? mapUser(doc) : null;
  }

  async list(filter?: { role?: UserRole; status?: AccountStatus }): Promise<UserEntity[]> {
    const query: Record<string, unknown> = {};
    if (filter?.role) query.role = filter.role;
    if (filter?.status) query.status = filter.status;
    const docs = await UserModel.find(query).sort({ createdAt: -1 }).exec();
    return docs.map(mapUser);
  }
}

export class MongooseOtpChallengeRepository implements OtpChallengeRepository {
  async create(data: CreateOtpChallengeRecord): Promise<OtpChallengeEntity> {
    const doc = await OtpChallengeModel.create({
      userId: new mongoose.Types.ObjectId(data.userId),
      channel: data.channel,
      target: data.target,
      purpose: data.purpose,
      codeHash: data.codeHash,
      maxAttempts: data.maxAttempts,
      expiresAt: data.expiresAt,
      attempts: 0,
    });
    return mapOtpChallenge(doc);
  }

  async findLatestActive(
    userId: string,
    channel: OtpChannel,
    purpose: OtpPurpose
  ): Promise<OtpChallengeEntity | null> {
    if (!mongoose.isValidObjectId(userId)) return null;
    const doc = await OtpChallengeModel.findOne({
      userId: new mongoose.Types.ObjectId(userId),
      channel,
      purpose,
      consumedAt: null,
    })
      .sort({ createdAt: -1 })
      .exec();
    return doc ? mapOtpChallenge(doc) : null;
  }

  async incrementAttempts(id: string): Promise<OtpChallengeEntity | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await OtpChallengeModel.findByIdAndUpdate(
      id,
      { $inc: { attempts: 1 } },
      { new: true }
    ).exec();
    return doc ? mapOtpChallenge(doc) : null;
  }

  async markConsumed(id: string, consumedAt: Date): Promise<void> {
    if (!mongoose.isValidObjectId(id)) return;
    await OtpChallengeModel.findByIdAndUpdate(id, { $set: { consumedAt } }).exec();
  }

  async invalidatePending(
    userId: string,
    channel: OtpChannel,
    purpose: OtpPurpose
  ): Promise<void> {
    if (!mongoose.isValidObjectId(userId)) return;
    await OtpChallengeModel.updateMany(
      {
        userId: new mongoose.Types.ObjectId(userId),
        channel,
        purpose,
        consumedAt: null,
      },
      { $set: { consumedAt: new Date() } }
    ).exec();
  }
}

export class MongooseSessionRepository implements SessionRepository {
  async create(data: CreateSessionRecord): Promise<SessionEntity> {
    const doc = await SessionModel.create({
      sessionId: data.sessionId,
      userId: new mongoose.Types.ObjectId(data.userId),
      tokenVersion: data.tokenVersion,
      authProvider: data.authProvider,
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
      expiresAt: data.expiresAt,
    });
    return mapSession(doc);
  }

  async findBySessionId(sessionId: string): Promise<SessionEntity | null> {
    const doc = await SessionModel.findOne({ sessionId }).exec();
    return doc ? mapSession(doc) : null;
  }

  async revokeBySessionId(sessionId: string, reason: string): Promise<boolean> {
    const res = await SessionModel.updateOne(
      { sessionId, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: reason } }
    ).exec();
    return res.modifiedCount > 0;
  }

  async revokeAllForUser(userId: string, reason: string): Promise<number> {
    if (!mongoose.isValidObjectId(userId)) return 0;
    const res = await SessionModel.updateMany(
      { userId: new mongoose.Types.ObjectId(userId), revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: reason } }
    ).exec();
    return res.modifiedCount;
  }

  async listActiveForUser(userId: string): Promise<SessionEntity[]> {
    if (!mongoose.isValidObjectId(userId)) return [];
    const docs = await SessionModel.find({
      userId: new mongoose.Types.ObjectId(userId),
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .sort({ createdAt: -1 })
      .exec();
    return docs.map(mapSession);
  }
}

export class MongooseAuthAuditRepository implements AuthAuditRepository {
  async record(entry: AuthAuditEntry): Promise<void> {
    await AuthAuditLogModel.create({
      userId:
        entry.userId && mongoose.isValidObjectId(entry.userId)
          ? new mongoose.Types.ObjectId(entry.userId)
          : undefined,
      actorId: entry.actorId,
      action: entry.action,
      outcome: entry.outcome,
      metadata: entry.metadata,
      ipAddress: entry.ipAddress,
      occurredAt: entry.occurredAt,
    });
  }
}
