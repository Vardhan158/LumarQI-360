import { randomUUID } from 'node:crypto';
import { conditionalProjectRequirements, ownershipDocumentTypes, requireExpectedProjectDates, supportedProjectCurrencies, } from '../../../config.js';
import { CustomerProject, } from './models/CustomerProject.js';
import { CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE, INTENDED_USES, OWNERSHIP_TYPES, OWNERSHIP_TYPES_REQUIRING_COOWNERS, PROPERTY_TYPES, } from '../domain/projectCategories.js';
export function toCustomerProjectResponse(project) {
    const data = project.toObject();
    delete data.idempotencyKey;
    delete data.idempotencyPayloadHash;
    if (Array.isArray(data.ownershipDocuments)) {
        data.ownershipDocuments = data.ownershipDocuments.map((document) => {
            const safeDocument = { ...document };
            delete safeDocument.storageRef;
            return safeDocument;
        });
    }
    if (Array.isArray(data.projectRequirementDocuments)) {
        data.projectRequirementDocuments = data.projectRequirementDocuments.map((document) => {
            const safe = { ...document };
            delete safe.storageRef;
            return safe;
        });
    }
    return data;
}
const countryAddressRules = {
    IN: {
        stateRequired: true,
        postalRequired: true,
        postalPattern: /^\d{6}$/,
        postalLabel: 'Enter a valid six-digit Indian PIN code',
    },
    US: {
        stateRequired: true,
        postalRequired: true,
        postalPattern: /^\d{5}(?:-\d{4})?$/,
        postalLabel: 'Enter a valid US ZIP code',
    },
    CA: {
        stateRequired: true,
        postalRequired: true,
        postalPattern: /^[A-Z]\d[A-Z][ -]?\d[A-Z]\d$/i,
        postalLabel: 'Enter a valid Canadian postal code',
    },
    GB: {
        stateRequired: true,
        postalRequired: true,
        postalPattern: /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i,
        postalLabel: 'Enter a valid UK postcode',
    },
    AU: {
        stateRequired: true,
        postalRequired: true,
        postalPattern: /^\d{4}$/,
        postalLabel: 'Enter a valid four-digit Australian postcode',
    },
};
export function validateProjectAddress(input, allowIncomplete = false) {
    const source = input && typeof input === 'object' ? input : {};
    const address = Object.fromEntries(['addressLine1', 'addressLine2', 'country', 'stateProvince', 'city', 'postalCode'].map((field) => [
        field,
        typeof source[field] === 'string' ? source[field].trim() : '',
    ]));
    const fields = {};
    if (!allowIncomplete && !address.addressLine1)
        fields.addressLine1 = 'Address Line 1 is required';
    if (!allowIncomplete && !address.country)
        fields.country = 'Country is required';
    const rules = countryAddressRules[address.country];
    if (address.country && !rules) {
        fields.country = 'This country is not supported for project addresses';
    }
    if (rules) {
        if (rules.stateRequired && !address.stateProvince && !allowIncomplete) {
            fields.stateProvince = 'State or province is required';
        }
        if (rules.postalRequired && !address.postalCode && !allowIncomplete) {
            fields.postalCode = 'Postal code is required';
        }
        else if (address.postalCode && !rules.postalPattern.test(address.postalCode)) {
            fields.postalCode = rules.postalLabel;
        }
    }
    if (!address.city && !allowIncomplete)
        fields.city = 'City is required';
    return { address: Object.keys(fields).length ? undefined : address, fields };
}
export function formatProjectAddress(address) {
    const countryNames = {
        IN: 'India',
        US: 'United States',
        CA: 'Canada',
        GB: 'United Kingdom',
        AU: 'Australia',
    };
    return [
        address.addressLine1,
        address.addressLine2,
        address.city,
        address.stateProvince,
        address.postalCode,
        countryNames[address.country] || address.country,
    ]
        .filter(Boolean)
        .join(', ');
}
export function validatePlotInformation(input, allowIncomplete = false) {
    const source = input && typeof input === 'object' ? input : {};
    const fields = {};
    const plotShape = source.plotShape;
    const dimensionUnit = source.dimensionUnit;
    const areaUnit = source.areaUnit;
    const noPlotData = [
        plotShape,
        dimensionUnit,
        areaUnit,
        source.plotLength,
        source.plotWidth,
        source.totalPlotArea,
    ].every((value) => value === undefined || value === null || value === '');
    if (allowIncomplete && noPlotData)
        return { fields, value: {} };
    if (!['Rectangular', 'Square', 'Irregular'].includes(String(plotShape)) &&
        !(allowIncomplete && (plotShape === '' || plotShape == null))) {
        fields.plotShape = 'Select a supported plot shape';
    }
    if (!['Feet', 'Metres'].includes(String(dimensionUnit)) &&
        !(allowIncomplete && (dimensionUnit === '' || dimensionUnit == null))) {
        fields.dimensionUnit = 'Select Feet or Metres';
    }
    if (!['Square Feet', 'Square Metres'].includes(String(areaUnit)) &&
        !(allowIncomplete && (areaUnit === '' || areaUnit == null))) {
        fields.areaUnit = 'Select an area unit';
    }
    const parsePositive = (raw, field) => {
        if (raw === '' || raw === undefined || raw === null) {
            if (!allowIncomplete) {
                fields[field] = `${field === 'plotLength'
                    ? 'Plot length'
                    : field === 'plotWidth'
                        ? 'Plot width'
                        : 'Total plot area'} is required`;
            }
            return undefined;
        }
        const value = typeof raw === 'number' ? raw : Number(raw);
        if (!Number.isFinite(value) || value <= 0) {
            fields[field] = 'Enter a valid positive number';
            return undefined;
        }
        return value;
    };
    const lengthRaw = source.plotLength;
    const widthRaw = source.plotWidth;
    let plotLength;
    let plotWidth;
    if (plotShape === 'Rectangular' || plotShape === 'Square') {
        plotLength = parsePositive(lengthRaw, 'plotLength');
        plotWidth = parsePositive(widthRaw, 'plotWidth');
    }
    else if (plotShape === 'Irregular' &&
        ((lengthRaw !== '' && lengthRaw != null) || (widthRaw !== '' && widthRaw != null))) {
        plotLength = parsePositive(lengthRaw, 'plotLength');
        plotWidth = parsePositive(widthRaw, 'plotWidth');
    }
    if (plotShape === 'Square' &&
        plotLength !== undefined &&
        plotWidth !== undefined &&
        Math.abs(plotLength - plotWidth) > Math.max(1e-8, plotLength * 1e-8)) {
        fields.plotWidth = 'Square plots require equal length and width';
    }
    let totalPlotArea;
    if (plotShape === 'Rectangular' || plotShape === 'Square') {
        if (plotLength !== undefined &&
            plotWidth !== undefined &&
            ['Feet', 'Metres'].includes(String(dimensionUnit)) &&
            ['Square Feet', 'Square Metres'].includes(String(areaUnit))) {
            const squareMetres = plotLength * plotWidth * (dimensionUnit === 'Feet' ? 0.09290304 : 1);
            totalPlotArea = squareMetres * (areaUnit === 'Square Feet' ? 10.763910416709722 : 1);
            const suppliedArea = source.totalPlotArea === '' || source.totalPlotArea == null
                ? undefined
                : Number(source.totalPlotArea);
            if (suppliedArea !== undefined &&
                (!Number.isFinite(suppliedArea) ||
                    Math.abs(suppliedArea - totalPlotArea) > Math.max(0.01, totalPlotArea * 1e-6))) {
                fields.totalPlotArea = 'Area does not match the calculated dimensions';
            }
        }
    }
    else if (plotShape === 'Irregular') {
        totalPlotArea = parsePositive(source.totalPlotArea, 'totalPlotArea');
    }
    else if (allowIncomplete) {
        for (const [field, raw] of [
            ['plotLength', lengthRaw],
            ['plotWidth', widthRaw],
            ['totalPlotArea', source.totalPlotArea],
        ]) {
            if (raw !== undefined && raw !== null && raw !== '') {
                const value = Number(raw);
                if (!Number.isFinite(value) || value <= 0)
                    fields[field] = 'Enter a valid positive number';
                else if (field === 'plotLength')
                    plotLength = value;
                else if (field === 'plotWidth')
                    plotWidth = value;
                else
                    totalPlotArea = value;
            }
        }
    }
    if (totalPlotArea !== undefined && (!Number.isFinite(totalPlotArea) || totalPlotArea <= 0)) {
        fields.totalPlotArea = 'Enter a valid positive total plot area';
    }
    if (Object.keys(fields).length)
        return { fields };
    const plotSizeSqFt = totalPlotArea === undefined
        ? undefined
        : totalPlotArea * (areaUnit === 'Square Metres' ? 10.763910416709722 : 1);
    return {
        fields,
        value: {
            ...(['Rectangular', 'Square', 'Irregular'].includes(String(plotShape))
                ? { plotShape }
                : {}),
            ...(plotLength !== undefined ? { plotLength } : {}),
            ...(plotWidth !== undefined ? { plotWidth } : {}),
            ...(['Feet', 'Metres'].includes(String(dimensionUnit)) ? { dimensionUnit } : {}),
            ...(totalPlotArea !== undefined ? { totalPlotArea } : {}),
            ...(['Square Feet', 'Square Metres'].includes(String(areaUnit)) ? { areaUnit } : {}),
            ...(plotSizeSqFt !== undefined ? { plotSizeSqFt } : {}),
        },
    };
}
export function parseCalendarDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
        return undefined;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
        ? value
        : undefined;
}
export function validateBudgetTimeline(input, required, allowIncomplete = false, existingCurrency) {
    const fields = {};
    const value = {};
    const budgetRaw = input.totalBudget;
    if (budgetRaw === undefined || budgetRaw === null || budgetRaw === '') {
        if (required)
            fields.totalBudget = 'Estimated project budget is required';
    }
    else {
        const amount = typeof budgetRaw === 'number' ? budgetRaw : Number(budgetRaw);
        if (!Number.isFinite(amount) || amount <= 0) {
            fields.totalBudget = 'Enter a positive, finite estimated budget';
        }
        else {
            value.totalBudget = amount;
        }
    }
    const currency = typeof input.currency === 'string' ? input.currency.trim().toUpperCase() : '';
    if (!currency && (required || value.totalBudget !== undefined)) {
        fields.currency = 'Select a supported currency';
    }
    else if (currency &&
        !supportedProjectCurrencies.includes(currency) &&
        !(allowIncomplete && currency === existingCurrency)) {
        fields.currency = supportedProjectCurrencies.length
            ? 'Select a supported currency'
            : 'Currency selection is unavailable until supported currencies receive approval';
    }
    else if (currency) {
        value.currency = currency;
    }
    const startRaw = input.expectedStartDate;
    const completionRaw = input.expectedCompletionDate;
    const hasStart = startRaw !== undefined && startRaw !== null && startRaw !== '';
    const hasCompletion = completionRaw !== undefined && completionRaw !== null && completionRaw !== '';
    const expectedStartDate = hasStart ? parseCalendarDate(startRaw) : undefined;
    const expectedCompletionDate = hasCompletion ? parseCalendarDate(completionRaw) : undefined;
    if (required && requireExpectedProjectDates) {
        if (!hasStart)
            fields.expectedStartDate = 'Expected start date is required before final submission';
        if (!hasCompletion) {
            fields.expectedCompletionDate = 'Expected completion date is required before final submission';
        }
    }
    if (hasStart && !expectedStartDate)
        fields.expectedStartDate = 'Enter a valid start date';
    if (hasCompletion && !expectedCompletionDate) {
        fields.expectedCompletionDate = 'Enter a valid completion date';
    }
    if (hasStart !== hasCompletion) {
        if (!allowIncomplete) {
            if (!hasStart)
                fields.expectedStartDate = 'Enter a start date when a completion date is provided';
            if (!hasCompletion) {
                fields.expectedCompletionDate = 'Enter a completion date when a start date is provided';
            }
        }
    }
    if (allowIncomplete && expectedStartDate && !expectedCompletionDate) {
        value.expectedStartDate = expectedStartDate;
    }
    if (allowIncomplete && expectedCompletionDate && !expectedStartDate) {
        value.expectedCompletionDate = expectedCompletionDate;
    }
    if (expectedStartDate && expectedCompletionDate) {
        const startMs = Date.parse(`${expectedStartDate}T00:00:00Z`);
        const completionMs = Date.parse(`${expectedCompletionDate}T00:00:00Z`);
        if (completionMs <= startMs) {
            fields.expectedCompletionDate = 'Completion date must be later than the start date';
        }
        else {
            value.expectedStartDate = expectedStartDate;
            value.expectedCompletionDate = expectedCompletionDate;
            value.estimatedDurationDays = (completionMs - startMs) / 86_400_000;
        }
    }
    return { value, fields };
}
export const requirementTextFields = [
    'projectDescription',
    'projectObjectives',
    'architectureTheme',
    'architecturalPreferences',
    'structuralRequirements',
    'interiorDesignRequirements',
    'accessibilityRequirements',
    'additionalRequirementsNotes',
    'targetTimeline',
];
export const requirementListFields = [
    'roomRequirements',
    'materialPreferences',
    'amenities',
];
export function validateProjectRequirements(input, requiredFields = []) {
    const value = {};
    const fields = {};
    for (const field of requirementTextFields) {
        const raw = input[field];
        if (raw === undefined)
            continue;
        if (raw === null || raw === '') {
            value[field] = '';
            continue;
        }
        if (typeof raw !== 'string' || raw.trim().length > 5000) {
            fields[field] = 'Enter text up to 5,000 characters';
        }
        else {
            value[field] = raw.trim();
        }
    }
    for (const field of requirementListFields) {
        const raw = input[field];
        if (raw === undefined)
            continue;
        if (raw === null || raw === '') {
            value[field] = [];
            continue;
        }
        const items = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/\r?\n/) : null;
        if (!items ||
            items.length > 50 ||
            items.some((item) => typeof item !== 'string' || item.trim().length > 200)) {
            fields[field] = 'Enter up to 50 text items, each no longer than 200 characters';
        }
        else {
            value[field] = items.map((item) => item.trim()).filter(Boolean);
        }
    }
    if (input.numberOfFloors === '' || input.numberOfFloors === null)
        value.numberOfFloors = null;
    else if (input.numberOfFloors !== undefined) {
        const floors = Number(input.numberOfFloors);
        if (!Number.isInteger(floors) || floors < 1 || floors > 200) {
            fields.numberOfFloors = 'Enter a whole number of floors between 1 and 200';
        }
        else {
            value.numberOfFloors = floors;
        }
    }
    const conditionalFields = [
        ...(conditionalProjectRequirements[`propertyType:${String(input.propertyType || '')}`] || []),
        ...(conditionalProjectRequirements[`intendedUse:${String(input.intendedUse || '')}`] || []),
    ];
    for (const field of [...new Set([...requiredFields, ...conditionalFields])]) {
        const raw = input[field];
        if (field === 'numberOfFloors') {
            const floors = raw === '' || raw == null ? NaN : Number(raw);
            if (!Number.isInteger(floors) || floors < 1 || floors > 200) {
                fields[field] =
                    'Enter a whole number of floors between 1 and 200 before feasibility submission';
            }
        }
        else if (requirementListFields.includes(field)) {
            const items = Array.isArray(raw)
                ? raw
                : typeof raw === 'string'
                    ? raw.split(/\r?\n/)
                    : [];
            if (!items.some((item) => typeof item === 'string' && item.trim())) {
                fields[field] = 'This project requirement is required before feasibility submission';
            }
        }
        else if (field === 'projectRequirementDocuments') {
            if (!Array.isArray(raw) || raw.length === 0) {
                fields[field] = 'A supporting document is required before feasibility submission';
            }
        }
        else if (typeof raw !== 'string' || !raw.trim()) {
            fields[field] = 'This project requirement is required before feasibility submission';
        }
    }
    return { value, fields };
}
export function validateProjectBrief(input, allowIncomplete, existingCurrency) {
    const fields = {};
    const value = {};
    if (input.name !== undefined || !allowIncomplete) {
        if (typeof input.name !== 'string' || !input.name.trim()) {
            if (!allowIncomplete)
                fields.name = 'Project name is required';
            else
                value.name = '';
        }
        else {
            value.name = input.name.trim();
        }
    }
    if (input.propertyType !== undefined || !allowIncomplete) {
        if ((input.propertyType === '' || input.propertyType == null) && allowIncomplete) {
            value.propertyType = null;
        }
        else if (!PROPERTY_TYPES.includes(input.propertyType)) {
            fields.propertyType = 'Select a supported property type';
        }
        else {
            value.propertyType = input.propertyType;
        }
    }
    if (input.intendedUse !== undefined || !allowIncomplete) {
        if ((input.intendedUse === '' || input.intendedUse == null) && allowIncomplete) {
            value.intendedUse = null;
        }
        else if (!INTENDED_USES.includes(input.intendedUse)) {
            fields.intendedUse = 'Select a supported intended use';
        }
        else {
            value.intendedUse = input.intendedUse;
        }
    }
    if (input.ownershipType !== undefined || !allowIncomplete) {
        if ((input.ownershipType === '' || input.ownershipType == null) && allowIncomplete) {
            value.ownershipType = null;
        }
        else if (!OWNERSHIP_TYPES.includes(input.ownershipType)) {
            fields.ownershipType = 'Select a supported ownership type';
        }
        else {
            value.ownershipType = input.ownershipType;
        }
    }
    const addressResult = validateProjectAddress(input.address, allowIncomplete);
    Object.assign(fields, addressResult.fields);
    if (addressResult.address && (input.address !== undefined || !allowIncomplete)) {
        value.address = addressResult.address;
        value.location = formatProjectAddress(addressResult.address);
    }
    const plotResult = validatePlotInformation(input, allowIncomplete);
    Object.assign(fields, plotResult.fields);
    if (plotResult.value)
        Object.assign(value, plotResult.value);
    const budgetResult = validateBudgetTimeline(input, !allowIncomplete, allowIncomplete, existingCurrency);
    Object.assign(fields, budgetResult.fields);
    Object.assign(value, budgetResult.value);
    const requirementsResult = validateProjectRequirements(input);
    Object.assign(fields, requirementsResult.fields);
    Object.assign(value, requirementsResult.value);
    if (Object.keys(fields).length)
        return { value: {}, fields };
    return { value, fields };
}
export function snapshotProjectBrief(project) {
    const fields = [
        'name',
        'address',
        'location',
        'propertyType',
        'intendedUse',
        'ownershipType',
        'plotShape',
        'plotLength',
        'plotWidth',
        'dimensionUnit',
        'totalPlotArea',
        'areaUnit',
        'plotSizeSqFt',
        'totalBudget',
        'currency',
        'expectedStartDate',
        'expectedCompletionDate',
        'estimatedDurationDays',
        'projectDescription',
        'projectObjectives',
        'numberOfFloors',
        'architectureTheme',
        'architecturalPreferences',
        'structuralRequirements',
        'roomRequirements',
        'materialPreferences',
        'amenities',
        'interiorDesignRequirements',
        'accessibilityRequirements',
        'additionalRequirementsNotes',
        'targetTimeline',
    ];
    return Object.fromEntries(fields.map((field) => [field, project[field]]));
}
export const protectedCustomerProjectFields = [
    '_id',
    'id',
    'ownerId',
    'status',
    'currentPhase',
    'scopeApproved',
    'scopeApprovalStatus',
    'scopeVersion',
    'ownershipVerificationStatus',
    'titleEvidenceVerified',
    'coOwners',
    'ownershipDocuments',
    'projectRequirementDocuments',
    'approvedBaseCost',
    'feasibilityStatus',
    'feasibilityReviewerId',
    'feasibilityRemarks',
    'feasibilityConditions',
    'feasibilityHistory',
    'feasibilityReviewedRequirementsVersion',
    'submissionStatus',
    'submittedRequirementsVersion',
    'submittedAt',
    'submittedBy',
    'requirementsVersion',
    'requirementsHistory',
    'scopeVersions',
    'progressionHolds',
    'siteAssessmentRequiredInvestigations',
    'notifications',
    'activityLog',
    'projectDetailRevisionRequests',
    'idempotencyKey',
    'idempotencyPayloadHash',
    'estimatedDurationDays',
];
export const acceptedCustomerProjectFields = new Set([
    'name',
    'propertyType',
    'intendedUse',
    'ownershipType',
    'address',
    'plotShape',
    'plotLength',
    'plotWidth',
    'dimensionUnit',
    'totalPlotArea',
    'areaUnit',
    'plotSizeSqFt',
    'totalBudget',
    'currency',
    'expectedStartDate',
    'expectedCompletionDate',
    'projectDescription',
    'projectObjectives',
    'numberOfFloors',
    'architectureTheme',
    'architecturalPreferences',
    'structuralRequirements',
    'roomRequirements',
    'materialPreferences',
    'amenities',
    'interiorDesignRequirements',
    'accessibilityRequirements',
    'additionalRequirementsNotes',
    'targetTimeline',
    'reason',
    'impact',
    'scopeVersion',
    'revisionReason',
    'revisionImpact',
]);
export function validateNoProtectedFields(input) {
    const errors = Object.fromEntries(protectedCustomerProjectFields
        .filter((field) => Object.hasOwn(input, field))
        .map((field) => [
        field,
        'This field is managed by the system and cannot be submitted by a customer.',
    ]));
    for (const field of Object.keys(input)) {
        if (!acceptedCustomerProjectFields.has(field) && !Object.hasOwn(errors, field)) {
            errors[field] = 'This field is not accepted by the project brief API.';
        }
    }
    return errors;
}
export function rejectUnexpectedPayloadFields(input, allowed) {
    return Object.fromEntries(Object.keys(input || {})
        .filter((field) => !allowed.includes(field))
        .map((field) => [field, 'This field is not accepted for this action.']));
}
export function requirementSnapshot(project) {
    return {
        ...snapshotProjectBrief(project),
        projectRequirementDocuments: (project.projectRequirementDocuments || []).map((doc) => ({
            id: doc.id,
            category: doc.category,
            filename: doc.filename,
            sizeBytes: doc.sizeBytes,
            version: doc.version,
            requirementsVersion: doc.requirementsVersion,
        })),
        ...Object.fromEntries([...requirementTextFields, ...requirementListFields, 'numberOfFloors'].map((field) => [
            field,
            project[field],
        ])),
    };
}
export function scopeSnapshot(project, status, actorId, timestamp) {
    return {
        id: randomUUID(),
        scopeVersion: project.scopeVersion,
        requirementsVersion: project.requirementsVersion,
        brief: requirementSnapshot(project),
        feasibilityStatus: project.feasibilityStatus,
        feasibilityRemarks: project.feasibilityRemarks,
        feasibilityConditions: project.feasibilityConditions,
        feasibilityReviewedRequirementsVersion: project.feasibilityReviewedRequirementsVersion,
        ownershipVerificationStatus: project.ownershipVerificationStatus,
        ownershipDocuments: (project.ownershipDocuments || []).map((document) => ({
            id: document.id,
            documentType: document.documentType,
            filename: document.filename,
            version: document.version,
            verificationStatus: document.verificationStatus,
            reviewerRemarks: document.reviewerRemarks,
            reviewedBy: document.reviewedBy,
            reviewedAt: document.reviewedAt,
            coOwnerId: document.coOwnerId,
        })),
        coOwners: (project.coOwners || []).map((owner) => ({
            id: owner.id,
            fullName: owner.fullName,
            authorizationStatus: owner.authorizationStatus,
            reviewerRemarks: owner.reviewerRemarks,
            authorizationHistory: owner.authorizationHistory,
        })),
        status,
        approvedBy: actorId,
        approvedAt: timestamp,
    };
}
export function appendRequirementsVersion(project, actorId, action, previousValue) {
    const timestamp = new Date();
    project.requirementsVersion = Math.max(1, Number(project.requirementsVersion) || 1) + 1;
    project.requirementsHistory ||= [];
    project.requirementsHistory.push({
        version: project.requirementsVersion,
        action,
        actorId,
        timestamp,
        ...(previousValue ? { previousValue } : {}),
        value: requirementSnapshot(project),
    });
}
export function nextScopeVersion(version) {
    const match = /^v?(\d+)\.(\d+)$/.exec(version || '');
    return match ? `v${match[1]}.${Number(match[2]) + 1}` : 'v1.1';
}
export async function createCustomerProject(ownerId, key, payloadHash, values) {
    const project = new CustomerProject({
        ownerId,
        idempotencyKey: key,
        idempotencyPayloadHash: payloadHash,
        ...values,
        status: 'draft',
        submissionStatus: 'draft',
        currentPhase: 'onboarding',
        scopeApproved: false,
        scopeApprovalStatus: 'pending',
        scopeVersion: 'v1.0',
        requirementsVersion: 1,
        titleEvidenceVerified: false,
        ownershipVerificationStatus: 'Not Submitted',
        ownershipDocuments: [],
        coOwners: [],
        architects: [],
        contractors: [],
        drawings: [],
        rfis: [],
        boq: [],
        variationOrders: [],
        permits: [],
        materialRequisitions: [],
        milestones: [],
        dailyLogs: [],
        inspections: [],
        roomSpecs: [],
        paymentMilestones: [],
        completionVerified: false,
        handoverAccepted: false,
        warranties: [],
        customerResponses: [],
        activityLog: [
            {
                id: randomUUID(),
                action: 'Project draft created',
                description: 'A customer project draft was created.',
                actorId: ownerId,
                timestamp: new Date(),
            },
        ],
    });
    project.activityLog[0].projectId = project._id.toString();
    await project.save();
    return project;
}
export async function getCustomerProjects(userId) {
    return CustomerProject.find({ ownerId: userId }).sort({ createdAt: -1 });
}
export function appendProjectActivity(project, actorId, action, description) {
    project.activityLog ||= [];
    project.activityLog.push({
        id: randomUUID(),
        projectId: project._id.toString(),
        action,
        description,
        actorId,
        timestamp: new Date(),
    });
}
export function ownershipAuthorizationBlockers(project, ownershipType = project.ownershipType) {
    if (!OWNERSHIP_TYPES_REQUIRING_COOWNERS.includes(ownershipType)) {
        return null;
    }
    const owners = project.coOwners || [];
    if (!owners.length) {
        return 'Joint Ownership requires at least one co-owner with verified authorization.';
    }
    const documents = project.ownershipDocuments || [];
    const incomplete = owners.filter((owner) => {
        const evidence = documents.filter((document) => document.coOwnerId === owner.id && document.verificationStatus !== 'Superseded');
        return (owner.authorizationStatus !== 'Verified' ||
            !evidence.length ||
            evidence.some((document) => document.verificationStatus !== 'Verified'));
    });
    if (incomplete.length) {
        const labels = incomplete.map((owner) => `${String(owner.fullName || 'Co-owner')}: ${String(owner.authorizationStatus || 'Not Submitted')}`);
        return `Project progression is blocked until all co-owner authorizations are verified. ${labels.join('; ')}`;
    }
    return null;
}
export function progressionBlockers(project) {
    const blockers = [];
    const ownershipStatus = project.ownershipVerificationStatus || (project.titleEvidenceVerified ? 'Verified' : 'Not Submitted');
    const ownershipDocuments = (project.ownershipDocuments || []).filter((document) => !document.coOwnerId && document.verificationStatus !== 'Superseded');
    if (!ownershipDocuments.length ||
        ownershipStatus !== 'Verified' ||
        ownershipDocuments.some((document) => document.verificationStatus !== 'Verified')) {
        const currentStatus = !ownershipDocuments.length ? 'Not Submitted' : ownershipStatus;
        blockers.push({
            id: 'ownership_evidence',
            message: `Ownership evidence is ${currentStatus}. Submit required ownership documents and wait for authorized review.`,
        });
    }
    if (OWNERSHIP_TYPES_REQUIRING_COOWNERS.includes(project.ownershipType)) {
        const owners = project.coOwners || [];
        if (!owners.length) {
            blockers.push({
                id: 'co_owner_authorization',
                message: 'Joint Ownership requires verified authorization from every applicable co-owner.',
            });
        }
        for (const owner of owners) {
            if (owner.authorizationStatus !== 'Verified') {
                blockers.push({
                    id: `co_owner:${String(owner.id)}`,
                    message: `${String(owner.fullName || 'Co-owner')} authorization is ${String(owner.authorizationStatus || 'Not Submitted')}.`,
                });
            }
        }
    }
    const reviewedCurrentVersion = project.feasibilityReviewedRequirementsVersion === project.requirementsVersion &&
        project.submittedRequirementsVersion === project.requirementsVersion &&
        project.submissionStatus === 'reviewed';
    if (!['feasible', 'conditionally_feasible'].includes(String(project.feasibilityStatus)) ||
        !reviewedCurrentVersion) {
        blockers.push({
            id: 'feasibility_review',
            message: `Feasibility review is incomplete or stale for requirements version ${project.requirementsVersion}.`,
        });
    }
    for (const condition of project.feasibilityConditions || []) {
        if (condition.status !== 'satisfied') {
            blockers.push({
                id: `feasibility_condition:${String(condition.id)}`,
                message: `Feasibility condition remains ${String(condition.status || 'open')}: ${String(condition.text || 'Condition')}.`,
            });
        }
    }
    for (const investigation of project.siteAssessmentRequiredInvestigations || []) {
        if (investigation.requiredBeforeProgression !== false &&
            !['completed', 'waived'].includes(String(investigation.status))) {
            blockers.push({
                id: `site_assessment_investigation:${String(investigation.id)}`,
                message: `Required specialist investigation (${String(investigation.discipline || 'specialist')}) remains ${String(investigation.status || 'open')}: ${String(investigation.title || 'Investigation')} [${String(investigation.reportReference || 'Site Assessment')}].`,
            });
        }
    }
    return blockers;
}
export function projectProgressionBlockers(project, requireApprovedScope = false) {
    const blockers = progressionBlockers(project);
    if (requireApprovedScope && (!project.scopeApproved || project.scopeApprovalStatus !== 'approved')) {
        blockers.push({
            id: 'scope_approval',
            message: `Scope version ${project.scopeVersion} has not been approved.`,
        });
    }
    return blockers.length
        ? `Project progression is blocked: ${blockers.map((blocker) => blocker.message).join(' ')}`
        : null;
}
export async function synchronizeProgressionHolds(project, actorId) {
    const current = progressionBlockers(project);
    const now = new Date();
    const holds = Array.isArray(project.progressionHolds)
        ? project.progressionHolds
        : [];
    let changed = false;
    for (const blocker of current) {
        const existing = holds.find((hold) => hold.id === blocker.id && hold.status === 'active');
        if (!existing) {
            holds.push({
                id: blocker.id,
                status: 'active',
                reason: blocker.message,
                placedBy: actorId,
                placedAt: now,
            });
            changed = true;
            appendProjectActivity(project, actorId, 'Project progression hold placed', blocker.message);
            project.notifications ||= [];
            project.notifications.push({
                id: randomUUID(),
                type: 'progression_hold_placed',
                message: blocker.message,
                recipientId: project.ownerId,
                createdAt: now,
                readAt: null,
            });
            if (project.feasibilityReviewerId) {
                project.notifications.push({
                    id: randomUUID(),
                    type: 'progression_hold_placed',
                    message: blocker.message,
                    recipientId: project.feasibilityReviewerId,
                    createdAt: now,
                    readAt: null,
                });
            }
            else {
                project.notifications.push({
                    id: randomUUID(),
                    type: 'progression_hold_placed',
                    message: blocker.message,
                    recipientRole: 'admin',
                    createdAt: now,
                    readAt: null,
                });
            }
        }
    }
    for (const hold of holds) {
        if (hold.status !== 'active' || current.some((blocker) => blocker.id === hold.id))
            continue;
        hold.status = 'released';
        hold.releasedBy = actorId;
        hold.releasedAt = now;
        changed = true;
        appendProjectActivity(project, actorId, 'Project progression hold released', `A prerequisite was satisfied: ${String(hold.reason || hold.id)}.`);
        project.notifications ||= [];
        project.notifications.push({
            id: randomUUID(),
            type: 'progression_hold_released',
            message: `A project progression prerequisite was satisfied: ${String(hold.reason || hold.id)}.`,
            recipientId: project.ownerId,
            createdAt: now,
            readAt: null,
        });
        if (project.feasibilityReviewerId) {
            project.notifications.push({
                id: randomUUID(),
                type: 'progression_hold_released',
                message: `A project progression prerequisite was satisfied: ${String(hold.reason || hold.id)}.`,
                recipientId: project.feasibilityReviewerId,
                createdAt: now,
                readAt: null,
            });
        }
        else {
            project.notifications.push({
                id: randomUUID(),
                type: 'progression_hold_released',
                message: `A project progression prerequisite was satisfied: ${String(hold.reason || hold.id)}.`,
                recipientRole: 'admin',
                createdAt: now,
                readAt: null,
            });
        }
    }
    if (changed) {
        project.progressionHolds = holds;
        project.markModified('progressionHolds');
        await project.save();
    }
    return current;
}
export async function rejectIfProjectNotReady(project, actorId, res, requireApprovedScope = true) {
    const holds = await synchronizeProgressionHolds(project, actorId);
    const blocker = projectProgressionBlockers(project, requireApprovedScope);
    if (!blocker)
        return false;
    res.status(409).json({ error: blocker, code: 'PROJECT_PROGRESSION_BLOCKED', holds });
    return true;
}
export function validateCoOwnerInput(input) {
    const fullName = typeof input.fullName === 'string' ? input.fullName.trim() : '';
    const relationship = typeof input.relationshipToProperty === 'string' ? input.relationshipToProperty.trim() : '';
    const email = typeof input.emailAddress === 'string' ? input.emailAddress.trim().toLowerCase() : '';
    const mobile = typeof input.mobileNumber === 'string' ? input.mobileNumber.trim() : '';
    const fields = {};
    if (fullName.length < 2 || fullName.length > 120) {
        fields.fullName = 'Enter the co-owner full name (2–120 characters).';
    }
    if (relationship.length < 2 || relationship.length > 80) {
        fields.relationshipToProperty = 'Enter the relationship to the property.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        fields.emailAddress = 'Enter a valid email address.';
    }
    if (!/^\+?[\d\s().-]{7,20}$/.test(mobile) || mobile.replace(/\D/g, '').length < 7) {
        fields.mobileNumber = 'Enter a valid mobile number.';
    }
    let ownershipShare;
    if (input.ownershipShare !== undefined &&
        input.ownershipShare !== null &&
        input.ownershipShare !== '') {
        ownershipShare = Number(input.ownershipShare);
        if (!Number.isFinite(ownershipShare) || ownershipShare <= 0 || ownershipShare > 100) {
            fields.ownershipShare =
                'Ownership share must be greater than 0 and at most 100 percent.';
        }
    }
    if (Object.keys(fields).length)
        return { fields };
    return {
        value: {
            fullName,
            relationshipToProperty: relationship,
            emailAddress: email,
            mobileNumber: mobile,
            ownershipShare: ownershipShare ?? null,
        },
        fields,
    };
}
export const ownershipSupportedDocumentTypes = [
    ...new Set([...ownershipDocumentTypes, CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE]),
];
export function coOwnerEditingBlocker(project) {
    if (project.scopeApproved ||
        project.scopeApprovalStatus === 'approved' ||
        project.currentPhase !== 'onboarding' ||
        ['completed', 'cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold'].includes(String(project.status || '').toLowerCase())) {
        return 'Co-owner details can only be edited before scope approval. Request a project revision for later changes.';
    }
    return null;
}
