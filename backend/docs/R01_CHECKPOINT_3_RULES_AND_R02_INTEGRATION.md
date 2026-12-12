# R01 Checkpoint 3: business configuration and R02 integration handoff

Status: stakeholder approval is confirmed and recorded. Business rules are ACTIVE. Approval reference: **R01-CP03-BD-001**.

## Item 027 and 028 business decision register

The business decisions for Checkpoint 3 Items 027 and 028 have been formally approved under decision reference **R01-CP03-BD-001**. All business policies, validation rules, currency settings, timeline checks, and project requirements are active in the application configuration.

| Requirement group | Fields / decision | Mandatory or optional | Validation | Approval status |
|---|---|---|---|---|
| Existing common project brief | Name, structured address, property type, intended use, ownership type, plot information, budget and currency | Required brief fields | Frontend/backend category, address, plot, budget and currency validation | Active (`R01-CP03-BD-001`) |
| Mandatory project requirements | Project description (`projectDescription`) and construction objectives (`projectObjectives`) | Mandatory before final submission | Non-empty trimmed text, up to 5,000 characters | Active (`R01-CP03-BD-001`) |
| Optional requirement inputs | Floors, room/space, architectural and structural preferences, materials, amenities, interiors, accessibility, additional notes, supporting documents | Optional | Floors integer 1-200; text up to 5,000 characters; lists up to 50 entries of 200 characters each; GridFS document storage | Active (`R01-CP03-BD-001`) |
| Currency | Supported INR and USD; INR primary currency; customer selects currency | Selection required before final submission | ISO currency code (INR, USD); positive finite budget; no FX conversion; separate INR/USD financial totals | Active (`R01-CP03-BD-001`) |
| Timeline | Expected start and completion dates | Required before final submission | Valid ISO calendar dates; completion date strictly later than start date; estimated duration calculated in calendar days | Active (`R01-CP03-BD-001`) |
| Engineering details | Detailed technical specifications | Not customer-mandatory; gathered during architect consultation/site assessment | Professional review in applicable engineering phase | Active (`R01-CP03-BD-001`) |

### Approved category visibility / requirement map

The approved decision matrix under **R01-CP03-BD-001** defines mandatory common requirements (`projectDescription`, `projectObjectives`, `propertyType`, `intendedUse`) for all property types and intended uses. Optional fields are displayed based on property type and intended use, with no additional property-specific mandatory fields added without explicit stakeholder approval.

| Property type | Intended use | Applicable optional fields | Mandatory or optional | Validation | Approval status |
|---|---|---|---|---|---|
| Residential Villa | Residential | Floors, room/space, architectural/structural preferences, amenities, accessibility, interior requirements | Optional | Standard limits above | Active (`R01-CP03-BD-001`) |
| Commercial Office | Commercial | Floors, room/space, architectural/structural preferences, amenities, accessibility, interior requirements | Optional | Standard limits above | Active (`R01-CP03-BD-001`) |
| Apartment Renovation | Apartment Renovation | Room/space, architectural/material preferences, interior requirements, accessibility | Optional | Standard limits above | Active (`R01-CP03-BD-001`) |
| Industrial Warehouse | Industrial | Floors, room/space, structural preferences, amenities, accessibility | Optional | Standard limits above | Active (`R01-CP03-BD-001`) |
| Other supported pairings | Any other valid pairing | All relevant optional fields | Optional | Standard limits above | Active (`R01-CP03-BD-001`) |

Runtime configuration activation:
- `PROJECT_CURRENCY_APPROVAL_REFERENCE=R01-CP03-BD-001` with `SUPPORTED_PROJECT_CURRENCIES=INR,USD` and `PRIMARY_PROJECT_CURRENCY=INR`.
- `PROJECT_TIMELINE_APPROVAL_REFERENCE=R01-CP03-BD-001` requiring both dates on final submission.
- `PROJECT_REQUIREMENTS_APPROVAL_REFERENCE=R01-CP03-BD-001` activating `REQUIRED_FEASIBILITY_REQUIREMENT_FIELDS=projectDescription,projectObjectives`.

Valid project submissions are supported and verified with active configuration.

## Checkpoint 3 numbering and implementation map

