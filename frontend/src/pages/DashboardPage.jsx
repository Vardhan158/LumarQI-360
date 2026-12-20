import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { customerService } from '../services/customerService';
import { CustomerDashboardView } from '../components/customer/CustomerDashboardView';
import { OverviewTab } from '../components/customer/OverviewTab';
import { RequirementsTab } from '../components/customer/RequirementsTab';
import { BiddingTab } from '../components/customer/BiddingTab';
import { PlansAndContractsTab } from '../components/customer/PlansAndContractsTab';
import { ApprovalsProcurementTab } from '../components/customer/ApprovalsProcurementTab';
import { ExecutionQualityTab } from '../components/customer/ExecutionQualityTab';
import { InteriorDesignTab } from '../components/customer/InteriorDesignTab';
import { FinancialsTab } from '../components/customer/FinancialsTab';
import { HandoverWarrantyTab } from '../components/customer/HandoverWarrantyTab';
import { VaultAuditTab } from '../components/customer/VaultAuditTab';
import { ApprovalsHub } from '../components/customer/ApprovalsHub';
import { SupportHub } from '../components/customer/SupportHub';
import { ProfileView } from '../components/customer/ProfileView';
import { FeasibilityReviewPanel } from '../components/customer/FeasibilityReviewPanel';
import { NotificationsPanel } from '../components/customer/NotificationsPanel';
import { ProjectLifecycleTabs } from '../components/customer/ProjectLifecycleTabs';
import { Button } from '../components/Button';
import { InputField } from '../components/InputField';
import { AREA_UNITS, DIMENSION_UNITS, INTENDED_USES, OWNERSHIP_TYPES, PLOT_SHAPES, PROPERTY_TYPES } from '../config/projectCategories';
import { Grid2x2, Building2, Handshake, ClipboardCheck, CreditCard, Folder, Bell, Headset, UserRound, ClipboardList, ChevronLeft, Menu, X, ChevronDown, Check } from 'lucide-react';

function DashboardIcon({ name }) {
  const iconMap = {
    'grid-2x2': Grid2x2,
    'building-2': Building2,
    'handshake': Handshake,
    'clipboard-check': ClipboardCheck,
    'credit-card': CreditCard,
    'folder': Folder,
    'bell': Bell,
    'headset': Headset,
    'user-round': UserRound,
    'clipboard-list': ClipboardList
  };

  const IconComponent = iconMap[name] || ClipboardList;
  return <IconComponent size={18} className="shrink-0" />;
}

function requestErrorMessage(error, section) {
  if (error?.message === 'Failed to fetch' || error instanceof TypeError) {
    return `Could not connect to load ${section}. Check your connection and retry.`;
  }
  return error?.message || `Could not load ${section}. Please retry.`;
}

function requireArray(data, section) {
  if (!Array.isArray(data)) throw new Error(`The server returned unavailable ${section} data.`);
  if (data.some((item) => !item || typeof item !== 'object')) {
    throw new Error(`The server returned incomplete ${section} records.`);
  }
  return data;
}

const supportedAddressCountries = [
  { value: 'IN', label: 'India' }, { value: 'US', label: 'United States' },
  { value: 'CA', label: 'Canada' }, { value: 'GB', label: 'United Kingdom' },
  { value: 'AU', label: 'Australia' },
];
function validateAddress(address, allowIncomplete = false) {
  const value = Object.fromEntries(Object.entries(address || {}).map(([key, item]) => [key, typeof item === 'string' ? item.trim() : '']));
  const fields = {};
  if (!allowIncomplete && !value.addressLine1) fields.addressLine1 = 'Address Line 1 is required';
  if (!allowIncomplete && !value.country) fields.country = 'Country is required';
  if (value.country && !supportedAddressCountries.some((country) => country.value === value.country)) fields.country = 'Select a supported country';
  if (!allowIncomplete && !value.stateProvince) fields.stateProvince = 'State or province is required';
  if (!allowIncomplete && !value.city) fields.city = 'City is required';
  const postalRules = { IN: [/^\d{6}$/, 'Enter a valid six-digit Indian PIN code'], US: [/^\d{5}(?:-\d{4})?$/, 'Enter a valid US ZIP code'], CA: [/^[A-Z]\d[A-Z][ -]?\d[A-Z]\d$/i, 'Enter a valid Canadian postal code'], GB: [/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i, 'Enter a valid UK postcode'], AU: [/^\d{4}$/, 'Enter a valid four-digit Australian postcode'] };
  if (value.country && postalRules[value.country]) {
    if (!value.postalCode) {
      if (!allowIncomplete) fields.postalCode = 'Postal code is required';
    } else if (!postalRules[value.country][0].test(value.postalCode)) fields.postalCode = postalRules[value.country][1];
  }
  return { value, fields };
}

function AddressFields({ value, onChange, errors = {} }) {
  const fields = [
    ['addressLine1', 'Address Line 1', true, 'Enter street address'],
    ['addressLine2', 'Address Line 2', false, 'Apartment, unit, or suite (optional)'],
    ['country', 'Country', true, ''], ['stateProvince', 'State / Province', true, 'Enter state or province'],
    ['city', 'City', true, 'Enter city'], ['postalCode', 'Postal Code', true, 'Enter postal code'],
  ];
  return fields.map(([key, label, required, placeholder]) => (
    <InputField key={key} label={label} type={key === 'country' ? 'select' : 'text'}
      options={key === 'country' ? [{ value: '', label: 'Select a supported country' }, ...supportedAddressCountries] : []}
      placeholder={placeholder} value={value?.[key] || ''}
      onChange={(event) => onChange((previous) => ({ ...previous, [key]: event.target.value }))}
      required={required} error={errors[key]} />
  ));
}

function calculatedPlotArea(plot) {
  const length = Number(plot.plotLength);
  const width = Number(plot.plotWidth);
  if (!['Rectangular', 'Square'].includes(plot.plotShape) || !DIMENSION_UNITS.includes(plot.dimensionUnit) || !AREA_UNITS.includes(plot.areaUnit) || !Number.isFinite(length) || length <= 0 || !Number.isFinite(width) || width <= 0) return '';
  const squareMetres = length * width * (plot.dimensionUnit === 'Feet' ? 0.09290304 : 1);
  const area = squareMetres * (plot.areaUnit === 'Square Feet' ? 10.763910416709722 : 1);
  return Number.isFinite(area) ? String(Math.round(area * 10000) / 10000) : '';
}

function validatePlotInformation(plot, allowIncomplete = false) {
  if (allowIncomplete) {
    const fields = {};
    const value = {};
    const noData = ['plotShape', 'dimensionUnit', 'areaUnit', 'plotLength', 'plotWidth', 'totalPlotArea'].every((key) => plot?.[key] === undefined || plot?.[key] === null || plot?.[key] === '');
    if (noData) return { fields, value };
    const shape = plot?.plotShape;
    const dimensionUnit = plot?.dimensionUnit;
    const areaUnit = plot?.areaUnit;
    if (shape !== undefined && shape !== null && shape !== '' && !PLOT_SHAPES.includes(shape)) fields.plotShape = 'Select a plot shape';
    if (dimensionUnit !== undefined && dimensionUnit !== null && dimensionUnit !== '' && !DIMENSION_UNITS.includes(dimensionUnit)) fields.dimensionUnit = 'Select a dimension unit';
    if (areaUnit !== undefined && areaUnit !== null && areaUnit !== '' && !AREA_UNITS.includes(areaUnit)) fields.areaUnit = 'Select an area unit';
    if (PLOT_SHAPES.includes(shape)) value.plotShape = shape;
    if (DIMENSION_UNITS.includes(dimensionUnit)) value.dimensionUnit = dimensionUnit;
    if (AREA_UNITS.includes(areaUnit)) value.areaUnit = areaUnit;
    const positive = (raw, key, label) => {
      if (raw === undefined || raw === null || raw === '') return undefined;
      const number = Number(raw);
      if (!Number.isFinite(number) || number <= 0) { fields[key] = `${label} must be a positive number`; return undefined; }
      value[key] = number;
      return number;
    };
    const length = positive(plot?.plotLength, 'plotLength', 'Plot length');
    const width = positive(plot?.plotWidth, 'plotWidth', 'Plot width');
    if (shape === 'Square' && length !== undefined && width !== undefined && Math.abs(length - width) > Math.max(1e-8, length * 1e-8)) fields.plotWidth = 'Square plots require equal length and width';
    let area;
    if (['Rectangular', 'Square'].includes(shape) && length !== undefined && width !== undefined && DIMENSION_UNITS.includes(dimensionUnit) && AREA_UNITS.includes(areaUnit)) {
      area = Number(calculatedPlotArea({ ...plot, plotLength: length, plotWidth: width }));
      const suppliedArea = plot.totalPlotArea === '' || plot.totalPlotArea == null ? undefined : Number(plot.totalPlotArea);
      if (suppliedArea !== undefined && (!Number.isFinite(suppliedArea) || Math.abs(suppliedArea - area) > Math.max(0.01, area * 1e-6))) fields.totalPlotArea = 'Area does not match the calculated dimensions';
    } else if (shape === 'Irregular' || !PLOT_SHAPES.includes(shape)) {
      area = positive(plot?.totalPlotArea, 'totalPlotArea', 'Total plot area');
    }
    if (area !== undefined && Number.isFinite(area) && area > 0) {
      value.totalPlotArea = area;
      value.plotSizeSqFt = areaUnit === 'Square Metres' ? area * 10.763910416709722 : area;
    }
    return { fields, value };
  }
  const fields = {};
  const value = { ...plot };
  if (!PLOT_SHAPES.includes(value.plotShape)) fields.plotShape = 'Select a plot shape';
  if (!DIMENSION_UNITS.includes(value.dimensionUnit)) fields.dimensionUnit = 'Select a dimension unit';
  if (!AREA_UNITS.includes(value.areaUnit)) fields.areaUnit = 'Select an area unit';
  const parsePositive = (input, key, label, required = true) => {
    if ((input === '' || input === undefined || input === null) && !required) return undefined;
    const number = input === '' || input === undefined || input === null ? NaN : Number(input);
    if (!Number.isFinite(number) || number <= 0) {
      fields[key] = `${label} must be a positive number`;
      return undefined;
    }
    return number;
  };
  const needsDimensions = ['Rectangular', 'Square'].includes(value.plotShape);
  const hasOptionalDimensions = value.plotShape === 'Irregular' && (value.plotLength !== '' || value.plotWidth !== '');
  const plotLength = parsePositive(value.plotLength, 'plotLength', 'Plot length', needsDimensions || (hasOptionalDimensions && value.plotLength !== ''));
  const plotWidth = parsePositive(value.plotWidth, 'plotWidth', 'Plot width', needsDimensions || (hasOptionalDimensions && value.plotWidth !== ''));
  if (value.plotShape === 'Square' && plotLength && plotWidth && Math.abs(plotLength - plotWidth) > Math.max(1e-8, plotLength * 1e-8)) {
    fields.plotWidth = 'Square plots require equal length and width';
  }
  const area = needsDimensions ? calculatedPlotArea(value) : parsePositive(value.totalPlotArea, 'totalPlotArea', 'Total plot area');
  if (needsDimensions && !area && !fields.plotLength && !fields.plotWidth) fields.totalPlotArea = 'Area could not be calculated from dimensions and units';
  const numericArea = Number(area);
  if (area && (!Number.isFinite(numericArea) || numericArea <= 0)) fields.totalPlotArea = 'Total plot area must be a positive number';
  return {
    fields,
    value: {
      plotShape: value.plotShape,
      plotLength,
      plotWidth,
      dimensionUnit: value.dimensionUnit,
      totalPlotArea: area ? numericArea : undefined,
      areaUnit: value.areaUnit,
      plotSizeSqFt: area ? numericArea * (value.areaUnit === 'Square Metres' ? 10.763910416709722 : 1) : undefined,
    },
  };
}

