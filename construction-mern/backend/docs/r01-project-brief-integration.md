# R01 Project Brief Integration Architecture (`architect-selection` ↔ `project-requirements`)

## 1. Current State (Checkpoint 4)

The R01 [`project-requirements`](../apps/api/src/modules/project-requirements/domain/README.md) module is currently a modular-monolith scaffold (`domain/`, `application/`, `infrastructure/`, `presentation/`) with no implemented persistence or routes.

To enable customers to initiate verified architect engagements immediately in **R02 — Checkpoint 4** without introducing duplicate canonical `Project` entities, the [`architect-selection`](../apps/api/src/modules/architect-selection/index.ts) module stores **temporary R01 project brief fields** directly on [`ProjectRequestEntity`](../apps/api/src/modules/architect-selection/domain/types.ts#L50-L76) ([`ProjectRequestModel`](../apps/api/src/modules/architect-selection/infrastructure/models/ProjectRequestModel.ts)):

| Temporary Brief Field | Location | Purpose in Checkpoint 4 |
| --- | --- | --- |
| `projectName` | `ProjectRequestEntity.projectName` | Display title of the prospective project |
| `location` | `ProjectRequestEntity.location` | Site / municipality location for eligibility & scope assessment |
| `propertyType` | `ProjectRequestEntity.propertyType` | Residential, commercial, institutional, etc. |
| `requirements` | `ProjectRequestEntity.requirements` | Functional & spatial brief entered by customer |
| `scope` | `ProjectRequestEntity.scope` | Requested architectural service scope |
| `budget` | `ProjectRequestEntity.budget` (`minAmount`, `maxAmount`, `currency`, `notes`) | Indicative client budget envelope |
| `expectedTimeline` | `ProjectRequestEntity.expectedTimeline` | Target delivery schedule |
| `attachments` | `ProjectRequestEntity.attachments[]` | Supporting customer brief documents (site plan, survey PDFs/images) stored via `RequestDocumentStorage` |

Additionally, [`ProjectEngagementEntity`](../apps/api/src/modules/architect-selection/domain/types.ts#L105-L129) snapshots `projectName`, `location`, and `propertyType` alongside the mutually accepted offer terms (`agreedScope`, `agreedFee`, `agreedDeliverables`, `agreedTerms`, `estimatedDuration`) as an **immutable engagement contract snapshot**, rather than acting as the system-of-record for ongoing R01 project execution data.

Both `ProjectRequestEntity` and `ProjectEngagementEntity` correlate projects strictly by **`(tenantId, projectId)`** UUIDs — the same scoping keys used by the shared RBAC membership store ([`membershipStore`](../apps/api/src/shared/persistence/membership.ts)).

---

## 2. Target Canonical Integration (When R01 `project-requirements` Is Implemented)

### 2.1 Single Source of Truth (Zero Duplicate Project Records)
1. **`project-requirements` owns the canonical `Project` and `ProjectBrief` aggregates**, keyed by `(tenantId, projectId)` (and optional `briefId` / `briefVersion`).
2. **`architect-selection` NEVER owns or duplicates a `Project` collection.** It only references `(tenantId, projectId)` (and, once R01 is live, optional `projectBriefId` + `projectBriefVersion`) and stores engagement-specific records (`ProjectRequest`, `EngagementOffer`, `ProjectEngagement`, `ReplacementRequest`).

### 2.2 Anti-Corruption Port (`ProjectBriefReadPort`)
Consistent with the backend modular-monolith rules (`backend/scripts/check-boundaries.mjs`), cross-module communication MUST flow exclusively through each module's `index.ts` barrel and a domain port inside `architect-selection`:

```ts
// Future port in modules/architect-selection/domain/ports.ts
export interface CanonicalProjectBriefSnapshot {
  tenantId: string;
  projectId: string;
  briefId: string;
  briefVersion: number;
  ownerUserId: string;
  projectName: string;
  location: string;
  propertyType: string;
  requirements: string;
  scope: string;
  budget: ProjectBudgetInfo;
  expectedTimeline: string;
}

export interface ProjectBriefReadPort {
  getAuthorizedBriefForCustomer(
    customerUserId: string,
    tenantId: string,
    projectId: string
  ): Promise<CanonicalProjectBriefSnapshot | null>;
}
```

An infrastructure adapter (`modules/architect-selection/infrastructure/ProjectRequirementsBriefAdapter.ts`) will import the public service from `../../project-requirements/index.js` and supply `CanonicalProjectBriefSnapshot`.

### 2.3 Request Creation & Hydration Flow (Post-R01 Cutover)
1. **Creation (`createProjectRequest`)**:
   - Customer selects an existing R01 `(tenantId, projectId)` project brief (or legacy inline brief input during migration).
   - `ArchitectSelectionService` queries `ProjectBriefReadPort.getAuthorizedBriefForCustomer(customerUserId, tenantId, projectId)`, verifies ownership, and creates `ProjectRequest` linked to `(tenantId, projectId)` + `projectBriefId`/`projectBriefVersion`.
   - When `projectBriefId` is supplied, temporary brief fields in `ProjectRequest` act strictly as the point-in-time request snapshot (or are hydrated dynamically from `ProjectBriefReadPort`), preventing divergence if the customer updates their brief later while an older request is under review.
2. **Reads & Offers (`getArchitectProjectRequestDetail`, `getCustomerProjectRequestDetail`)**:
   - Read responses merge live canonical `Project` metadata (e.g., canonical `projectName`, `location`, R01 attachments) from `ProjectBriefReadPort` when `projectBriefId` is present, falling back cleanly to legacy `ProjectRequest` fields for pre-R01 records.
3. **RBAC Continuity**:
   - Because `ProjectRequest`, `ProjectEngagement`, and `Membership` already share the canonical `(tenantId, projectId)` tuple, activating an architect engagement in `architect-selection` immediately grants the architect scoped RBAC permissions (`project:read`, `project:engagement:read`, `project:deliverables:read`) on the exact canonical R01 project without data migration or duplicate project IDs.

### 2.4 Backward-Compatible Cutover & Deprecation Plan
1. **Phase 1 (Current — Checkpoint 4)**: Temporary brief fields are required on `POST /api/v1/customer/project-requests` and stored on `ProjectRequest`.
2. **Phase 2 (R01 `project-requirements` Launch)**: Add optional `projectBriefId` + `projectBriefVersion` to `ProjectRequestSchema` and make inline brief fields optional when `projectBriefId` is provided; resolve canonical brief via `ProjectBriefReadPort`.
3. **Phase 3 (Data Backfill & Cleanup)**: Backfill existing `(tenantId, projectId)` requests into canonical R01 `Project` records (preserving existing UUIDs), then enforce `projectBriefId` on all new requests without creating duplicate projects.
