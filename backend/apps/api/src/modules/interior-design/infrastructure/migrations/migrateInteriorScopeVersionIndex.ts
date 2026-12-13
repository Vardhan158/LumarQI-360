import { InteriorScopeModel } from '../models/InteriorScopeModel.js';

/**
 * Deployment migration only. It preserves unversioned legacy rows without
 * inferring scope-version associations from projectId alone, and never
 * approves a scope or invents installation requirements.
 */
export async function migrateInteriorScopeVersionIndex(): Promise<void> {
  try {
    await InteriorScopeModel.createCollection();
  } catch (err: unknown) {
    const mongoErr = err as { code?: number; codeName?: string } | null;
    if (mongoErr?.code !== 48 && mongoErr?.codeName !== 'NamespaceExists') throw err;
  }
  const duplicates = await InteriorScopeModel.aggregate([
    { $group: { _id: { tenantId: '$tenantId', projectId: '$projectId', scopeVersion: '$scopeVersion' }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } }, { $limit: 1 },
  ]);
  if (duplicates.length) throw new Error('Interior scope migration stopped: duplicate project and scope-version rows require manual reconciliation.');

  const indexes = await InteriorScopeModel.collection.indexes();
  for (const index of indexes) {
    if (index.unique && index.key && Object.keys(index.key).length === 1 && index.key.projectId === 1 && index.name) await InteriorScopeModel.collection.dropIndex(index.name);
  }
  await InteriorScopeModel.collection.createIndex(
    { tenantId: 1, projectId: 1, scopeVersion: 1 },
    { unique: true, name: 'uniq_interior_scope_version' },
  );
}