const projectRequirementTextFields = [
  'projectDescription', 'projectObjectives', 'architectureTheme', 'architecturalPreferences',
  'structuralRequirements', 'interiorDesignRequirements', 'accessibilityRequirements', 'additionalRequirementsNotes',
];
const projectRequirementListFields = ['roomRequirements', 'materialPreferences', 'amenities'];

function validateProjectRequirementInputs(data, requiredFields = []) {
  const fields = {};
  for (const field of projectRequirementTextFields) {
    const value = data?.[field];
    if (value !== undefined && value !== null && typeof value !== 'string') fields[field] = 'Enter text up to 5,000 characters';
    else if (typeof value === 'string' && value.trim().length > 5000) fields[field] = 'Enter text up to 5,000 characters';
  }
  for (const field of projectRequirementListFields) {
    const value = data?.[field];
    if (value === undefined || value === null || value === '') continue;
    const entries = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/\r?\n/) : null;
    if (!entries || entries.length > 50 || entries.some((entry) => typeof entry !== 'string' || entry.trim().length > 200)) {
      fields[field] = 'Enter up to 50 text items, each no longer than 200 characters';
    }
  }
  const floors = data?.numberOfFloors;
  if (floors !== undefined && floors !== null && floors !== '') {
    const number = Number(floors);
    if (!Number.isInteger(number) || number < 1 || number > 200) fields.numberOfFloors = 'Enter a whole number of floors between 1 and 200';
  }
  for (const field of [...new Set(requiredFields)]) {
    if (field === 'projectRequirementDocuments') {
      if (!Array.isArray(data?.projectRequirementDocuments) || data.projectRequirementDocuments.length === 0) fields[field] = 'A supporting document is required before feasibility submission';
    } else if (projectRequirementListFields.includes(field)) {
      const value = data?.[field];
      const entries = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/\r?\n/) : [];
      if (!entries.some((entry) => typeof entry === 'string' && entry.trim())) fields[field] = 'This requirement is required before feasibility submission';
    } else if (field === 'numberOfFloors') {
      const number = Number(data?.[field]);
      if (!Number.isInteger(number) || number < 1 || number > 200) fields[field] = 'Enter a whole number of floors between 1 and 200 before feasibility submission';
    } else if (typeof data?.[field] !== 'string' || !data[field].trim()) {
      fields[field] = 'This requirement is required before feasibility submission';
    }
  }
  return fields;
}

function PlotFields({ value, onChange, errors = {} }) {
  const shapeOptions = [{ value: '', label: 'Select plot shape' }, ...PLOT_SHAPES.map((shape) => ({ value: shape, label: shape }))];
  const dimensionOptions = [{ value: '', label: 'Select dimension unit' }, ...DIMENSION_UNITS.map((unit) => ({ value: unit, label: unit }))];
  const areaOptions = [{ value: '', label: 'Select area unit' }, ...AREA_UNITS.map((unit) => ({ value: unit, label: unit }))];
  const rectangular = ['Rectangular', 'Square'].includes(value.plotShape);
  return <>
    <InputField label="Plot Shape" type="select" options={shapeOptions} value={value.plotShape} onChange={(event) => onChange((previous) => ({ ...previous, plotShape: event.target.value }))} required error={errors.plotShape} />
    <InputField label="Plot Length" type="number" placeholder="Enter plot length" value={value.plotLength} onChange={(event) => onChange((previous) => ({ ...previous, plotLength: event.target.value }))} required={rectangular} error={errors.plotLength} />
    <InputField label="Plot Width" type="number" placeholder="Enter plot width" value={value.plotWidth} onChange={(event) => onChange((previous) => ({ ...previous, plotWidth: event.target.value }))} required={rectangular} error={errors.plotWidth} />
    <InputField label="Dimension Unit" type="select" options={dimensionOptions} value={value.dimensionUnit} onChange={(event) => onChange((previous) => ({ ...previous, dimensionUnit: event.target.value }))} required error={errors.dimensionUnit} />
    <InputField label="Total Plot Area" type="number" placeholder={rectangular ? 'Calculated from dimensions' : 'Enter total area for the irregular plot'} value={rectangular ? calculatedPlotArea(value) : value.totalPlotArea} onChange={(event) => onChange((previous) => ({ ...previous, totalPlotArea: event.target.value }))} required error={errors.totalPlotArea} disabled={rectangular} />
    <InputField label="Area Unit" type="select" options={areaOptions} value={value.areaUnit} onChange={(event) => onChange((previous) => ({ ...previous, areaUnit: event.target.value }))} required error={errors.areaUnit} />
  </>;
}

