import { InteriorAcceptanceModel } from '../models/InteriorAcceptanceModel.js';
/**
 * Run once during deployment after MongoDB is connected. It only replaces the
 * two legacy unique indexes that prevented preserving decision history across
 * corrected proposal versions or resubmission rounds.
 */
export async function migrateInteriorAcceptanceDecisionIndexes() {
    const collection = InteriorAcceptanceModel.collection;
    try {
        await InteriorAcceptanceModel.createCollection();
    }
    catch (err) {
        const mongoErr = err;
        if (mongoErr?.code !== 48 && mongoErr?.codeName !== 'NamespaceExists')
            throw err;
    }
    const incomplete = await collection.countDocuments({ $or: [
            { tenantId: { $exists: false } }, { projectId: { $exists: false } }, { scopeVersion: { $exists: false } },
            { proposalReference: { $exists: false } }, { proposalVersion: { $exists: false } }, { decisionRound: { $exists: false } },
            { acceptedByUserId: { $exists: false } }, { decision: { $exists: false } }, { timestamp: { $exists: false } },
        ] });
    if (incomplete)
        throw new Error(`Acceptance index migration stopped: ${incomplete} existing decisions lack required lifecycle metadata; reconcile them from verified records before migration.`);
    const duplicateRounds = await collection.aggregate([
        { $group: { _id: { tenantId: '$tenantId', projectId: '$projectId', scopeVersion: '$scopeVersion', proposalReference: '$proposalReference', proposalVersion: '$proposalVersion', decisionRound: '$decisionRound' }, count: { $sum: 1 } } },
        { $match: { count: { $gt: 1 } } }, { $limit: 1 },
    ]).toArray();
    if (duplicateRounds.length)
        throw new Error('Acceptance index migration stopped: duplicate decision rounds exist; resolve them using persisted decision history before index creation.');
    const indexes = await collection.indexes();
    const obsoleteKeys = [
        ['projectId'],
        ['tenantId', 'projectId', 'scopeVersion', 'proposalVersion'],
        ['tenantId', 'projectId', 'scopeVersion', 'proposalReference', 'proposalVersion'],
    ];
    for (const index of indexes) {
        if (!index.unique || !index.key)
            continue;
        const keys = Object.keys(index.key);
        if (obsoleteKeys.some((obsolete) => obsolete.length === keys.length && obsolete.every((key, position) => keys[position] === key))) {
            if (index.name)
                await collection.dropIndex(index.name);
        }
    }
    await collection.createIndex({ tenantId: 1, projectId: 1, scopeVersion: 1, proposalReference: 1, proposalVersion: 1, decisionRound: 1 }, { unique: true, name: 'uniq_interior_acceptance_decision_round' });
}
