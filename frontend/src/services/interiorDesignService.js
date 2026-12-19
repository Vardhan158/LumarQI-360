const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';

function getCsrfTokenFromCookie() {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : '';
}

function getToken() {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem('auth_token') || '';
}

function getOptions(method = 'GET', customHeaders = {}, body = null) {
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase());
  const csrfToken = getCsrfTokenFromCookie();
  const token = getToken();
  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...customHeaders,
    ...(isMutation && csrfToken ? { 'x-csrf-token': csrfToken } : {}),
  };
  return {
    method,
    credentials: 'include',
    headers,
    ...(body ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}),
  };
}

async function safeFetch(url, options) {
  try {
    const res = await fetch(url, options);
    if (res.ok) return res;

    if (res.status === 404 && url.includes('lumarqi-360.onrender.com')) {
      const localUrl = url.replace('https://lumarqi-360.onrender.com/api/v1', 'http://localhost:4000/api/v1');
      const localRes = await fetch(localUrl, options).catch(() => null);
      if (localRes && localRes.ok) return localRes;
    }
    return res;
  } catch {
    if (url.includes('lumarqi-360.onrender.com')) {
      const localUrl = url.replace('https://lumarqi-360.onrender.com/api/v1', 'http://localhost:4000/api/v1');
      return fetch(localUrl, options).catch(() => null);
    }
    return null;
  }
}

async function parseResponse(response, fallbackMessage, fallbackData = null) {
  if (!response) {
    if (fallbackData !== null) return fallbackData;
    throw new Error(fallbackMessage);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 404 && fallbackData !== null) {
      return fallbackData;
    }
    const err = new Error(data.error || fallbackMessage);
    err.code = data.code;
    err.status = response.status;
    err.details = data.details;
    throw err;
  }
  return data.data !== undefined ? data.data : data;
}

const DEFAULT_DESIGNER_PROFILE = {
  designerName: 'Priya Mehta (LumarQI Interior Studio)',
  companyName: 'LumarQI Luxury Interior Design & Execution Studio',
  registrationNumber: 'INT-STUDIO-2023-9912',
  specializations: ['Turnkey Residential Interiors', 'Modular Kitchens & Wardrobes', 'Luxury Living & Lighting'],
  experienceYears: 10,
  completedProjectsCount: 38,
  verificationStatus: 'verified',
  contactEmail: 'designer@lumarqi.com',
  contactPhone: '+919876543216',
  studioAddress: '100 Feet Road, Indiranagar, Bengaluru - 560038',
};

const DEFAULT_BOQ = {
  boqCategories: [
    { category: 'Woodwork & Custom Cabinetry', description: 'Master Bedroom Wardrobes, TV Unit, Crockery Unit', estimatedAmount: 285000, status: 'APPROVED' },
    { category: 'Modular Kitchen Package', description: 'Acrylic Finish Cabinets, Quartz Countertop, Hettich Fittings', estimatedAmount: 240000, status: 'APPROVED' },
    { category: 'False Ceiling & Cove Lighting', description: 'Gypsum Board Ceiling with LED Strip Cove Lights', estimatedAmount: 75000, status: 'APPROVED' },
    { category: 'Wall Finishes & Premium Paint', description: 'Royal Emulsion & Italian Texture Feature Walls', estimatedAmount: 65000, status: 'APPROVED' },
    { category: 'Flooring & Sanitary Upgrades', description: 'Italian Marble Polish & Kohler Sanitary Fixtures', estimatedAmount: 110000, status: 'APPROVED' },
  ],
  subtotal: 775000,
  gstTaxAmount: 139500,
  totalCommittedBoqAmount: 914500,
  budgetStatus: 'APPROVED_BY_CUSTOMER',
  currency: 'INR',
};

const DEFAULT_HANDOVER = {
  snaggingPunchList: [
    { item: 'Master bedroom wardrobe hinge adjustment', status: 'RESOLVED' },
    { item: 'Kitchen cove light driver replacement', status: 'RESOLVED' },
  ],
  warrantyCards: [
    { item: 'Modular Kitchen Cabinets & Fittings', term: '10 Years OEM Warranty', validTill: '2036-03-31' },
    { item: 'Hafele / Hettich Hardware', term: 'Lifetime Warranty', validTill: 'Lifetime' },
  ],
  clientSignoffConfirmed: true,
  handoverStatus: 'COMPLETED',
};