export function DashboardPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [sidebarOpen, setSidebarOpen] = useState(() => typeof window === 'undefined' || window.innerWidth >= 768);
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const [projects, setProjects] = useState([]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [projectsError, setProjectsError] = useState(null);
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [approvalsLoaded, setApprovalsLoaded] = useState(false);
  const [approvalsError, setApprovalsError] = useState(null);
  const [approvalsLoading, setApprovalsLoading] = useState(true);
  const [recentActivities, setRecentActivities] = useState([]);
  const [recentActivitiesLoaded, setRecentActivitiesLoaded] = useState(false);
  const [recentActivitiesError, setRecentActivitiesError] = useState(null);
  const [recentActivitiesLoading, setRecentActivitiesLoading] = useState(true);
  const [financialSummary, setFinancialSummary] = useState(null);
  const [financialSummaryLoaded, setFinancialSummaryLoaded] = useState(false);
  const [financialSummaryError, setFinancialSummaryError] = useState(null);
  const [financialSummaryLoading, setFinancialSummaryLoading] = useState(true);

  // URL search params sync helper
  const updateUrlParams = useCallback((nav, subtab, projId) => {
    const params = new URLSearchParams();
    if (nav) params.set('nav', nav);
    if (subtab && nav === 'my_projects') params.set('subtab', subtab);
    if (projId) params.set('projectId', projId);
    setSearchParams(params, { replace: true });
  }, [setSearchParams]);

  // Main Workspace Navigation & State with URL parameter persistence
  const [activeNavState, setActiveNavState] = useState(() => searchParams.get('nav') || 'dashboard');
  const [activeLifecycleSubtabState, setActiveLifecycleSubtabState] = useState(() => searchParams.get('subtab') || 'overview');
  const [selectedProjectIdState, setSelectedProjectIdState] = useState(() => searchParams.get('projectId') || null);
  const [focusOwnershipUpload, setFocusOwnershipUpload] = useState(false);

  const activeNav = activeNavState;
  const activeLifecycleSubtab = activeLifecycleSubtabState;
  const selectedProjectId = selectedProjectIdState;

  useEffect(() => {
    const urlNav = searchParams.get('nav');
    const urlSubtab = searchParams.get('subtab');
    if (urlNav && urlNav !== activeNavState) setActiveNavState(urlNav);
    if (urlSubtab && urlSubtab !== activeLifecycleSubtabState) setActiveLifecycleSubtabState(urlSubtab);
  }, [activeLifecycleSubtabState, activeNavState, searchParams]);

  const setActiveNav = useCallback((navId, subtab = null) => {
    const isLifecycleSubtab = ['requirements', 'bidding', 'plans', 'approvals_module', 'execution', 'interior', 'financials', 'handover'].includes(navId);
    const targetNav = isLifecycleSubtab ? 'my_projects' : navId;
    const targetSubtab = isLifecycleSubtab ? navId : (subtab || 'overview');

    setActiveNavState(targetNav);
    if (targetNav === 'my_projects') {
      setActiveLifecycleSubtabState(targetSubtab);
    }
    updateUrlParams(targetNav, targetSubtab, selectedProjectIdState);
  }, [selectedProjectIdState, updateUrlParams]);

  const setActiveLifecycleSubtab = useCallback((subtabId) => {
    setActiveLifecycleSubtabState(subtabId);
    updateUrlParams('my_projects', subtabId, selectedProjectIdState);
  }, [selectedProjectIdState, updateUrlParams]);

  const setSelectedProjectId = useCallback((id) => {
    setSelectedProjectIdState(id);
    updateUrlParams(activeNavState, activeLifecycleSubtabState, id);
  }, [activeNavState, activeLifecycleSubtabState, updateUrlParams]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // New Project Modal State
  const [showNewModal, setShowNewModal] = useState(false);
  const [createProjectError, setCreateProjectError] = useState(null);
  const [createIdempotencyKey, setCreateIdempotencyKey] = useState(null);
  const [newProjectData, setNewProjectData] = useState({
    name: '',
    category: '',
    propertyType: '',
    intendedUse: '',
    ownershipType: '',
    existingConstructionDetails: '',
    address: { addressLine1: '', addressLine2: '', country: '', stateProvince: '', city: '', postalCode: '' },
    plotShape: '', plotLength: '', plotWidth: '', dimensionUnit: '', totalPlotArea: '', areaUnit: '',
    totalBudget: '', currency: '', expectedStartDate: '', expectedCompletionDate: '', projectDescription: '', projectObjectives: '',
    numberOfFloors: '', architectureTheme: '', architecturalPreferences: '', structuralRequirements: '', roomRequirements: '',
    materialPreferences: '', amenities: '', interiorDesignRequirements: '', accessibilityRequirements: '', additionalRequirementsNotes: '',
  });
  const [createFieldErrors, setCreateFieldErrors] = useState({});
  const [editingProjectDetails, setEditingProjectDetails] = useState(false);
  const [projectDetailsForm, setProjectDetailsForm] = useState(null);
  const [projectDetailsErrors, setProjectDetailsErrors] = useState({});
  const [projectDetailsError, setProjectDetailsError] = useState(null);
  const [projectDetailsSuccess, setProjectDetailsSuccess] = useState(null);
  const [savingProjectDetails, setSavingProjectDetails] = useState(false);
  const [requestingProjectDetailsRevision, setRequestingProjectDetailsRevision] = useState(false);
  const [creating, setCreating] = useState(false);
  const [projectCurrencies, setProjectCurrencies] = useState([]);
  const [projectCategories, setProjectCategories] = useState([]);
  const [requireExpectedProjectDates, setRequireExpectedProjectDates] = useState(false);
  const [conditionalProjectRequirements, setConditionalProjectRequirements] = useState({});
  const [conditionalRequirementVisibility, setConditionalRequirementVisibility] = useState({});
  const [requiredFeasibilityRequirementFields, setRequiredFeasibilityRequirementFields] = useState([]);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await customerService.getProjects();
      const list = requireArray(res.data, 'project');
      setProjects(list);
      setProjectsLoaded(true);
      setProjectsError(null);
      setError(null);

      const urlProjId = searchParams.get('projectId');
      const validUrlProj = urlProjId && list.find(p => p._id === urlProjId);
      if (validUrlProj) {
        setSelectedProjectIdState(validUrlProj._id);
      } else if (list.length > 0 && !selectedProjectIdState) {
        setSelectedProjectIdState(list[0]._id);
      }
    } catch (err) {
      setProjectsError(requestErrorMessage(err, 'projects'));
    } finally {
      setLoading(false);
    }
  }, [selectedProjectIdState, searchParams]);

  const fetchPendingApprovals = useCallback(async () => {
    setApprovalsLoading(true);
    try {
      const res = await customerService.getPendingApprovals();
      setPendingApprovals(requireArray(res.data, 'approval'));
      setApprovalsLoaded(true);
      setApprovalsError(null);
    } catch (err) {
      setApprovalsError(requestErrorMessage(err, 'approvals'));
    } finally {
      setApprovalsLoading(false);
    }
  }, []);

  const fetchRecentActivities = useCallback(async () => {
    setRecentActivitiesLoading(true);
    try {
      const res = await customerService.getAuditTrail();
      setRecentActivities(requireArray(res.data, 'recent activity'));
      setRecentActivitiesLoaded(true);
      setRecentActivitiesError(null);
    } catch (err) {
      setRecentActivitiesError(requestErrorMessage(err, 'recent activity'));
    } finally {
      setRecentActivitiesLoading(false);
    }
  }, []);

  const fetchFinancialSummary = useCallback(async () => {
    setFinancialSummaryLoading(true);
    try {
      const res = await customerService.getFinancialSummary();
      const validAmounts = (records) => Array.isArray(records) && records.every((record) =>
        record && typeof record === 'object' && record.amount !== null && record.amount !== undefined && Number.isFinite(Number(record.amount)));
      if (!validAmounts(res.data?.paidByCurrency) || !validAmounts(res.data?.outstandingByCurrency)) {
        throw new Error('The server returned unavailable financial data.');
      }
      setFinancialSummary(res.data);
      setFinancialSummaryLoaded(true);
      setFinancialSummaryError(null);
    } catch (err) {
      setFinancialSummaryError(requestErrorMessage(err, 'financial summary'));
    } finally {
      setFinancialSummaryLoading(false);
    }
  }, []);

  const refreshProjectRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await customerService.getProjects();
      const list = requireArray(res.data, 'project');
      setProjects(list);
      setProjectsLoaded(true);
      setProjectsError(null);
    } catch (err) {
      setProjectsError(requestErrorMessage(err, 'projects'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
    fetchPendingApprovals();
    fetchRecentActivities();
    fetchFinancialSummary();
  }, [fetchProjects, fetchPendingApprovals, fetchRecentActivities, fetchFinancialSummary]);

  useEffect(() => {
    let mounted = true;
    customerService.getProjectConfig().then((response) => {
      if (mounted && Array.isArray(response.data?.projectCategories)) {
        setProjectCategories(response.data.projectCategories.map((category) => ({ value: category, label: category })));
      }
      if (mounted && Array.isArray(response.data?.currencies) && response.data.currencies.length) setProjectCurrencies(response.data.currencies);
      if (mounted) {
        const primary = typeof response.data?.primaryCurrency === 'string' ? response.data.primaryCurrency : '';
        setRequireExpectedProjectDates(response.data?.requireExpectedProjectDates === true);
        if (primary && response.data?.currencies?.includes(primary)) setNewProjectData((previous) => previous.currency ? previous : { ...previous, currency: primary });
      }
      if (mounted && response.data?.conditionalProjectRequirements && typeof response.data.conditionalProjectRequirements === 'object') setConditionalProjectRequirements(response.data.conditionalProjectRequirements);
      if (mounted && response.data?.conditionalProjectRequirementVisibility && typeof response.data.conditionalProjectRequirementVisibility === 'object') setConditionalRequirementVisibility(response.data.conditionalProjectRequirementVisibility);
      if (mounted && Array.isArray(response.data?.feasibilityRequiredFields)) setRequiredFeasibilityRequirementFields(response.data.feasibilityRequiredFields);
    }).catch(() => {});
    return () => { mounted = false; };
  }, []);

  const isConditionalRequirement = (data, field) => [
    ...(conditionalProjectRequirements[`propertyType:${data?.propertyType || ''}`] || []),
    ...(conditionalProjectRequirements[`intendedUse:${data?.intendedUse || ''}`] || []),
  ].includes(field);
  const isRequirementRequired = (data, field) => requiredFeasibilityRequirementFields.includes(field) || isConditionalRequirement(data, field);
  const isRequirementVisible = (data, field) => {
    if (isRequirementRequired(data, field)) return true;
    const selectors = Object.entries(conditionalRequirementVisibility).filter(([, fields]) => Array.isArray(fields) && fields.includes(field)).map(([selector]) => selector);
    if (!selectors.length) return true;
    return selectors.some((selector) => selector === `propertyType:${data?.propertyType || ''}` || selector === `intendedUse:${data?.intendedUse || ''}`);
  };

  useEffect(() => {
    const refreshFinancialSummary = () => {
      if (document.visibilityState === 'visible') {
        fetchFinancialSummary();
        refreshProjectRecords();
        fetchPendingApprovals();
        fetchRecentActivities();
      }
    };
    document.addEventListener('visibilitychange', refreshFinancialSummary);
    const refreshInterval = window.setInterval(refreshFinancialSummary, 30000);
    return () => {
      document.removeEventListener('visibilitychange', refreshFinancialSummary);
      window.clearInterval(refreshInterval);
    };
  }, [fetchFinancialSummary, refreshProjectRecords, fetchPendingApprovals, fetchRecentActivities]);

  const activeProject = projects.find((p) => p._id === selectedProjectId) || projects[0];

  const handleSelectProject = async (id) => {
    setSelectedProjectId(id);
    try {
      const res = await customerService.getProject(id);
      setProjects((current) => current.map((project) => project._id === id ? res.data : project));
    } catch (err) {
      setError(err.message || 'Failed to load project details');
    }
  };

  const refreshCustomerProjectAndApprovals = async (id) => {
    await Promise.all([handleSelectProject(id), fetchPendingApprovals()]);
  };

  const handleOpenProjectAction = async (projectId, actionTab) => {
    setSelectedProjectId(projectId);
    if (actionTab === 'requirements') {
      setFocusOwnershipUpload(true);
      setActiveNav('requirements');
    } else {
      setFocusOwnershipUpload(false);
      setActiveNav(actionTab === 'overview' ? 'my_projects' : actionTab);
    }
    await handleSelectProject(projectId);
  };

  const handleOpenApproval = async (approval) => {
    setActiveLifecycleSubtab(approval.targetTab);
    setActiveNav('my_projects');
    await handleSelectProject(approval.projectId);
  };

  const handleOpenCreateModal = () => {
    setCreateProjectError(null);
    setCreateIdempotencyKey(globalThis.crypto.randomUUID());
    setShowNewModal(true);
  };

  const handleCreateProject = async (e, saveDraft = false) => {
    e.preventDefault();
    if (creating) return;
    const { value: address, fields } = validateAddress(newProjectData.address, saveDraft);
    const { value: plotInfo, fields: plotErrors } = validatePlotInformation(newProjectData, saveDraft);
    const formErrors = { ...fields, ...plotErrors, ...validateProjectRequirementInputs(newProjectData) };
    if (!saveDraft) {
      if (!newProjectData.name.trim()) formErrors.name = 'Project name is required';
      if (!PROPERTY_TYPES.some((type) => type.value === newProjectData.propertyType)) formErrors.propertyType = 'Select a supported property type';
      if (!INTENDED_USES.some((use) => use.value === newProjectData.intendedUse)) formErrors.intendedUse = 'Select a supported intended use';
      if (!OWNERSHIP_TYPES.some((type) => type.value === newProjectData.ownershipType)) formErrors.ownershipType = 'Select an ownership type';
      if (!projectCategories.some((category) => category.value === newProjectData.category)) formErrors.category = 'Select a supported project category';
      if (!Number.isFinite(Number(newProjectData.totalBudget)) || Number(newProjectData.totalBudget) <= 0) formErrors.totalBudget = 'Enter a positive estimated budget';
      if (!projectCurrencies.includes(newProjectData.currency)) formErrors.currency = projectCurrencies.length ? 'Select a supported currency' : 'Currency selection is unavailable until supported currencies receive approval';
      if (Boolean(newProjectData.expectedStartDate) !== Boolean(newProjectData.expectedCompletionDate)) formErrors.expectedCompletionDate = 'Enter both expected project dates';
      if (requireExpectedProjectDates && !newProjectData.expectedStartDate && !newProjectData.expectedCompletionDate) {
        formErrors.expectedStartDate = 'Expected start date is required before final submission';
        formErrors.expectedCompletionDate = 'Expected completion date is required before final submission';
      }
      if (newProjectData.expectedStartDate && newProjectData.expectedCompletionDate && new Date(`${newProjectData.expectedCompletionDate}T00:00:00`) <= new Date(`${newProjectData.expectedStartDate}T00:00:00`)) formErrors.expectedCompletionDate = 'Completion date must be later than the start date';
    }
    setCreateFieldErrors(formErrors);
    if (Object.keys(formErrors).length) return;
    setCreateProjectError(null);
    setCreating(true);
    try {
      const idempotencyKey = createIdempotencyKey || globalThis.crypto.randomUUID();
      if (!createIdempotencyKey) setCreateIdempotencyKey(idempotencyKey);
      const payload = { ...newProjectData, name: newProjectData.name.trim(), address, ...plotInfo };
      const res = saveDraft
        ? await customerService.saveProjectDraft(payload, idempotencyKey)
        : await customerService.createProject(payload, idempotencyKey);
      const created = res.data;
      if (!created?._id) throw new Error('Project was saved but the server did not return its project ID.');

      try {
        const projectsResponse = await customerService.getProjects();
        const refreshedProjects = projectsResponse.data || [];
        setProjects(refreshedProjects.some((project) => project._id === created._id)
          ? refreshedProjects
          : [created, ...refreshedProjects]);
      } catch {
        setProjects((prev) => [created, ...prev.filter((project) => project._id !== created._id)]);
      }

      setSelectedProjectId(created._id);
      setActiveLifecycleSubtab('overview');
      setActiveNav('my_projects');
      setShowNewModal(false);
      setCreateIdempotencyKey(null);
      setNewProjectData({ name: '', category: '', existingConstructionDetails: '', propertyType: '', intendedUse: '', ownershipType: '', address: { addressLine1: '', addressLine2: '', country: '', stateProvince: '', city: '', postalCode: '' }, plotShape: '', plotLength: '', plotWidth: '', dimensionUnit: '', totalPlotArea: '', areaUnit: '', totalBudget: '', currency: '', expectedStartDate: '', expectedCompletionDate: '', projectDescription: '', projectObjectives: '', numberOfFloors: '', architectureTheme: '', architecturalPreferences: '', structuralRequirements: '', roomRequirements: '', materialPreferences: '', amenities: '', interiorDesignRequirements: '', accessibilityRequirements: '', additionalRequirementsNotes: '' });
      setCreateFieldErrors({});
      await fetchPendingApprovals();
      await fetchRecentActivities();
    } catch (err) {
      if (err.fields) setCreateFieldErrors((current) => ({ ...current, ...err.fields }));
      setCreateProjectError(err.message || 'Failed to create project');
    } finally {
      setCreating(false);
    }
  };

  const canEditProjectDetails = (project) => Boolean(project && !project.scopeApproved && project.scopeApprovalStatus !== 'approved' && project.currentPhase === 'onboarding' && !['completed', 'cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold'].includes(String(project.status || '').toLowerCase()));
  const handleOpenProjectDetailsEditor = () => {
    if (!canEditProjectDetails(activeProject)) return;
    setProjectDetailsError(null);
    setProjectDetailsErrors({});
    setProjectDetailsSuccess(null);
    setRequestingProjectDetailsRevision(false);
    setProjectDetailsForm({
      name: activeProject.name || '',
      propertyType: activeProject.propertyType || '',
      intendedUse: activeProject.intendedUse || '',
      ownershipType: activeProject.ownershipType || '',
      address: {
        addressLine1: activeProject.locationDetails?.addressLine1 || '',
        addressLine2: activeProject.locationDetails?.addressLine2 || '',
        country: activeProject.locationDetails?.country || '',
        stateProvince: activeProject.locationDetails?.stateProvince || '',
        city: activeProject.locationDetails?.city || '',
        postalCode: activeProject.locationDetails?.postalCode || '',
      },
      plotShape: activeProject.plotDetails?.shape || '',
      plotLength: activeProject.plotDetails?.length || '',
      plotWidth: activeProject.plotDetails?.width || '',
      dimensionUnit: activeProject.plotDetails?.dimensionUnit || '',
      totalPlotArea: activeProject.plotDetails?.area || '',
      areaUnit: activeProject.plotDetails?.areaUnit || '',
      totalBudget: activeProject.totalBudget || '',
      currency: activeProject.currency || '',
      expectedStartDate: activeProject.expectedStartDate ? activeProject.expectedStartDate.split('T')[0] : '',
      expectedCompletionDate: activeProject.expectedCompletionDate ? activeProject.expectedCompletionDate.split('T')[0] : '',
      projectDescription: activeProject.projectDescription || '',
      projectObjectives: activeProject.projectObjectives || '',
      numberOfFloors: activeProject.numberOfFloors || '',
      architectureTheme: activeProject.architectureTheme || '',
      architecturalPreferences: activeProject.architecturalPreferences || '',
      structuralRequirements: activeProject.structuralRequirements || '',
      roomRequirements: Array.isArray(activeProject.roomRequirements) ? activeProject.roomRequirements.join('\n') : (activeProject.roomRequirements || ''),
      materialPreferences: Array.isArray(activeProject.materialPreferences) ? activeProject.materialPreferences.join('\n') : (activeProject.materialPreferences || ''),
      amenities: Array.isArray(activeProject.amenities) ? activeProject.amenities.join('\n') : (activeProject.amenities || ''),
      interiorDesignRequirements: activeProject.interiorDesignRequirements || '',
      accessibilityRequirements: activeProject.accessibilityRequirements || '',
      additionalRequirementsNotes: activeProject.additionalRequirementsNotes || '',
    });
    setEditingProjectDetails(true);
  };
  const handleOpenProjectDetailsRevision = () => {
    if (!activeProject || (!activeProject.scopeApproved && activeProject.scopeApprovalStatus !== 'approved')) return;
    setProjectDetailsError(null);
    setProjectDetailsErrors({});
    setProjectDetailsSuccess(null);
    setRequestingProjectDetailsRevision(true);
    setProjectDetailsForm({
      name: activeProject.name || '',
      propertyType: activeProject.propertyType || '',
      intendedUse: activeProject.intendedUse || '',
      ownershipType: activeProject.ownershipType || '',
      address: {
        addressLine1: activeProject.locationDetails?.addressLine1 || '',
        addressLine2: activeProject.locationDetails?.addressLine2 || '',
        country: activeProject.locationDetails?.country || '',
        stateProvince: activeProject.locationDetails?.stateProvince || '',
        city: activeProject.locationDetails?.city || '',
        postalCode: activeProject.locationDetails?.postalCode || '',
      },
      plotShape: activeProject.plotDetails?.shape || '',
      plotLength: activeProject.plotDetails?.length || '',
      plotWidth: activeProject.plotDetails?.width || '',
      dimensionUnit: activeProject.plotDetails?.dimensionUnit || '',
      totalPlotArea: activeProject.plotDetails?.area || '',
      areaUnit: activeProject.plotDetails?.areaUnit || '',
      totalBudget: activeProject.totalBudget || '',
      currency: activeProject.currency || '',
      expectedStartDate: activeProject.expectedStartDate ? activeProject.expectedStartDate.split('T')[0] : '',
      expectedCompletionDate: activeProject.expectedCompletionDate ? activeProject.expectedCompletionDate.split('T')[0] : '',
      projectDescription: activeProject.projectDescription || '',
      projectObjectives: activeProject.projectObjectives || '',
      numberOfFloors: activeProject.numberOfFloors || '',
      architectureTheme: activeProject.architectureTheme || '',
      architecturalPreferences: activeProject.architecturalPreferences || '',
      structuralRequirements: activeProject.structuralRequirements || '',
      roomRequirements: Array.isArray(activeProject.roomRequirements) ? activeProject.roomRequirements.join('\n') : (activeProject.roomRequirements || ''),
      materialPreferences: Array.isArray(activeProject.materialPreferences) ? activeProject.materialPreferences.join('\n') : (activeProject.materialPreferences || ''),
      amenities: Array.isArray(activeProject.amenities) ? activeProject.amenities.join('\n') : (activeProject.amenities || ''),
      interiorDesignRequirements: activeProject.interiorDesignRequirements || '',
      accessibilityRequirements: activeProject.accessibilityRequirements || '',
      additionalRequirementsNotes: activeProject.additionalRequirementsNotes || '',
      revisionReason: '',
      revisionImpact: '',
    });
    setEditingProjectDetails(true);
  };
  const handleSaveProjectDetails = async (e) => {
    e.preventDefault();
    if (savingProjectDetails || projectDetailsSuccess) return;
    const { value: address, fields } = validateAddress(projectDetailsForm.address, false);
    const { value: plotInfo, fields: plotErrors } = validatePlotInformation(projectDetailsForm, false);
    const formErrors = { ...fields, ...plotErrors, ...validateProjectRequirementInputs(projectDetailsForm) };
    if (!projectDetailsForm.name.trim()) formErrors.name = 'Project name is required';
    if (!PROPERTY_TYPES.some((type) => type.value === projectDetailsForm.propertyType)) formErrors.propertyType = 'Select a supported property type';
    if (!INTENDED_USES.some((use) => use.value === projectDetailsForm.intendedUse)) formErrors.intendedUse = 'Select a supported intended use';
    if (!OWNERSHIP_TYPES.some((type) => type.value === projectDetailsForm.ownershipType)) formErrors.ownershipType = 'Select an ownership type';
    if (!Number.isFinite(Number(projectDetailsForm.totalBudget)) || Number(projectDetailsForm.totalBudget) <= 0) formErrors.totalBudget = 'Enter a positive estimated budget';
    if (!projectDetailsForm.currency) formErrors.currency = 'Currency is required';
    else if (!projectCurrencies.includes(projectDetailsForm.currency) && projectDetailsForm.currency !== activeProject.currency) formErrors.currency = 'Select an approved supported currency';
    if (Boolean(projectDetailsForm.expectedStartDate) !== Boolean(projectDetailsForm.expectedCompletionDate)) formErrors.expectedCompletionDate = 'Enter both expected project dates';
    if (requireExpectedProjectDates && !projectDetailsForm.expectedStartDate && !projectDetailsForm.expectedCompletionDate) {
      formErrors.expectedStartDate = 'Expected start date is required before final submission';
      formErrors.expectedCompletionDate = 'Expected completion date is required before final submission';
    }
    if (projectDetailsForm.expectedStartDate && projectDetailsForm.expectedCompletionDate && new Date(`${projectDetailsForm.expectedCompletionDate}T00:00:00`) <= new Date(`${projectDetailsForm.expectedStartDate}T00:00:00`)) formErrors.expectedCompletionDate = 'Completion date must be later than the start date';
    if (requestingProjectDetailsRevision) {
      if (!projectDetailsForm.revisionReason?.trim()) formErrors.revisionReason = 'Explain why the approved project brief must change';
      if (!projectDetailsForm.revisionImpact?.trim()) formErrors.revisionImpact = 'Describe expected cost, schedule, and scope effects';
    }
    setProjectDetailsErrors(formErrors);
    if (Object.keys(formErrors).length) return;
    setProjectDetailsError(null);
    setSavingProjectDetails(true);
    try {
      const payload = { ...projectDetailsForm, name: projectDetailsForm.name.trim(), address, ...plotInfo };
      if (requestingProjectDetailsRevision) {
        await customerService.requestProjectDetailsRevision(activeProject._id, payload);
        setProjectDetailsSuccess('Revision request submitted. Awaiting administrative review.');
        setTimeout(() => { if (document.visibilityState === 'visible') setEditingProjectDetails(false); }, 3000);
      } else {
        await customerService.updateProjectDetails(activeProject._id, payload);
        setEditingProjectDetails(false);
      }
      await handleSelectProject(activeProject._id);
    } catch (err) {
      if (err.fields) setProjectDetailsErrors((current) => ({ ...current, ...err.fields }));
      setProjectDetailsError(err.message || 'Failed to update project details');
    } finally {
      setSavingProjectDetails(false);
    }
  };

  const handleApproveScope = async (projectId, scopeVersion) => {
    try {
      await customerService.approveScope(projectId || activeProject._id, scopeVersion || activeProject?.scopeVersion);
      addToast({ type: 'success', message: 'Project scope authorized and approved successfully.' });
      await handleSelectProject(activeProject._id);
      fetchPendingApprovals();
    } catch (err) {
      addToast({ type: 'error', message: err.message || 'Failed to approve scope' });
    }
  };

  const handleSubmitFeasibility = async () => {
    try {
      await customerService.submitProjectForFeasibility(activeProject._id);
      await handleSelectProject(activeProject._id);
      fetchPendingApprovals();
    } catch (err) {
      setError(err.message || 'Failed to submit for feasibility');
    }
  };

  const handleSelectArchitect = async (architectId) => {
    try {
      await customerService.selectArchitect(activeProject._id, architectId);
      await handleSelectProject(activeProject._id);
    } catch (err) {
      setError(err.message || 'Failed to select architect');
    }
  };

  const handleSelectContractor = async (contractorId) => {
    try {
      await customerService.selectContractor(activeProject._id, contractorId);
      await handleSelectProject(activeProject._id);
    } catch (err) {
      setError(err.message || 'Failed to select contractor');
    }
  };

  const handleApproveDrawing = async (drawingId) => {
    try {
      const { customerService: constructionService } = await import('../services/constructionExecutionService');
      await constructionService.approveDrawing(activeProject._id, drawingId);
      await handleSelectProject(activeProject._id);
      fetchPendingApprovals();
    } catch (err) {
      setError(err.message || 'Failed to approve drawing');
    }
  };

  const handleRequestDrawingRevision = async (drawingId, comments) => {
    try {
      const { customerService: constructionService } = await import('../services/constructionExecutionService');
      await constructionService.requestDrawingRevision(activeProject._id, drawingId, comments);
      await handleSelectProject(activeProject._id);
      fetchPendingApprovals();
    } catch (err) {
      setError(err.message || 'Failed to request drawing revision');
    }
  };

  const handleSubmitRFI = async (subject, description) => {
    try {
      const { customerService: constructionService } = await import('../services/constructionExecutionService');
      await constructionService.submitRFI(activeProject._id, subject, description);
      await handleSelectProject(activeProject._id);
    } catch (err) {
      setError(err.message || 'Failed to submit RFI');
    }
  };

  const handleSignContract = async (contractId, signature) => {
    try {
      const { customerService: contractsService } = await import('../services/quotationContractsService');
      await contractsService.signContract(activeProject._id, contractId, signature);
      await handleSelectProject(activeProject._id);
      fetchPendingApprovals();
    } catch (err) {
      setError(err.message || 'Failed to sign contract');
    }
  };

  const handleApproveVariation = async (projectId, voId, decision, comments = '') => {
    try {
      const { customerService: contractsService } = await import('../services/quotationContractsService');
      await contractsService.reviewVariationOrder(projectId, voId, decision, comments);
      await handleSelectProject(activeProject._id);
      fetchPendingApprovals();
      fetchFinancialSummary();
    } catch (err) {
      setError(err.message || 'Failed to review variation order');
    }
  };

  const handleApproveMaterial = async (projectId, subId) => {
    try {
      const { customerService: procurementService } = await import('../services/materialProcurementService');
      await procurementService.approveSubstitution(projectId, subId);
      await handleSelectProject(activeProject._id);
      fetchPendingApprovals();
    } catch (err) {
      setError(err.message || 'Failed to approve material');
    }
  };

  const handleApproveRoomSpec = async (projectId, roomId) => {
    try {
      const { customerService: interiorService } = await import('../services/interiorDesignService');
      await interiorService.approveRoomSpec(projectId, roomId);
      await handleSelectProject(activeProject._id);
      fetchPendingApprovals();
    } catch (err) {
      setError(err.message || 'Failed to approve room spec');
    }
  };

  const handlePayMilestone = async (invoiceId) => {
    alert(`Initiating payment gateway for Invoice ${invoiceId}...`);
  };

  const handleDisputeInvoice = async (invoiceId, reason) => {
    console.log(`Disputing Invoice ${invoiceId} for reason: ${reason}`);
    alert('Dispute submitted');
  };

  const handleAcceptHandover = async (projectId) => {
    try {
      const { customerService: constructionService } = await import('../services/constructionExecutionService');
      await constructionService.acceptHandover(projectId);
      await handleSelectProject(activeProject._id);
      fetchPendingApprovals();
    } catch (err) {
      setError(err.message || 'Failed to accept handover');
    }
  };

  const handleSubmitWarrantyClaim = async (projectId, issue, description) => {
    try {
      const { customerService: constructionService } = await import('../services/constructionExecutionService');
      await constructionService.submitWarrantyClaim(projectId, issue, description);
      await handleSelectProject(activeProject._id);
    } catch (err) {
      setError(err.message || 'Failed to submit warranty claim');
    }
  };

  if (loading && !projectsLoaded) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-12 gap-3 text-slate-500 min-h-[400px]">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin"></div>
        <p className="text-sm font-medium">Loading R01 Customer Portal...</p>
      </div>
    );
  }

  // Section 3 Navigation requirements
  const navMenuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: 'grid-2x2', desc: 'Overall project summary and pending actions', targetNav: 'dashboard' },
    { id: 'my_projects', label: 'My projects', icon: 'building-2', desc: 'Construction lifecycle and project details', targetNav: 'my_projects', targetSub: 'overview' },
    { id: 'providers', label: 'Service providers', icon: 'handshake', desc: 'Architects, contractors, and suppliers', targetNav: 'providers' },
    { id: 'approvals', label: 'Approvals', icon: 'clipboard-check', desc: 'Pending designs, contracts, and changes', targetNav: 'approvals' },
    { id: 'payments', label: 'Payments', icon: 'credit-card', desc: 'Invoices, payments, and disputes', targetNav: 'payments' },
    { id: 'documents', label: 'Documents', icon: 'folder', desc: 'Drawings, permits, and certificates', targetNav: 'documents' },
  ];
  if (user?.role === 'admin') navMenuItems.push({ id: 'review_queue', label: 'Review queue', icon: 'clipboard-check', desc: 'Project brief reviews and scope revisions', targetNav: 'review_queue' });
  const lifecycleTabs = [
    { id: 'overview', step: '1', label: 'Overview' },
    { id: 'requirements', step: '2', label: 'Scope Brief', code: 'M01/02' },
    { id: 'bidding', step: '3', label: 'Bids & Contracting', code: 'M03/04' },
    { id: 'plans', step: '4', label: 'Plans & BOQ', code: 'M05/06' },
    { id: 'approvals_module', step: '5', label: 'Permits & Procurement', code: 'M07/08' },
    { id: 'execution', step: '6', label: 'Site & QA', code: 'M09/10' },
    { id: 'interior', step: '7', label: 'Interior Design', code: 'M11' },
    { id: 'financials', step: '8', label: 'Payments & Billing', code: 'M12' },
    { id: 'handover', step: '9', label: 'Handover & Warranty', code: 'M13' },
  ];

  return (
    <div className="customer-dashboard flex w-full h-full relative bg-slate-50 font-sans [&_.font-black]:font-bold [&_.font-extrabold]:font-bold [&_.font-bold]:font-semibold">
      {/* Sidebar Overlay (Mobile) */}
      <div className={`md:hidden fixed inset-0 top-[64px] z-40 bg-slate-900/40 backdrop-blur-sm transition-opacity ${sidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setSidebarOpen(false)}></div>

      {/* Sidebar */}
      <aside className={`fixed md:relative top-[64px] md:top-0 bottom-0 left-0 z-40 h-[calc(100vh-64px)] md:h-full bg-white border-r border-slate-200 flex flex-col transition-all duration-300 ease-in-out shrink-0 ${sidebarOpen ? 'w-64 translate-x-0' : '-translate-x-full w-64 md:translate-x-0 md:w-20'}`}>
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1" role="tablist" aria-label="Workspace navigation">
          {navMenuItems.map((item) => {
            const isActive = activeNav === item.targetNav && (!item.targetSub || (activeNav === 'my_projects' && activeLifecycleSubtab === item.targetSub));
            return (
              <button
                key={item.id}
                className={`w-full min-h-[40px] flex items-center gap-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  !sidebarOpen ? 'md:justify-center md:px-0' : ''
                } ${isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}
                style={{ paddingLeft: '12px', paddingRight: '12px', paddingTop: '8px', paddingBottom: '8px' }}
                onClick={() => {
                  setActiveNav(item.targetNav, item.targetSub || null);
                  if (window.innerWidth < 768) setSidebarOpen(false);
                }}
                title={!sidebarOpen ? item.label : undefined}
                role="tab"
                aria-selected={isActive}
              >
                <DashboardIcon name={item.icon} />
                <span className={`truncate transition-opacity duration-300 text-sm ${!sidebarOpen && 'md:opacity-0 md:w-0 overflow-hidden'}`}>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="shrink-0 border-t border-slate-200 p-3 space-y-1">
          <button
            type="button"
            onClick={() => { setActiveNav('support'); if (window.innerWidth < 768) setSidebarOpen(false); }}
            className={`w-full min-h-[40px] flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${activeNav === 'support' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'} ${!sidebarOpen ? 'md:justify-center md:px-0' : ''}`}
            title={!sidebarOpen ? 'Support' : undefined}
            role="tab"
            aria-selected={activeNav === 'support'}
          >
            <DashboardIcon name="headset" />
            <span className={!sidebarOpen ? 'md:hidden' : ''}>Support</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            className="hidden md:flex w-full min-h-[40px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
          >
            {sidebarOpen ? <ChevronLeft size={18} /> : <Menu size={18} />}
            <span className={!sidebarOpen ? 'md:hidden' : ''}>{sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}</span>
          </button>
          <button onClick={() => setSidebarOpen(false)} className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100 md:hidden">
            <X size={18} /><span>Close menu</span>
          </button>
        </div>      </aside>

      {/* Main Content Scrollable Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
        {/* Mobile top bar for toggling sidebar */}
        <div className="md:hidden flex items-center bg-white border-b border-slate-200 shrink-0 shadow-sm z-30" style={{ height: '56px', padding: '0 16px' }}>
          <button onClick={() => setSidebarOpen(true)} className="p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-md mr-3">
            <Menu size={20} />
          </button>
          <span className="font-extrabold text-slate-800 text-sm">Workspace</span>
        </div>

        <div className="customer-dashboard__scroll min-w-0 flex-1 overflow-y-auto" style={{ padding: '24px' }}>
          <div className="customer-dashboard__content mx-auto flex max-w-[1280px] flex-col gap-6">

            {/* Context Header */}
            <div className="customer-dashboard__context-header flex min-h-[76px] flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h1 className="text-2xl font-black text-slate-900">
                  {activeNav === 'notifications' ? 'Notifications' : activeNav === 'profile' ? 'My profile' : navMenuItems.find(i => i.id === activeNav)?.label || 'Workspace'}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  {activeNav === 'notifications' ? 'Project updates and alerts' : activeNav === 'profile' ? 'Account and security settings' : navMenuItems.find(i => i.id === activeNav)?.desc || 'Manage your construction projects'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {activeNav === 'my_projects' && projects.length > 0 && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setProjectDropdownOpen(!projectDropdownOpen)}
                      className="flex items-center gap-2.5 px-3.5 py-2 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-sm font-semibold text-slate-900 shadow-xs transition-all cursor-pointer"
                      aria-expanded={projectDropdownOpen}
                      aria-label="Select project"
                    >
                      <Building2 size={16} className="text-blue-600 shrink-0" />
                      <span className="font-bold truncate max-w-[160px] sm:max-w-[200px]">{activeProject?.name || 'Select project'}</span>
                      {activeProject?.propertyType && (
                        <span className="hidden sm:inline-block px-2 py-0.5 bg-blue-50 text-blue-700 text-[10px] font-bold rounded-md uppercase tracking-wider border border-blue-200/60 shrink-0">
                          {activeProject.propertyType}
                        </span>
                      )}
                      <ChevronDown size={16} className={`text-slate-400 shrink-0 transition-transform duration-200 ${projectDropdownOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {projectDropdownOpen && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setProjectDropdownOpen(false)}></div>
                        <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl border border-slate-200 shadow-xl z-50 py-1.5 overflow-hidden">
                          <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                            Switch project
                          </div>
                          <div className="max-h-60 overflow-y-auto py-1 space-y-0.5">
                            {projects.map((p) => {
                              const isSelected = p._id === (selectedProjectId || activeProject?._id);
                              return (
                                <button
                                  key={p._id}
                                  type="button"
                                  className={`w-full flex items-center justify-between px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                                    isSelected ? 'bg-blue-50/80 text-blue-900 font-bold' : 'hover:bg-slate-50 text-slate-700 font-medium'
                                  }`}
                                  onClick={() => {
                                    handleSelectProject(p._id);
                                    setProjectDropdownOpen(false);
                                  }}
                                >
                                  <div className="flex items-center gap-2 truncate">
                                    <Building2 size={14} className={isSelected ? 'text-blue-600 shrink-0' : 'text-slate-400 shrink-0'} />
                                    <span className="truncate">{p.name}</span>
                                    <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 text-[9px] font-bold rounded uppercase shrink-0">
                                      {p.propertyType}
                                    </span>
                                  </div>
                                  {isSelected && <Check size={14} className="text-blue-600 shrink-0 ml-2" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
                {!(activeNav === 'dashboard' && projectsLoaded && projects.length === 0) && (
                  <Button variant="primary" size="medium" onClick={handleOpenCreateModal} className="whitespace-nowrap px-6 shrink-0">
                    + Create project
                  </Button>
                )}
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl p-4 flex items-center gap-2">
                <span>âš ï¸ {error}</span>
              </div>
            )}

            {/* Viewport Content */}
            {activeNav === 'dashboard' && (
              <CustomerDashboardView
            userName={user?.name || ''}
            projects={projects}
            projectsLoaded={projectsLoaded}
            projectsLoading={loading}
            projectsError={projectsError}
            onRetryProjects={fetchProjects}
            pendingApprovals={pendingApprovals}
            approvalsLoaded={approvalsLoaded}
            approvalsError={approvalsError}
            onRetryApprovals={fetchPendingApprovals}
            approvalsLoading={approvalsLoading}
            recentActivities={recentActivities}
            recentActivitiesLoaded={recentActivitiesLoaded}
            recentActivitiesError={recentActivitiesError}
            onRetryRecentActivities={fetchRecentActivities}
            recentActivitiesLoading={recentActivitiesLoading}
            financialSummary={financialSummary}
            financialSummaryLoaded={financialSummaryLoaded}
            financialSummaryError={financialSummaryError}
            onRetryFinancialSummary={fetchFinancialSummary}
            financialSummaryLoading={financialSummaryLoading}
            activeProject={activeProject}
            onSelectProject={handleSelectProject}
            onOpenApproval={handleOpenApproval}
            onOpenCreateModal={handleOpenCreateModal}
            onNavigateNav={(navId) => setActiveNav(navId)}
            onOpenProjectAction={handleOpenProjectAction}
          />
        )}

        {/* 2. My Projects (Complete Construction Lifecycle inside Selected Project) */}
        {activeNav === 'my_projects' && (
          <div className="flex flex-col" style={{ gap: '24px' }}>
            <ProjectLifecycleTabs
              tabs={lifecycleTabs}
              activeTab={activeLifecycleSubtab}
              onSelect={setActiveLifecycleSubtab}
            />

            {activeLifecycleSubtab === 'overview' && (
              <OverviewTab project={activeProject} onNavigateTab={(tab) => setActiveLifecycleSubtab(tab)} onEditProjectDetails={canEditProjectDetails(activeProject) ? handleOpenProjectDetailsEditor : null} onRequestProjectDetailsRevision={activeProject && (activeProject.scopeApproved || activeProject.scopeApprovalStatus === 'approved') ? handleOpenProjectDetailsRevision : null} />
            )}
            {activeLifecycleSubtab === 'requirements' && (
              <RequirementsTab project={activeProject} onApproveScope={handleApproveScope} onSubmitFeasibility={handleSubmitFeasibility} onRefreshProject={refreshCustomerProjectAndApprovals} onNavigateDocuments={() => { setFocusOwnershipUpload(true); setActiveNav('documents'); }} />
            )}
            {activeLifecycleSubtab === 'bidding' && (
              <BiddingTab
                project={activeProject}
                onSelectArchitect={handleSelectArchitect}
                onSelectContractor={handleSelectContractor}
              />
            )}
            {activeLifecycleSubtab === 'plans' && (
              <PlansAndContractsTab
                project={activeProject}
                onApproveDrawing={handleApproveDrawing}
                onRequestDrawingRevision={handleRequestDrawingRevision}
                onSubmitRFI={handleSubmitRFI}
                onSignContract={handleSignContract}
                onApproveVariation={handleApproveVariation}
              />
            )}
            {activeLifecycleSubtab === 'approvals_module' && (
              <ApprovalsProcurementTab
                project={activeProject}
                onApproveMaterial={handleApproveMaterial}
              />
            )}
            {activeLifecycleSubtab === 'execution' && (
              <ExecutionQualityTab project={activeProject} />
            )}
            {activeLifecycleSubtab === 'interior' && (
              <InteriorDesignTab
                project={activeProject}
                onApproveRoomSpec={handleApproveRoomSpec}
              />
            )}
            {activeLifecycleSubtab === 'financials' && (
              <FinancialsTab
                project={activeProject}
                onPayMilestone={handlePayMilestone}
                onDisputeInvoice={handleDisputeInvoice}
              />
            )}
            {activeLifecycleSubtab === 'handover' && (
              <HandoverWarrantyTab
                project={activeProject}
                onAcceptHandover={handleAcceptHandover}
                onSubmitWarrantyClaim={handleSubmitWarrantyClaim}
              />
            )}
          </div>
        )}

        {/* 3. Service Providers Marketplace */}
        {activeNav === 'providers' && (
          <BiddingTab
            project={activeProject}
            onSelectArchitect={handleSelectArchitect}
            onSelectContractor={handleSelectContractor}
          />
        )}

        {/* 4. My Approvals Decision Hub */}
        {activeNav === 'approvals' && (
          <ApprovalsHub
            approvals={pendingApprovals}
            approvalsLoaded={approvalsLoaded}
            loading={approvalsLoading}
            error={approvalsError}
            onRetry={fetchPendingApprovals}
            onOpenApproval={handleOpenApproval}
          />
        )}

        {/* 5. Payments */}
        {activeNav === 'payments' && (
          <FinancialsTab
            project={activeProject}
            onPayMilestone={handlePayMilestone}
            onDisputeInvoice={handleDisputeInvoice}
          />
        )}

        {/* 6. Documents */}
        {activeNav === 'documents' && <VaultAuditTab projects={projects} activeProject={activeProject} onSelectProject={handleSelectProject} onRefreshProject={refreshCustomerProjectAndApprovals} focusOwnershipUpload={focusOwnershipUpload} />}

        {/* 7. Notifications */}
        {activeNav === 'notifications' && <NotificationsPanel />}

        {/* 8. Support & Warranty Claims */}
        {activeNav === 'support' && (
          <SupportHub
            project={activeProject}
            onAcceptHandover={handleAcceptHandover}
            onSubmitWarrantyClaim={handleSubmitWarrantyClaim}
          />
        )}

        {/* 9. My Profile */}
        {activeNav === 'profile' && <ProfileView />}
        {activeNav === 'review_queue' && user?.role === 'admin' && <FeasibilityReviewPanel role="admin" />}
          </div>
        </div>
      </div>

      {/* New Project Modal */}
      {showNewModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Create New Property Project (R01 Customer)</h3>
            {createProjectError && (
              <p className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
                {createProjectError}
              </p>
            )}
            <form onSubmit={handleCreateProject} className="space-y-3" noValidate>
              <InputField
                label="Project Title"
                placeholder="e.g. Modern Horizon Villa"
                value={newProjectData.name}
                onChange={(e) => setNewProjectData((prev) => ({ ...prev, name: e.target.value }))}
                required
                error={createFieldErrors.name}
              />
              <InputField
                label="Project Category"
                type="select"
                options={[{ value: '', label: 'Select a project category' }, ...projectCategories]}
                value={newProjectData.category}
                onChange={(e) => setNewProjectData((prev) => ({ ...prev, category: e.target.value }))}
                required
                error={createFieldErrors.category}
              />
              <InputField
                label="Property Type"
                type="select"
                options={[{ value: '', label: 'Select a property type' }, ...PROPERTY_TYPES]}
                value={newProjectData.propertyType}
                onChange={(e) => setNewProjectData((prev) => ({ ...prev, propertyType: e.target.value }))}
                required
                error={createFieldErrors.propertyType}
              />
              <InputField label="Intended Use" type="select" options={[{ value: '', label: 'Select intended use' }, ...INTENDED_USES]} value={newProjectData.intendedUse} onChange={(event) => setNewProjectData((prev) => ({ ...prev, intendedUse: event.target.value }))} required error={createFieldErrors.intendedUse} />
              <InputField label="Ownership Type" type="select" options={[{ value: '', label: 'Select ownership type' }, ...OWNERSHIP_TYPES]} value={newProjectData.ownershipType} onChange={(event) => setNewProjectData((prev) => ({ ...prev, ownershipType: event.target.value }))} required error={createFieldErrors.ownershipType} />
              {(newProjectData.category?.includes('Renovation') || newProjectData.propertyType?.includes('Renovation')) && (
                <InputField
                  label="Existing Construction Details (Renovation / Remodeling)"
                  type="textarea"
                  placeholder="Describe existing structures, age, or demolition scope"
                  value={newProjectData.existingConstructionDetails}
                  onChange={(e) => setNewProjectData((prev) => ({ ...prev, existingConstructionDetails: e.target.value }))}
                />
              )}
              <PlotFields value={newProjectData} onChange={(update) => setNewProjectData((prev) => update(prev))} errors={createFieldErrors} />
              <AddressFields value={newProjectData.address} onChange={(update) => setNewProjectData((prev) => ({ ...prev, address: update(prev.address) }))} errors={createFieldErrors} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField label="Initial Estimated Budget" type="number" value={newProjectData.totalBudget} onChange={(e) => setNewProjectData((prev) => ({ ...prev, totalBudget: e.target.value }))} required min="0.01" error={createFieldErrors.totalBudget} placeholder="Enter an estimate" />
                <InputField label="Currency" type="select" options={[{ value: '', label: 'Select currency' }, ...projectCurrencies.map((currency) => ({ value: currency, label: currency }))]} helperText={projectCurrencies.length ? 'Select the project currency; currencies are not converted or combined.' : 'Currency choices are unavailable. You can still save this project as a draft.'} value={newProjectData.currency} onChange={(e) => setNewProjectData((prev) => ({ ...prev, currency: e.target.value }))} required error={createFieldErrors.currency} />
                <InputField label="Expected Start Date" type="date" value={newProjectData.expectedStartDate} onChange={(e) => setNewProjectData((prev) => ({ ...prev, expectedStartDate: e.target.value }))} error={createFieldErrors.expectedStartDate} />
                <InputField label="Expected Completion Date" type="date" value={newProjectData.expectedCompletionDate} onChange={(e) => setNewProjectData((prev) => ({ ...prev, expectedCompletionDate: e.target.value }))} error={createFieldErrors.expectedCompletionDate} />
              </div>
              <p className="text-xs text-slate-500">Estimated duration: {newProjectData.expectedStartDate && newProjectData.expectedCompletionDate && new Date(`${newProjectData.expectedCompletionDate}T00:00:00`) > new Date(`${newProjectData.expectedStartDate}T00:00:00`) ? Math.ceil((new Date(`${newProjectData.expectedCompletionDate}T00:00:00`) - new Date(`${newProjectData.expectedStartDate}T00:00:00`)) / 86400000) : 'Not available'} calendar days</p>
              <InputField label="Project Description" type="textarea" placeholder="Describe the project scope and site context" helperText={isRequirementRequired(newProjectData, 'projectDescription') ? 'Required before feasibility submission' : undefined} value={newProjectData.projectDescription} onChange={(e) => setNewProjectData((prev) => ({ ...prev, projectDescription: e.target.value }))} error={createFieldErrors.projectDescription} />
              <InputField label="Project Objectives" type="textarea" placeholder="Describe the intended outcomes" helperText={isRequirementRequired(newProjectData, 'projectObjectives') ? 'Required before feasibility submission' : undefined} value={newProjectData.projectObjectives} onChange={(e) => setNewProjectData((prev) => ({ ...prev, projectObjectives: e.target.value }))} error={createFieldErrors.projectObjectives} />
              {isRequirementVisible(newProjectData, 'numberOfFloors') && <InputField label="Number of Floors" type="number" min="1" placeholder="Enter number of floors" value={newProjectData.numberOfFloors} onChange={(e) => setNewProjectData((prev) => ({ ...prev, numberOfFloors: e.target.value }))} error={createFieldErrors.numberOfFloors} />}
              {isRequirementVisible(newProjectData, 'architectureTheme') && <InputField label="Architecture Theme" type="textarea" placeholder="Enter architectural preferences" helperText={isRequirementRequired(newProjectData, 'architectureTheme') ? 'Required before feasibility submission' : undefined} value={newProjectData.architectureTheme} onChange={(e) => setNewProjectData((prev) => ({ ...prev, architectureTheme: e.target.value }))} error={createFieldErrors.architectureTheme} />}
              {isRequirementVisible(newProjectData, 'architecturalPreferences') && <InputField label="Architectural Preferences" type="textarea" placeholder="Materials, forms, or design preferences" helperText={isRequirementRequired(newProjectData, 'architecturalPreferences') ? 'Required before feasibility submission' : undefined} value={newProjectData.architecturalPreferences} onChange={(e) => setNewProjectData((prev) => ({ ...prev, architecturalPreferences: e.target.value }))} error={createFieldErrors.architecturalPreferences} />}
              {isRequirementVisible(newProjectData, 'structuralRequirements') && <InputField label="Structural Requirements or Preferences" type="textarea" placeholder="Describe customer requirements; engineering review is separate" helperText={isRequirementRequired(newProjectData, 'structuralRequirements') ? 'Required before feasibility submission' : 'Customer preferences are reviewed by qualified design professionals.'} value={newProjectData.structuralRequirements} onChange={(e) => setNewProjectData((prev) => ({ ...prev, structuralRequirements: e.target.value }))} error={createFieldErrors.structuralRequirements} />}
              {isRequirementVisible(newProjectData, 'roomRequirements') && <InputField label="Room Requirements" type="textarea" placeholder="Enter one item per line" helperText={isRequirementRequired(newProjectData, 'roomRequirements') ? 'Required before feasibility submission' : undefined} value={newProjectData.roomRequirements} onChange={(e) => setNewProjectData((prev) => ({ ...prev, roomRequirements: e.target.value }))} error={createFieldErrors.roomRequirements} />}
              {isRequirementVisible(newProjectData, 'materialPreferences') && <InputField label="Material Preferences" type="textarea" placeholder="Enter one item per line" helperText={isRequirementRequired(newProjectData, 'materialPreferences') ? 'Required before feasibility submission' : undefined} value={newProjectData.materialPreferences} onChange={(e) => setNewProjectData((prev) => ({ ...prev, materialPreferences: e.target.value }))} error={createFieldErrors.materialPreferences} />}
              {isRequirementVisible(newProjectData, 'amenities') && <InputField label="Amenities" type="textarea" placeholder="Enter one item per line" helperText={isRequirementRequired(newProjectData, 'amenities') ? 'Required before feasibility submission' : undefined} value={newProjectData.amenities} onChange={(e) => setNewProjectData((prev) => ({ ...prev, amenities: e.target.value }))} error={createFieldErrors.amenities} />}
              {isRequirementVisible(newProjectData, 'interiorDesignRequirements') && <InputField label="Interior Design Requirements" type="textarea" placeholder="Describe applicable interior requirements" helperText={isRequirementRequired(newProjectData, 'interiorDesignRequirements') ? 'Required before feasibility submission' : undefined} value={newProjectData.interiorDesignRequirements} onChange={(e) => setNewProjectData((prev) => ({ ...prev, interiorDesignRequirements: e.target.value }))} error={createFieldErrors.interiorDesignRequirements} />}
              {isRequirementVisible(newProjectData, 'accessibilityRequirements') && <InputField label="Accessibility Requirements" type="textarea" placeholder="Describe accessibility needs, if applicable" helperText={isRequirementRequired(newProjectData, 'accessibilityRequirements') ? 'Required before feasibility submission' : undefined} value={newProjectData.accessibilityRequirements} onChange={(e) => setNewProjectData((prev) => ({ ...prev, accessibilityRequirements: e.target.value }))} error={createFieldErrors.accessibilityRequirements} />}
              {isRequirementVisible(newProjectData, 'additionalRequirementsNotes') && <InputField label="Additional Project Notes" type="textarea" placeholder="Additional project information" helperText={isRequirementRequired(newProjectData, 'additionalRequirementsNotes') ? 'Required before feasibility submission' : undefined} value={newProjectData.additionalRequirementsNotes} onChange={(e) => setNewProjectData((prev) => ({ ...prev, additionalRequirementsNotes: e.target.value }))} error={createFieldErrors.additionalRequirementsNotes} />}

              <div className="flex justify-end gap-3 pt-4">
                <Button variant="outline" type="button" onClick={() => setShowNewModal(false)}>
                  Cancel
                </Button>
                <Button variant="outline" type="button" loading={creating} onClick={(event) => handleCreateProject(event, true)}>
                  Save Incomplete Draft
                </Button>
                <Button variant="primary" type="submit" loading={creating}>
                  Create project draft
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      {editingProjectDetails && projectDetailsForm && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-4">{requestingProjectDetailsRevision ? 'Request Project Details Revision' : 'Edit Project Details'}</h3>
            {projectDetailsError && <p className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{projectDetailsError}</p>}
            <form onSubmit={handleSaveProjectDetails} noValidate>
              <InputField label="Project Name" value={projectDetailsForm.name} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, name: event.target.value }))} required error={projectDetailsErrors.name} />
              <InputField label="Property Type" type="select" options={[{ value: '', label: 'Select a property type' }, ...PROPERTY_TYPES]} value={projectDetailsForm.propertyType} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, propertyType: event.target.value }))} required error={projectDetailsErrors.propertyType} />
              <InputField label="Intended Use" type="select" options={[{ value: '', label: 'Select intended use' }, ...INTENDED_USES]} value={projectDetailsForm.intendedUse} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, intendedUse: event.target.value }))} required error={projectDetailsErrors.intendedUse} />
              <InputField label="Ownership Type" type="select" options={[{ value: '', label: 'Select ownership type' }, ...OWNERSHIP_TYPES]} value={projectDetailsForm.ownershipType} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, ownershipType: event.target.value }))} required error={projectDetailsErrors.ownershipType} />
              <PlotFields value={projectDetailsForm} onChange={(update) => setProjectDetailsForm((previous) => update(previous))} errors={projectDetailsErrors} />
              <AddressFields value={projectDetailsForm.address} onChange={(update) => setProjectDetailsForm((previous) => ({ ...previous, address: update(previous.address) }))} errors={projectDetailsErrors} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField label="Initial Estimated Budget" type="number" min="0.01" value={projectDetailsForm.totalBudget} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, totalBudget: event.target.value }))} error={projectDetailsErrors.totalBudget} />
                <InputField label="Currency" type="select" options={[{ value: '', label: 'Select currency' }, ...projectCurrencies.map((currency) => ({ value: currency, label: currency })), ...(projectDetailsForm.currency && !projectCurrencies.includes(projectDetailsForm.currency) ? [{ value: projectDetailsForm.currency, label: `${projectDetailsForm.currency} (saved value)` }] : [])]} helperText="Existing currency can be retained; switching requires an approved currency list." value={projectDetailsForm.currency} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, currency: event.target.value }))} error={projectDetailsErrors.currency} />
                <InputField label="Expected Start Date" type="date" value={projectDetailsForm.expectedStartDate} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, expectedStartDate: event.target.value }))} error={projectDetailsErrors.expectedStartDate} />
                <InputField label="Expected Completion Date" type="date" value={projectDetailsForm.expectedCompletionDate} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, expectedCompletionDate: event.target.value }))} error={projectDetailsErrors.expectedCompletionDate} />
              </div>
              <InputField label="Project Description" type="textarea" value={projectDetailsForm.projectDescription} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, projectDescription: event.target.value }))} />
              <InputField label="Project Objectives" type="textarea" value={projectDetailsForm.projectObjectives} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, projectObjectives: event.target.value }))} />
              {isRequirementVisible(projectDetailsForm, 'numberOfFloors') && <InputField label="Number of Floors" type="number" min="1" value={projectDetailsForm.numberOfFloors} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, numberOfFloors: event.target.value }))} error={projectDetailsErrors.numberOfFloors} />}
              {isRequirementVisible(projectDetailsForm, 'architectureTheme') && <InputField label="Architecture Theme" type="textarea" helperText={isRequirementRequired(projectDetailsForm, 'architectureTheme') ? 'Required before feasibility submission' : undefined} value={projectDetailsForm.architectureTheme} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, architectureTheme: event.target.value }))} error={projectDetailsErrors.architectureTheme} />}
              {isRequirementVisible(projectDetailsForm, 'architecturalPreferences') && <InputField label="Architectural Preferences" type="textarea" helperText={isRequirementRequired(projectDetailsForm, 'architecturalPreferences') ? 'Required before feasibility submission' : undefined} value={projectDetailsForm.architecturalPreferences} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, architecturalPreferences: event.target.value }))} error={projectDetailsErrors.architecturalPreferences} />}
              {isRequirementVisible(projectDetailsForm, 'structuralRequirements') && <InputField label="Structural Requirements or Preferences" type="textarea" helperText={isRequirementRequired(projectDetailsForm, 'structuralRequirements') ? 'Required before feasibility submission' : 'Customer preferences are reviewed by qualified design professionals.'} value={projectDetailsForm.structuralRequirements} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, structuralRequirements: event.target.value }))} error={projectDetailsErrors.structuralRequirements} />}
              {isRequirementVisible(projectDetailsForm, 'roomRequirements') && <InputField label="Room Requirements" type="textarea" placeholder="Enter one item per line" helperText={isRequirementRequired(projectDetailsForm, 'roomRequirements') ? 'Required before feasibility submission' : undefined} value={projectDetailsForm.roomRequirements} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, roomRequirements: event.target.value }))} error={projectDetailsErrors.roomRequirements} />}
              {isRequirementVisible(projectDetailsForm, 'materialPreferences') && <InputField label="Material Preferences" type="textarea" placeholder="Enter one item per line" helperText={isRequirementRequired(projectDetailsForm, 'materialPreferences') ? 'Required before feasibility submission' : undefined} value={projectDetailsForm.materialPreferences} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, materialPreferences: event.target.value }))} error={projectDetailsErrors.materialPreferences} />}
              {isRequirementVisible(projectDetailsForm, 'amenities') && <InputField label="Amenities" type="textarea" placeholder="Enter one item per line" helperText={isRequirementRequired(projectDetailsForm, 'amenities') ? 'Required before feasibility submission' : undefined} value={projectDetailsForm.amenities} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, amenities: event.target.value }))} error={projectDetailsErrors.amenities} />}
              {isRequirementVisible(projectDetailsForm, 'interiorDesignRequirements') && <InputField label="Interior Design Requirements" type="textarea" helperText={isRequirementRequired(projectDetailsForm, 'interiorDesignRequirements') ? 'Required before feasibility submission' : undefined} value={projectDetailsForm.interiorDesignRequirements} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, interiorDesignRequirements: event.target.value }))} error={projectDetailsErrors.interiorDesignRequirements} />}
              {isRequirementVisible(projectDetailsForm, 'accessibilityRequirements') && <InputField label="Accessibility Requirements" type="textarea" helperText={isRequirementRequired(projectDetailsForm, 'accessibilityRequirements') ? 'Required before feasibility submission' : undefined} value={projectDetailsForm.accessibilityRequirements} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, accessibilityRequirements: event.target.value }))} error={projectDetailsErrors.accessibilityRequirements} />}
              {isRequirementVisible(projectDetailsForm, 'additionalRequirementsNotes') && <InputField label="Additional Project Notes" type="textarea" helperText={isRequirementRequired(projectDetailsForm, 'additionalRequirementsNotes') ? 'Required before feasibility submission' : undefined} value={projectDetailsForm.additionalRequirementsNotes} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, additionalRequirementsNotes: event.target.value }))} error={projectDetailsErrors.additionalRequirementsNotes} />}
              {requestingProjectDetailsRevision && <>
                <InputField label="Revision Reason" type="textarea" value={projectDetailsForm.revisionReason} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, revisionReason: event.target.value }))} required error={projectDetailsErrors.revisionReason} placeholder="Explain why the approved project brief must change" />
                <InputField label="Expected Cost, Schedule, or Scope Impact" type="textarea" value={projectDetailsForm.revisionImpact} onChange={(event) => setProjectDetailsForm((previous) => ({ ...previous, revisionImpact: event.target.value }))} required error={projectDetailsErrors.revisionReason} placeholder="Describe expected cost, schedule, and scope effects" />
              </>}
              {projectDetailsSuccess && <p className="mb-3 text-sm text-emerald-700" role="status">{projectDetailsSuccess}</p>}
              <div className="flex justify-end gap-3 pt-2">
                <Button variant="outline" type="button" onClick={() => setEditingProjectDetails(false)}>Cancel</Button>
                <Button variant="primary" type="submit" loading={savingProjectDetails} disabled={Boolean(projectDetailsSuccess)}>{projectDetailsSuccess ? 'Request Submitted' : requestingProjectDetailsRevision ? 'Submit Revision Request' : 'Save Details'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