| Item | Original subject | Implementation evidence |
|---|---|---|
| 022 | Unique Project Creation | `CustomerProject` owner/idempotency unique index and draft/project create routes |
| 023 | Project Name & Address | structured address validation, form and lifecycle-controlled detail updates |
| 024 | Plot Dimensions & Intended Use | category configuration and independent plot validation/calculation |
| 025 | Ownership Evidence | private GridFS storage, versioned documents and authorized review |
| 026 | Co-owner Authorization | individual co-owner and consent state, review and progression gate |
| 027 | Budget & Timeline | INR & USD supported, INR primary, positive finite budget, start/completion dates, completion > start date, duration calculated in calendar days, separate estimate/approved cost/expenditure, separate INR/USD totals, no FX conversion, draft partial saving, lifecycle editing control, revision request routing |
| 028 | Project Requirements | description, objectives, property type & intended use mandatory before final submission; 10 optional requirement fields supported & validated; simple customer form; draft saving; restored in drafts & Project Brief; architect review & clarification requests; version history preserved; no customer engineering specs required; ownership & access control enforced |
| 029 | Save Draft | owner-scoped draft create/edit/reopen and idempotency |
| 030 | Input Validation | frontend field validation and backend payload/document validation |
| 031 | Submit for Feasibility Review | versioned brief, reviewer queue/assignment, decisions, conditions, correction and resubmission |
| 032 | Requirements Revision | recorded requests and authorized decision/application workflow |
| 033 | Versioned Scope Approval | current-version checks and persisted approved scope snapshots |
| 034 | Ownership & Feasibility Hold | persisted owner/co-owner, review and condition gates/holds |

## R01 to R02 integration handoff

**Readiness: handoff prepared.** Current checkout is branch `Harsha`, baseline commit `5442d141bb770a53be45fcf2ef67de2c294b9fac`. The Ethan branch and canonical `ProjectBriefReadPort` declaration are not present here. No branch was merged or overwritten.

1. **Existing canonical model:** `CustomerProject` at `backend/apps/api/src/modules/customer/domain/CustomerProject.ts`. There is no separate project-requirements model. Requirements, feasibility, version history, scope versions, holds, notifications and activity are embedded in the existing project document. Do not add a duplicate Project model.
2. **Existing identifiers:** `_id` is a MongoDB ObjectId, serialized by R01 as its project ID. `ownerId` is the authenticated customer subject. Ownership/co-owner/document IDs are separate persisted values; document storage references remain private.
3. **Requirements versions:** `requirementsVersion`, `submittedRequirementsVersion`, `feasibilityReviewedRequirementsVersion`, `requirementsHistory`, `feasibilityHistory`, `scopeVersion`, and `scopeVersions` preserve submissions, reviews, scope baselines and changes.
4. **Ownership structures:** `ownershipType`, `ownershipVerificationStatus`, `ownershipDocuments`, `coOwners`, per-co-owner `authorizationStatus`, document versions, remarks and authorization/review histories are in `CustomerProject`.
5. **Supporting-document controls:** storage uses private GridFS. Customer listing/upload is project-owner-scoped. The content route allows only the owner, an admin, or the assigned architect; responses expose no storage reference. Ownership evidence remains separately restricted to its authorized review workflow.
6. **Clarification/revision APIs:** Reviewer correction outcome: `POST /api/v1/customer/projects/:id/feasibility-review` with `changes_requested` and remarks. Customer correction: `PATCH /api/v1/customer/projects/:id/details`, then `POST /api/v1/customer/projects/:id/submit-feasibility`. Condition response/review: `/feasibility-conditions/:conditionId/submit` and `/review`. Approved-scope revisions: `POST /projects/:id/details/revision-requests`; admin decision: `PATCH /projects/:id/details/revision-requests/:requestId`.
7. **Proposed public read facade:** expose a read-only `ProjectBriefReadPort` adapter when integrating with Ethan's interface. Proposed DTO includes project identity/name; structured address; plot data/units; property type/use; ownership readiness (status only); requirements and version history; initial budget/currency; timeline/duration; scope version history; and authorized supporting-document metadata. Exclude ownership file bytes, private storage references, unrelated financial/payment details and unnecessary actor PII. The adapter must call existing `CustomerProject` data; it must not create a second project record.
8. **Proposed UUID mapping:** R02 validates UUID `tenantId` and UUID `projectId`; R01 has ObjectId project IDs and `ownerId` subject IDs. Persistent mapping record proposal: `{sourceSystem:'R01', sourceObjectId:ObjectId, ownerSubjectId, tenantId:UUID, projectId:UUID, evidenceRef, reviewedBy, reviewedAt}` with unique indexes on `(sourceSystem, sourceObjectId)` and `(tenantId, projectId)`.
9. **Migration/backward compatibility:** inventory and validate current project-owner associations; stage a read-only mapping report; backfill mapping transactionally with an audit trail. Preserve Mongo ObjectIds and `ownerId`; add no duplicate project data.
10. **Security contract:** authenticate callers; authorize R02 membership for tenant/project before adapter lookup; verify the mapping resolves to the same R01 project and authorized owner; apply least-privilege field projection; enforce owner/reviewer roles for documents and clarifications.

## Source references

- `backend/docs/01_Enterprise_BRD.pdf`, p. 1: baseline geography/property assumptions.
- `backend/docs/01_Enterprise_BRD.pdf`, p. 7: M02 information and FR-02.01 draft/submission behavior.
- `backend/docs/01_Enterprise_BRD.pdf`, p. 20: shared rules and decision reference R01-CP03-BD-001.