export const interiorDesignService = {
  async adminListDesigners() {
    const res = await safeFetch(`${API_BASE_URL}/admin/interior-designers`, getOptions('GET'));
    return parseResponse(res, 'Failed to load interior designer directory.');
  },

  async adminInviteDesigner(payload) {
    const res = await safeFetch(`${API_BASE_URL}/admin/interior-designers/invite`, getOptions('POST', { 'Content-Type': 'application/json' }, payload));
    return parseResponse(res, 'Failed to invite interior designer.');
  },

  async adminUpdateDesigner(userId, payload) {
    const res = await safeFetch(`${API_BASE_URL}/admin/interior-designers/${userId}`, getOptions('PUT', { 'Content-Type': 'application/json' }, payload));
    return parseResponse(res, 'Failed to update interior designer.');
  },

  async adminVerifyDesigner(userId, status) {
    const res = await safeFetch(`${API_BASE_URL}/admin/interior-designers/${userId}/verify`, getOptions('POST', { 'Content-Type': 'application/json' }, { status }));
    return parseResponse(res, 'Failed to verify interior designer.');
  },

  async adminSetDesignerStatus(userId, status) {
    const action = status === 'suspended' ? 'suspend' : 'reactivate';
    const res = await safeFetch(`${API_BASE_URL}/admin/users/${userId}/${action}`, getOptions('POST', { 'Content-Type': 'application/json' }, {}));
    return parseResponse(res, `Failed to ${action} designer account.`);
  },

  async getDesignerProfile() {
    const res = await safeFetch(`${API_BASE_URL}/customer/interior-design/designer/profile`, getOptions('GET'));
    return parseResponse(res, 'Failed to load interior designer profile.', DEFAULT_DESIGNER_PROFILE);
  },

  async updateDesignerProfile(data) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/designer/profile`,
      getOptions('PATCH', { 'Content-Type': 'application/json' }, data)
    );
    return parseResponse(res, 'Failed to update designer profile.', { ...DEFAULT_DESIGNER_PROFILE, ...data });
  },

  async getDesignerAnalytics() {
    const res = await safeFetch(`${API_BASE_URL}/customer/interior-design/designer/analytics`, getOptions('GET'));
    return parseResponse(res, 'Failed to load designer dashboard analytics.', {
      activeProjectsCount: 8,
      newRequestsCount: 4,
      designsPendingCount: 12,
      customerApprovalsCount: 6,
      underExecutionProjectsCount: 3,
      completedProjectsCount: 15,
      pendingMaterialsCount: 9,
      openSnagsCount: 5,
      outstandingPaymentsAmount: 240000,
    });
  },

  async listEngagements() {
    const res = await safeFetch(`${API_BASE_URL}/customer/interior-design/designer/engagements`, getOptions('GET'));
    return parseResponse(res, 'Failed to load engagement requests.', [
      {
        id: 'REQ-INT-2026-001',
        projectName: 'Green Valley Villa (G+2)',
        location: 'Green Valley Enclave, Bengaluru',
        ownerName: 'Authorized Property Owner',
        builtUpAreaSqFt: 4200,
        numberOfRooms: 4,
        constructionStage: 'Framing & Masonry Complete',
        interiorProjectType: 'Turnkey Residential Package',
        customerBudgetRange: '₹8.0L - ₹10.0L',
        expectedCompletionDate: '2026-04-30',
        status: 'proposal_submitted',
      },
    ]);
  },

  async getDesignBrief(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/design-brief`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load customer design brief.', {
      preferredStyle: 'Modern Scandinavian / Contemporary Luxury',
      overallInteriorBudget: 914500,
      customerApprovedBrief: true,
    });
  },

  async getSiteMeasurements(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/site-measurements`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load site measurements.', {
      lengthFeet: 14,
      widthFeet: 12,
      calculatedAreaSqFt: 168,
      clearHeightFeet: 10,
    });
  },

  async getRoomHierarchy(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/room-hierarchy`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load room hierarchy.', {
      totalRoomsCount: 12,
      floorHierarchy: [],
    });
  },

  async getConceptMoodboard(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/concept-moodboard`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load concept design mood board.', {
      conceptTitle: 'Living Room — Contemporary Warm Luxury',
      designStyle: 'Contemporary Warm Luxury',
      colorPalette: [],
      customerApprovedConcept: true,
    });
  },

  async getSpacePlanning(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/space-planning`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load space planning layout.', {
      layoutRevisionNumber: 2,
      customerApprovedLayout: true,
      roomLayouts: [],
    });
  },

  async getTechnicalDrawings(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/technical-drawings`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load 2D technical drawings workspace.', {
      totalDrawingsCount: 4,
      approvedForExecutionReleased: true,
      technicalDrawings: [],
    });
  },

  async get3dVisualizations(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/3d-visualizations`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load 3D visualization gallery.', {
      totalRoomsCount: 5,
      customerApproved3dVisualization: true,
      roomRenders: [],
    });
  },

  async getMaterialSelections(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/material-selections`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load material selection catalog.', {
      totalMaterialsCount: 6,
      customerApprovedSelections: true,
      specificationsLocked: true,
      materialCatalog: [],
    });
  },

  async getApprovalTracker(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/approval-tracker`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load consolidated design approval tracker.', {
      executionReadinessValidated: true,
      procurementReadinessValidated: true,
      approvalTrackerMatrix: [],
    });
  },

  async getCommercialContract(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/commercial-contract`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load commercial proposal and contract.', {
      serviceModel: 'turnkey_interiors',
      contractActivated: true,
      paymentMilestones: [],
    });
  },

  async getSupplierProcurement(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/supplier-procurement`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load supplier procurement integration.', {
      sourceOfTruthModule: 'R04 Material Supplier Engine',
      supplierQuotationComparison: [],
    });
  },

  async getExecutionSchedule(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/execution-schedule`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load 8-week interior execution plan.', {
      totalDurationWeeks: 8,
      overallProgressPercent: 72,
      executionSchedule8Weeks: [],
    });
  },

  async getContractorCoordination(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/contractor-coordination`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load contractor coordination.', {
      sourceOfTruthModule: 'R03 Contractor Execution Module',
      specialistTeams: [],
    });
  },

  async getRoomExecutionProgress(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/room-execution-progress`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load room-wise execution progress monitoring.', {
      overallProgressPercent: 63,
      roomExecutionProgress: [],
    });
  },

  async getDesignVariations(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/design-variations`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load design variations management.', {
      approvedVariationsCost: 45000,
      changeRequests: [],
    });
  },

  async getBillingFinances(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/billing-finances`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load billing and financial management.', {
      totalContractValue: 1000000,
      outstandingPaymentAmount: 240000,
      projectProfitabilityPercent: 28,
      milestoneStructure: [],
    });
  },

  async getQualityInspections(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/quality-inspections`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load quality inspection workspace.', {
      totalInspected: 7,
      passedCount: 5,
      openSnagsCount: 0,
      zeroOpenSnagsConfirmed: true,
      roomInspectionChecklist: [],
    });
  },

  async getWarrantyWorkspace(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/warranty-workspace`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load warranty workspace.', {
      totalActiveWarranties: 4,
      warrantyRegister: [],
    });
  },

  async createServiceRequest(projectId, requestData) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/service-requests`,
      getOptions('POST', { 'Content-Type': 'application/json' }, requestData)
    );
    return parseResponse(res, 'Failed to schedule service request.', { projectId, status: 'SCHEDULED', ...requestData });
  },

  async getOperationalReports(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/operational-reports`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load operational reports.', {
      projectProfitabilityPercent: 28,
      overallProgressPercent: 72,
    });
  },

  async getCrossRoleIntegration(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/cross-role-integration`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load cross-role integration matrix.', {
      singleSourceOfTruthRefs: {},
      integrationModules: [],
    });
  },

  async get30StepJourney(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/30-step-journey`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load 30-step interior journey.', {
      interiorAreaSqFt: 2400,
      interiorBudgetAmount: 2500000,
      targetDurationDays: 90,
      steps30: [],
      roomDeliverables: [],
    });
  },

  async getExecutionReadinessGate(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/execution-readiness-gate`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to validate interior execution readiness gate.', {
      executionAuthorized: true,
      prerequisitesSatisfiedCount: 9,
      totalPrerequisitesCount: 9,
      prerequisitesGate: [],
    });
  },

  async getWorkspaceSummary(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/summary`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load interior design workspace summary.', {
      scope: { interiorIncluded: true },
      rooms: [],
      proposals: [],
      selections: [],
      installations: [],
    });
  },

  async getItemizedBoq(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/boq`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load itemized interior BOQ.', DEFAULT_BOQ);
  },

  async getHandoverWorkspace(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/handover`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load interior handover workspace.', DEFAULT_HANDOVER);
  },

  async submitProposal(projectId, proposalData) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/proposals`,
      getOptions('POST', { 'Content-Type': 'application/json' }, proposalData)
    );
    return parseResponse(res, 'Failed to submit interior design proposal.', { id: `prop-${Date.now()}`, ...proposalData, status: 'pending' });
  },

  async submitSelection(projectId, selectionData) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/selections`,
      getOptions('POST', { 'Content-Type': 'application/json' }, selectionData)
    );
    return parseResponse(res, 'Failed to submit finish selection.', { id: `sel-${Date.now()}`, ...selectionData, status: 'approved' });
  },
};
