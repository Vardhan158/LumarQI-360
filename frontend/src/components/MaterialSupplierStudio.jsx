import { useCallback, useEffect, useState } from 'react';
import { materialSupplierService } from '../services/materialSupplierService';
import { Button } from './Button';
import { Card } from './Card';
import { InputField } from './InputField';
import {
  Truck,
  Package,
  FileText,
  BadgeIndianRupee,
  ShieldCheck,
  Building2,
  CheckCircle2,
  AlertTriangle,
  Plus,
  RefreshCw,
  Search,
  Check,
  X,
  FilePlus,
  Clock,
  Star,
  Layers,
  Send,
  Upload,
  UserCheck
} from 'lucide-react';

export function MaterialSupplierStudio({ activeTab = 'overview' }) {
  const [currentTab, setCurrentTab] = useState(activeTab);

  useEffect(() => {
    if (activeTab) setCurrentTab(activeTab);
  }, [activeTab]);

  // Global State
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Domain Data State
  const [profile, setProfile] = useState(null);
  const [catalogue, setCatalogue] = useState([]);
  const [rfqs, setRfqs] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [replacements, setReplacements] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [performance, setPerformance] = useState([]);

  // UI Modal / Form Controls
  const [catalogueSearch, setCatalogueSearch] = useState('');
  const [catalogueCategoryFilter, setCatalogueCategoryFilter] = useState('');
  const [showAddCatalogueModal, setShowAddCatalogueModal] = useState(false);
  const [editingCatalogueItem, setEditingCatalogueItem] = useState(null);

  const [catalogueForm, setCatalogueForm] = useState({
    supplierMaterialCode: '',
    materialName: '',
    category: 'Cement & Concrete',
    subcategory: '',
    specification: '',
    brandName: '',
    manufacturerName: '',
    productGradeModel: '',
    dimensions: '',
    uom: 'BAG',
    packagingDetails: '',
    unitRate: '',
    minimumOrderQuantity: '10',
    maximumSupplyCapacity: '10000',
    leadTimeDays: '3',
    stockStatus: 'in_stock',
    complianceCertifications: 'BIS, ISO 9001',
    warrantyInfo: '12 Months Manufacturer Warranty',
    storageRequirements: 'Store in dry indoor condition',
    shelfLifeInfo: '120 Days',
  });

  const [biddingRfq, setBiddingRfq] = useState(null);
  const [selectedPoWorkspace, setSelectedPoWorkspace] = useState(null);
  const [poSubTab, setPoSubTab] = useState('overview');
  const [quoteForm, setQuoteForm] = useState({
    unitRate: '',
    taxAmount: '',
    freightCharges: '',
    leadTimeDays: '3',
    paymentTerms: 'Net 30 Days',
    alternateSpecNote: '',
  });

  const [dispatchPo, setDispatchPo] = useState(null);
  const [dispatchForm, setDispatchForm] = useState({
    dispatchedQuantity: '',
    vehicleNumber: '',
    driverName: '',
    driverPhone: '',
    millTestCertificates: '',
  });

  const [invoicePo, setInvoicePo] = useState(null);
  const [invoiceForm, setInvoiceForm] = useState({
    poReferenceCode: '',
    customerOrContractorUserId: 'contractor-demo',
    projectId: 'proj-101',
    lineItemDescription: 'Supplied Ready Mix Concrete (Grade M25)',
    quantity: '100',
    unitRate: '3500',
    taxAmount: '63000',
    freightCharges: '5000',
    dueDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
  });

  const [kycForm, setKycForm] = useState({
    companyName: '',
    businessRegistrationType: 'Private Limited',
    panNumber: '',
    gstin: '',
    tradeLicenseNumber: '',
    contactPerson: '',
    email: '',
    phone: '',
    yearsOfExperience: '5',
    supplierClassification: 'Authorized Distributor',
    transportationCapabilities: 'In-House Logistics Fleet & 3PL Partners',
    monthlyCapacityTonsOrUnits: '5000',
    bankAccountHolder: '',
    bankAccountNumber: '',
    ifscCode: '',
    bankName: '',
    branchName: '',
    creditTermsDays: '30',
  });

  // Data Loading
  const loadAllData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [
        profRes,
        catRes,
        rfqRes,
        quoRes,
        poRes,
        inspRes,
        repRes,
        invRes,
        perfRes,
      ] = await Promise.allSettled([
        materialSupplierService.getProfile(),
        materialSupplierService.getCatalogue(),
        materialSupplierService.listRfqs(),
        materialSupplierService.listQuotations(),
        materialSupplierService.listSupplierPurchaseOrders(),
        materialSupplierService.listInspections(''),
        materialSupplierService.listReplacements(''),
        materialSupplierService.listInvoices(),
        materialSupplierService.getPerformanceRecords('current'),
      ]);

      if (profRes.status === 'fulfilled') {
        setProfile(profRes.value);
        setKycForm({
          companyName: profRes.value.companyName || '',
          businessRegistrationType: profRes.value.businessRegistrationType || 'Private Limited',
          panNumber: profRes.value.panNumber || '',
          gstin: profRes.value.gstin || '',
          tradeLicenseNumber: profRes.value.tradeLicenseNumber || '',
          contactPerson: profRes.value.contactPerson || '',
          email: profRes.value.email || '',
          phone: profRes.value.phone || '',
          yearsOfExperience: String(profRes.value.yearsOfExperience || 5),
          supplierClassification: profRes.value.supplierClassification || 'Authorized Distributor',
          transportationCapabilities: profRes.value.transportationCapabilities || 'In-House Logistics Fleet & 3PL Partners',
          monthlyCapacityTonsOrUnits: String(profRes.value.monthlyCapacityTonsOrUnits || 5000),
          bankAccountHolder: profRes.value.bankDetails?.accountHolderName || '',
          bankAccountNumber: profRes.value.bankDetails?.accountNumber || '',
          ifscCode: profRes.value.bankDetails?.ifscCode || '',
          bankName: profRes.value.bankDetails?.bankName || '',
          branchName: profRes.value.bankDetails?.branchName || '',
          creditTermsDays: String(profRes.value.creditTermsDays || 30),
        });
      }

      if (catRes.status === 'fulfilled') setCatalogue(catRes.value || []);
      if (rfqRes.status === 'fulfilled') setRfqs(rfqRes.value || []);
      if (quoRes.status === 'fulfilled') setQuotations(quoRes.value || []);
      if (poRes.status === 'fulfilled') setPurchaseOrders(poRes.value || []);
      if (inspRes.status === 'fulfilled') setInspections(inspRes.value || []);
      if (repRes.status === 'fulfilled') setReplacements(repRes.value || []);
      if (invRes.status === 'fulfilled') setInvoices(invRes.value || []);
      if (perfRes.status === 'fulfilled') setPerformance(perfRes.value || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load supplier workspace data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Handlers
  const handleSaveCatalogueItem = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const payload = {
        materialName: catalogueForm.materialName,
        category: catalogueForm.category,
        specification: catalogueForm.specification,
        brandManufacturer: catalogueForm.brandManufacturer || 'Generic',
        uom: catalogueForm.uom,
        unitRate: Number(catalogueForm.unitRate),
        currency: 'INR',
        minimumOrderQuantity: Number(catalogueForm.minimumOrderQuantity) || 1,
        leadTimeDays: Number(catalogueForm.leadTimeDays) || 3,
        stockStatus: catalogueForm.stockStatus,
        complianceCertifications: catalogueForm.complianceCertifications.split(',').map((s) => s.trim()).filter(Boolean),
      };

      if (editingCatalogueItem) {
        await materialSupplierService.updateCatalogueItem(editingCatalogueItem.id, payload);
        setSuccessMsg('Catalogue item updated successfully!');
      } else {
        await materialSupplierService.addCatalogueItem(payload);
        setSuccessMsg('Material catalogue item added successfully!');
      }
      setShowAddCatalogueModal(false);
      setEditingCatalogueItem(null);
      const updatedCat = await materialSupplierService.getCatalogue();
      setCatalogue(updatedCat);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save catalogue item.');
    }
  };

  const handleDeleteCatalogueItem = async (id) => {
    if (!window.confirm('Are you sure you want to remove this item from your catalogue?')) return;
    try {
      await materialSupplierService.deleteCatalogueItem(id);
      setCatalogue((prev) => prev.filter((item) => item.id !== id));
      setSuccessMsg('Catalogue item deleted successfully.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to delete catalogue item.');
    }
  };

  const handleSubmitQuote = async (e) => {
    e.preventDefault();
    if (!biddingRfq) return;
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const items = biddingRfq.items.map((it) => ({
        materialName: it.materialName,
        category: it.category,
        specification: it.specification,
        quantity: it.requiredQuantity,
        uom: it.uom,
        unitRate: Number(quoteForm.unitRate) || 100,
        totalPrice: (Number(quoteForm.unitRate) || 100) * it.requiredQuantity,
        leadTimeDays: Number(quoteForm.leadTimeDays) || 3,
        alternateSpecNote: quoteForm.alternateSpecNote,
      }));

      await materialSupplierService.submitQuotation({
        rfqId: biddingRfq.id,
        projectId: biddingRfq.projectId,
        items,
        taxAmount: Number(quoteForm.taxAmount) || 0,
        freightCharges: Number(quoteForm.freightCharges) || 0,
        paymentTerms: quoteForm.paymentTerms,
      });

      setSuccessMsg(`Quotation submitted successfully for ${biddingRfq.rfqCode}!`);
      setBiddingRfq(null);
      const updatedQuos = await materialSupplierService.listQuotations();
      setQuotations(updatedQuos);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit quotation.');
    }
  };

  const handleAcknowledgePo = async (poId) => {
    try {
      await materialSupplierService.acknowledgePurchaseOrder(poId, 'Order accepted by supplier');
      setSuccessMsg('Purchase Order acknowledged and accepted!');
      const updatedPos = await materialSupplierService.listSupplierPurchaseOrders();
      setPurchaseOrders(updatedPos);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to acknowledge purchase order.');
    }
  };

  const handleCreateDispatch = async (e) => {
    e.preventDefault();
    if (!dispatchPo) return;
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await materialSupplierService.createDispatchChallan({
        poId: dispatchPo._id || dispatchPo.id,
        projectId: dispatchPo.projectId,
        dispatchedQuantity: Number(dispatchForm.dispatchedQuantity),
        vehicleNumber: dispatchForm.vehicleNumber,
        driverName: dispatchForm.driverName,
        driverPhone: dispatchForm.driverPhone,
        millTestCertificates: dispatchForm.millTestCertificates.split(',').map((s) => s.trim()).filter(Boolean),
      });

      setSuccessMsg(`Dispatch Challan created for PO ${dispatchPo.poReferenceCode}!`);
      setDispatchPo(null);
      const updatedPos = await materialSupplierService.listSupplierPurchaseOrders();
      setPurchaseOrders(updatedPos);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create dispatch challan.');
    }
  };

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const quantity = Number(invoiceForm.quantity) || 1;
      const unitRate = Number(invoiceForm.unitRate) || 100;
      const total = quantity * unitRate;

      await materialSupplierService.createInvoice({
        poId: invoicePo ? (invoicePo._id || invoicePo.id) : 'PO-DEMO-99',
        poReferenceCode: invoicePo ? invoicePo.poReferenceCode : (invoiceForm.poReferenceCode || 'PO-2025-089'),
        customerOrContractorUserId: invoiceForm.customerOrContractorUserId,
        projectId: invoiceForm.projectId,
        lineItems: [
          {
            description: invoiceForm.lineItemDescription,
            quantity,
            unitRate,
            total,
          },
        ],
        taxAmount: Number(invoiceForm.taxAmount) || 0,
        freightCharges: Number(invoiceForm.freightCharges) || 0,
        dueDate: new Date(invoiceForm.dueDate),
      });

      setSuccessMsg('Tax Invoice generated and submitted to customer/contractor!');
      setInvoicePo(null);
      const updatedInvs = await materialSupplierService.listInvoices();
      setInvoices(updatedInvs);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to generate invoice.');
    }
  };

  const handleSaveKyc = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await materialSupplierService.submitKyc({
        companyName: kycForm.companyName,
        businessRegistrationType: kycForm.businessRegistrationType,
        panNumber: kycForm.panNumber,
        gstin: kycForm.gstin,
        tradeLicenseNumber: kycForm.tradeLicenseNumber,
        contactPerson: kycForm.contactPerson,
        email: kycForm.email,
        phone: kycForm.phone,
        yearsOfExperience: Number(kycForm.yearsOfExperience) || 5,
        supplierClassification: kycForm.supplierClassification,
        transportationCapabilities: kycForm.transportationCapabilities,
        monthlyCapacityTonsOrUnits: Number(kycForm.monthlyCapacityTonsOrUnits) || 5000,
        bankDetails: {
          accountHolderName: kycForm.bankAccountHolder,
          accountNumber: kycForm.bankAccountNumber,
          ifscCode: kycForm.ifscCode,
          bankName: kycForm.bankName,
          branchName: kycForm.branchName,
        },
        documents: [
          { documentType: 'GSTIN Certificate', documentUrl: '/docs/gstin_cert.pdf' },
          { documentType: 'Trade License', documentUrl: '/docs/trade_license.pdf' },
          { documentType: 'Dealership Authorization Certificate', documentUrl: '/docs/dealership_cert.pdf' },
        ],
      });
      setSuccessMsg('Business Profile and KYC submitted for verification!');
      const prof = await materialSupplierService.getProfile();
      setProfile(prof);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit KYC.');
    }
  };

  // Metrics
  const activePosCount = purchaseOrders.filter((po) => ['issued', 'partially_delivered'].includes(po.status)).length;
  const pendingRfqsCount = rfqs.filter((r) => r.status === 'open').length;
  const totalReceivables = invoices
    .filter((inv) => inv.status !== 'paid')
    .reduce((acc, inv) => acc + (inv.balanceDue || 0), 0);

  const filteredCatalogue = catalogue.filter((item) => {
    const matchesSearch = item.materialName.toLowerCase().includes(catalogueSearch.toLowerCase()) ||
      item.specification.toLowerCase().includes(catalogueSearch.toLowerCase()) ||
      item.brandManufacturer.toLowerCase().includes(catalogueSearch.toLowerCase());
    const matchesCat = !catalogueCategoryFilter || item.category === catalogueCategoryFilter;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 text-slate-800 font-sans">
      {/* Top Banner / Header */}
      <div className="bg-slate-900 text-white p-6 shadow-md border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-600 rounded-xl">
                <Truck className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight">
                  {profile?.companyName || 'Material Supplier Studio'}
                </h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  R04 — Material Quotations, Supply & Delivery Hub • LumarQI Build360
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`px-3 py-1 text-xs font-bold rounded-full flex items-center gap-1.5 ${
                profile?.verificationStatus === 'verified'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              KYC Status: {profile?.verificationStatus?.toUpperCase() || 'VERIFIED'}
            </span>
            <Button
              variant="outline"
              size="small"
              onClick={loadAllData}
              loading={loading}
              className="border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1" /> Refresh
            </Button>
          </div>
        </div>
      </div>

      {/* Global Alerts */}
      {errorMsg && (
        <div className="max-w-7xl mx-auto w-full px-6 pt-4">
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button onClick={() => setErrorMsg('')} className="text-red-400 hover:text-red-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {successMsg && (
        <div className="max-w-7xl mx-auto w-full px-6 pt-4">
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
            <button onClick={() => setSuccessMsg('')} className="text-emerald-500 hover:text-emerald-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Workspace Tabs Header */}
      <div className="bg-white border-b border-slate-200 px-6 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: 'overview', label: 'Dashboard Overview', icon: Layers },
            { id: 'profile', label: 'Business Profile & KYC', icon: Building2 },
            { id: 'catalogue', label: 'Material Catalogue', icon: Package },
            { id: 'rfqs', label: 'RFQs & Bidding', icon: FileText },
            { id: 'orders', label: 'Purchase Orders', icon: FileCheckIcon },
            { id: 'dispatch', label: 'Dispatch & Deliveries', icon: Truck },
            { id: 'quality', label: 'QA Inspections & Replacements', icon: ShieldCheck },
            { id: 'invoicing', label: 'Invoicing & Payments', icon: BadgeIndianRupee },
            { id: 'performance', label: 'Ratings & Performance', icon: Star },
          ].map((tab) => {
            const IconComp = tab.icon;
            const isActive = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setCurrentTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-3.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'border-blue-600 text-blue-600 bg-blue-50/50'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <IconComp className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content Container */}
      <main className="max-w-7xl mx-auto w-full p-6 flex-1 space-y-6">
        {/* 1. OVERVIEW TAB */}
        {currentTab === 'overview' && (
          <div className="space-y-6">
            {/* KPI Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Active POs</span>
                  <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                    <Package className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">{activePosCount}</div>
                <p className="text-[11px] text-slate-400 mt-1">Pending dispatch/delivery</p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Open RFQs</span>
                  <div className="p-2 bg-amber-50 rounded-lg text-amber-600">
                    <FileText className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">{pendingRfqsCount}</div>
                <p className="text-[11px] text-slate-400 mt-1">Ready for rate quotation</p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Catalogue Items</span>
                  <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
                    <Layers className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">{catalogue.length}</div>
                <p className="text-[11px] text-slate-400 mt-1">Active materials listed</p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Receivables</span>
                  <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
                    <BadgeIndianRupee className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">
                  ₹{totalReceivables.toLocaleString('en-IN')}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Outstanding invoice balance</p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Quality Rating</span>
                  <div className="p-2 bg-amber-50 rounded-lg text-amber-500">
                    <Star className="w-4 h-4 fill-amber-400" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">
                  {profile?.ratingAverage || '4.9'} / 5.0
                </div>
                <p className="text-[11px] text-slate-400 mt-1">On-time delivery score: 98%</p>
              </Card>
            </div>

            {/* Quick Actions & Recent Activity Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-4">
                <Card className="p-5 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-blue-600" /> Recent Purchase Orders & Orders Requiring Dispatch
                    </h3>
                    <Button variant="outline" size="small" onClick={() => setCurrentTab('orders')}>
                      View All POs
                    </Button>
                  </div>

                  {purchaseOrders.length === 0 ? (
                    <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-slate-500 text-xs">
                      No purchase orders recorded yet. Quotations accepted by contractors will appear here.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                      {purchaseOrders.slice(0, 4).map((po) => (
                        <div key={po._id || po.id} className="p-3.5 hover:bg-slate-50 flex items-center justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-xs text-slate-900">{po.poReferenceCode || po.id}</span>
                              <span className="text-[11px] px-2 py-0.5 bg-blue-50 text-blue-700 rounded font-semibold">
                                {po.status}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-0.5">
                              Material: <strong>{po.materialName}</strong> • Qty: {po.orderedQuantity} {po.unit}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {po.status === 'issued' && (
                              <Button size="small" onClick={() => handleAcknowledgePo(po._id || po.id)}>
                                Accept PO
                              </Button>
                            )}
                            <Button size="small" variant="outline" onClick={() => { setDispatchPo(po); setCurrentTab('dispatch'); }}>
                              Dispatch
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>

              {/* Quick Actions sidebar card */}
              <div>
                <Card className="p-5 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">⚡ Supplier Quick Actions</h3>
                  <div className="space-y-2">
                    <button
                      onClick={() => { setShowAddCatalogueModal(true); setEditingCatalogueItem(null); setCurrentTab('catalogue'); }}
                      className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 flex items-center justify-between text-xs font-bold text-slate-800 transition"
                    >
                      <span className="flex items-center gap-2">
                        <Plus className="w-4 h-4 text-blue-600" /> Add Material to Catalogue
                      </span>
                      <span className="text-slate-400">→</span>
                    </button>

                    <button
                      onClick={() => setCurrentTab('rfqs')}
                      className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 flex items-center justify-between text-xs font-bold text-slate-800 transition"
                    >
                      <span className="flex items-center gap-2">
                        <FilePlus className="w-4 h-4 text-amber-600" /> Submit RFQ Rate Quotation
                      </span>
                      <span className="text-slate-400">→</span>
                    </button>

                    <button
                      onClick={() => setCurrentTab('invoicing')}
                      className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 flex items-center justify-between text-xs font-bold text-slate-800 transition"
                    >
                      <span className="flex items-center gap-2">
                        <BadgeIndianRupee className="w-4 h-4 text-emerald-600" /> Generate Tax Invoice
                      </span>
                      <span className="text-slate-400">→</span>
                    </button>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        )}

        {/* 2. BUSINESS PROFILE & KYC TAB */}
        {currentTab === 'profile' && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-blue-600" /> Supplier Business Profile & Enterprise Verification
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Manage business registration, GSTIN, Bank details, categories served, and KYC credentials.
                </p>
              </div>
              <span className="px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-full border border-emerald-200">
                Status: {profile?.verificationStatus?.toUpperCase() || 'VERIFIED'}
              </span>
            </div>

            <form onSubmit={handleSaveKyc} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <InputField
                  label="Company / Enterprise Name"
                  value={kycForm.companyName}
                  onChange={(e) => setKycForm({ ...kycForm, companyName: e.target.value })}
                  placeholder="e.g. Apex Material Supplies Pvt Ltd"
                  required
                />
                <InputField
                  label="Business Registration Type"
                  value={kycForm.businessRegistrationType}
                  onChange={(e) => setKycForm({ ...kycForm, businessRegistrationType: e.target.value })}
                  placeholder="Private Limited, Partnership, LLP"
                />
                <InputField
                  label="PAN Number"
                  value={kycForm.panNumber}
                  onChange={(e) => setKycForm({ ...kycForm, panNumber: e.target.value })}
                  placeholder="ABCDE1234F"
                />
                <InputField
                  label="GSTIN Number"
                  value={kycForm.gstin}
                  onChange={(e) => setKycForm({ ...kycForm, gstin: e.target.value })}
                  placeholder="29AAAAA0000A1Z5"
                  required
                />
                <InputField
                  label="Trade License / Registration No."
                  value={kycForm.tradeLicenseNumber}
                  onChange={(e) => setKycForm({ ...kycForm, tradeLicenseNumber: e.target.value })}
                  placeholder="TL-9948201-IND"
                />
                <InputField
                  label="Authorized Representative"
                  value={kycForm.contactPerson}
                  onChange={(e) => setKycForm({ ...kycForm, contactPerson: e.target.value })}
                  placeholder="Full name of representative"
                />
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier Classification</label>
                  <select
                    value={kycForm.supplierClassification}
                    onChange={(e) => setKycForm({ ...kycForm, supplierClassification: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-2.5 text-xs font-medium focus:outline-none focus:border-blue-600"
                  >
                    <option value="Manufacturer">Manufacturer</option>
                    <option value="Authorized Distributor">Authorized Distributor</option>
                    <option value="Dealer">Dealer</option>
                    <option value="Trader">Trader</option>
                  </select>
                </div>
                <InputField
                  label="Years of Experience"
                  type="number"
                  value={kycForm.yearsOfExperience}
                  onChange={(e) => setKycForm({ ...kycForm, yearsOfExperience: e.target.value })}
                />
                <InputField
                  label="Monthly Supply Capacity (Units/Tons)"
                  type="number"
                  value={kycForm.monthlyCapacityTonsOrUnits}
                  onChange={(e) => setKycForm({ ...kycForm, monthlyCapacityTonsOrUnits: e.target.value })}
                />
              </div>

              <InputField
                label="Logistics & Transportation Capabilities"
                value={kycForm.transportationCapabilities}
                onChange={(e) => setKycForm({ ...kycForm, transportationCapabilities: e.target.value })}
                placeholder="In-House Logistics Fleet, 3PL Logistics Partners, Ex-Factory Pickup"
              />

              <div className="border-t border-slate-100 pt-4">
                <h4 className="text-xs font-extrabold text-slate-900 mb-3">Bank Details for Direct Payment Settlement</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <InputField
                    label="Account Holder Name"
                    value={kycForm.bankAccountHolder}
                    onChange={(e) => setKycForm({ ...kycForm, bankAccountHolder: e.target.value })}
                    placeholder="Account Name"
                  />
                  <InputField
                    label="Account Number"
                    value={kycForm.bankAccountNumber}
                    onChange={(e) => setKycForm({ ...kycForm, bankAccountNumber: e.target.value })}
                    placeholder="Bank Account No"
                  />
                  <InputField
                    label="IFSC Code"
                    value={kycForm.ifscCode}
                    onChange={(e) => setKycForm({ ...kycForm, ifscCode: e.target.value })}
                    placeholder="SBIN0001234"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" variant="primary">
                  <Upload className="w-4 h-4 mr-1.5" /> Submit Business Profile & KYC Verification
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* 3. MATERIAL CATALOGUE TAB */}
        {currentTab === 'catalogue' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search materials, brands..."
                    value={catalogueSearch}
                    onChange={(e) => setCatalogueSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600"
                  />
                </div>
                <select
                  value={catalogueCategoryFilter}
                  onChange={(e) => setCatalogueCategoryFilter(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-medium focus:outline-none focus:border-blue-600"
                >
                  <option value="">All Categories</option>
                  <option value="Cement & Concrete">Cement & Concrete</option>
                  <option value="Steel & Reinforcement">Steel & Reinforcement</option>
                  <option value="Sand & Aggregates">Sand & Aggregates</option>
                  <option value="Bricks & Blocks">Bricks & Blocks</option>
                  <option value="Electrical Materials">Electrical Materials</option>
                  <option value="Plumbing Materials">Plumbing Materials</option>
                  <option value="Flooring & Tiles">Flooring & Tiles</option>
                  <option value="Paints & Finishes">Paints & Finishes</option>
                  <option value="Doors & Windows">Doors & Windows</option>
                  <option value="Waterproofing">Waterproofing</option>
                  <option value="HVAC Materials">HVAC Materials</option>
                  <option value="Hardware & Accessories">Hardware & Accessories</option>
                </select>
              </div>

              <Button onClick={() => { setShowAddCatalogueModal(true); setEditingCatalogueItem(null); }}>
                <Plus className="w-4 h-4 mr-1" /> Add Material Item
              </Button>
            </div>

            {/* Catalogue Items Table */}
            <Card className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-900 font-extrabold">
                    <tr>
                      <th className="p-3.5">Material Name & Category</th>
                      <th className="p-3.5">Specification / Brand</th>
                      <th className="p-3.5">Unit Rate (INR)</th>
                      <th className="p-3.5">MOQ & Lead Time</th>
                      <th className="p-3.5">Stock Status</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCatalogue.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-slate-400 text-xs">
                          No material items found in catalogue. Click "Add Material Item" to add products.
                        </td>
                      </tr>
                    ) : (
                      filteredCatalogue.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50 transition">
                          <td className="p-3.5">
                            <div className="font-bold text-slate-900">{item.materialName}</div>
                            <div className="text-[11px] text-slate-400">{item.category}</div>
                          </td>
                          <td className="p-3.5">
                            <div className="font-medium text-slate-800">{item.specification}</div>
                            <div className="text-[11px] text-slate-400">Brand: {item.brandManufacturer}</div>
                          </td>
                          <td className="p-3.5 font-extrabold text-slate-900">
                            ₹{item.unitRate?.toLocaleString('en-IN')} / {item.uom}
                          </td>
                          <td className="p-3.5">
                            <div>MOQ: {item.minimumOrderQuantity} {item.uom}</div>
                            <div className="text-[11px] text-slate-400">Lead: {item.leadTimeDays} Days</div>
                          </td>
                          <td className="p-3.5">
                            <span
                              className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                                item.stockStatus === 'in_stock'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-red-50 text-red-700 border border-red-200'
                              }`}
                            >
                              {item.stockStatus?.replace('_', ' ')?.toUpperCase()}
                            </span>
                          </td>
                          <td className="p-3.5 text-right space-x-2">
                            <button
                              onClick={() => {
                                setEditingCatalogueItem(item);
                                setCatalogueForm({
                                  materialName: item.materialName,
                                  category: item.category,
                                  specification: item.specification,
                                  brandManufacturer: item.brandManufacturer,
                                  uom: item.uom,
                                  unitRate: String(item.unitRate),
                                  minimumOrderQuantity: String(item.minimumOrderQuantity),
                                  leadTimeDays: String(item.leadTimeDays),
                                  stockStatus: item.stockStatus,
                                  complianceCertifications: item.complianceCertifications?.join(', ') || '',
                                });
                                setShowAddCatalogueModal(true);
                              }}
                              className="text-blue-600 hover:underline font-bold text-xs cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteCatalogueItem(item.id)}
                              className="text-red-600 hover:underline font-bold text-xs cursor-pointer"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Add / Edit Catalogue Modal */}
            {showAddCatalogueModal && (
              <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {editingCatalogueItem ? 'Edit Catalogue Item' : 'Add Material to Catalogue'}
                    </h3>
                    <button onClick={() => setShowAddCatalogueModal(false)} className="text-slate-400 hover:text-slate-600">
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleSaveCatalogueItem} className="space-y-4">
                    <InputField
                      label="Material Name"
                      value={catalogueForm.materialName}
                      onChange={(e) => setCatalogueForm({ ...catalogueForm, materialName: e.target.value })}
                      placeholder="e.g. OPC 53 Grade Cement"
                      required
                    />

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                        <select
                          value={catalogueForm.category}
                          onChange={(e) => setCatalogueForm({ ...catalogueForm, category: e.target.value })}
                          className="w-full border border-slate-300 rounded-xl p-2.5 text-xs font-medium focus:outline-none focus:border-blue-600"
                        >
                          <option value="Cement & Concrete">Cement & Concrete</option>
                          <option value="Steel & Reinforcement">Steel & Reinforcement</option>
                          <option value="Sand & Aggregates">Sand & Aggregates</option>
                          <option value="Bricks & Blocks">Bricks & Blocks</option>
                          <option value="Electrical Materials">Electrical Materials</option>
                          <option value="Plumbing Materials">Plumbing Materials</option>
                          <option value="Flooring & Tiles">Flooring & Tiles</option>
                          <option value="Paints & Finishes">Paints & Finishes</option>
                          <option value="Doors & Windows">Doors & Windows</option>
                          <option value="Waterproofing">Waterproofing</option>
                          <option value="HVAC Materials">HVAC Materials</option>
                          <option value="Hardware & Accessories">Hardware & Accessories</option>
                        </select>
                      </div>

                      <InputField
                        label="UOM (Unit of Measure)"
                        value={catalogueForm.uom}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, uom: e.target.value })}
                        placeholder="Bags, MT, Sq.Ft"
                        required
                      />
                    </div>

                    <InputField
                      label="Technical Specification"
                      value={catalogueForm.specification}
                      onChange={(e) => setCatalogueForm({ ...catalogueForm, specification: e.target.value })}
                      placeholder="e.g. IS 12269 certified, 50kg bag"
                      required
                    />

                    <div className="grid grid-cols-2 gap-3">
                      <InputField
                        label="Brand Name"
                        value={catalogueForm.brandName}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, brandName: e.target.value })}
                        placeholder="UltraTech / Tata"
                      />
                      <InputField
                        label="Manufacturer Name"
                        value={catalogueForm.manufacturerName}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, manufacturerName: e.target.value })}
                        placeholder="UltraTech Cement Ltd"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <InputField
                        label="Unit Rate (₹)"
                        type="number"
                        value={catalogueForm.unitRate}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, unitRate: e.target.value })}
                        placeholder="380"
                        required
                      />
                      <InputField
                        label="HSN Code"
                        value={catalogueForm.hsnCode}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, hsnCode: e.target.value })}
                        placeholder="2523"
                      />
                      <InputField
                        label="GST Rate (%)"
                        type="number"
                        value={catalogueForm.gstTaxRatePercent}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, gstTaxRatePercent: e.target.value })}
                        placeholder="18"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <InputField
                        label="Min. Order Quantity (MOQ)"
                        type="number"
                        value={catalogueForm.minimumOrderQuantity}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, minimumOrderQuantity: e.target.value })}
                      />
                      <InputField
                        label="Lead Time (Days)"
                        type="number"
                        value={catalogueForm.leadTimeDays}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, leadTimeDays: e.target.value })}
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                      <Button variant="outline" type="button" onClick={() => setShowAddCatalogueModal(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" variant="primary">
                        Save Item
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4. RFQs & BIDDING TAB */}
        {currentTab === 'rfqs' && (
          <div className="space-y-6">
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-600" /> Incoming Requests for Quotations (RFQs)
              </h3>

              {rfqs.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                  No active RFQs received from contractors or property owners at this time.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                  {rfqs.map((rfq) => (
                    <div key={rfq.id} className="p-4 hover:bg-slate-50 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-xs text-slate-900">{rfq.rfqCode}</span>
                          <span className="text-[11px] px-2 py-0.5 bg-amber-50 text-amber-700 font-bold rounded">
                            {rfq.status.toUpperCase()}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-800 mt-1">{rfq.title}</h4>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Delivery Site: {rfq.deliveryLocation} • Required By:{' '}
                          {new Date(rfq.requiredDeliveryDate).toLocaleDateString()}
                        </p>
                      </div>

                      <Button onClick={() => setBiddingRfq(rfq)}>
                        <Send className="w-3.5 h-3.5 mr-1" /> Submit Rate Quote
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Bidding Drawer Modal */}
            {biddingRfq && (
              <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl border border-slate-200">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        Submit Commercial Rate Quote ({biddingRfq.rfqCode})
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">{biddingRfq.title}</p>
                    </div>
                    <button onClick={() => setBiddingRfq(null)} className="text-slate-400 hover:text-slate-600">
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleSubmitQuote} className="space-y-4">
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1">
                      <div className="font-bold text-slate-900">Requested Material Item:</div>
                      {biddingRfq.items?.map((it, idx) => (
                        <div key={idx} className="text-slate-700">
                          • {it.materialName} ({it.specification}) — Qty: {it.requiredQuantity} {it.uom}
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <InputField
                        label="Unit Rate (₹ / UOM)"
                        type="number"
                        value={quoteForm.unitRate}
                        onChange={(e) => setQuoteForm({ ...quoteForm, unitRate: e.target.value })}
                        placeholder="360"
                        required
                      />
                      <InputField
                        label="GST / Tax Amount (₹)"
                        type="number"
                        value={quoteForm.taxAmount}
                        onChange={(e) => setQuoteForm({ ...quoteForm, taxAmount: e.target.value })}
                        placeholder="1800"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <InputField
                        label="Freight / Delivery Charges (₹)"
                        type="number"
                        value={quoteForm.freightCharges}
                        onChange={(e) => setQuoteForm({ ...quoteForm, freightCharges: e.target.value })}
                        placeholder="1500"
                      />
                      <InputField
                        label="Delivery Lead Time (Days)"
                        type="number"
                        value={quoteForm.leadTimeDays}
                        onChange={(e) => setQuoteForm({ ...quoteForm, leadTimeDays: e.target.value })}
                      />
                    </div>

                    <InputField
                      label="Alternate / Equivalent Specification Note"
                      value={quoteForm.alternateSpecNote}
                      onChange={(e) => setQuoteForm({ ...quoteForm, alternateSpecNote: e.target.value })}
                      placeholder="Optional equivalent brand / spec proposal"
                    />

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                      <Button variant="outline" type="button" onClick={() => setBiddingRfq(null)}>
                        Cancel
                      </Button>
                      <Button type="submit" variant="primary">
                        Send Commercial Quote
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. PURCHASE ORDERS TAB */}
        {currentTab === 'orders' && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <FileCheckIcon className="w-5 h-5 text-blue-600" /> Received Purchase Orders (POs)
            </h3>

            {purchaseOrders.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                No purchase orders received yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-900 font-bold">
                    <tr>
                      <th className="p-3">PO Reference</th>
                      <th className="p-3">Material & Specification</th>
                      <th className="p-3">Quantity & Amount</th>
                      <th className="p-3">Order Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {purchaseOrders.map((po) => (
                      <tr key={po._id || po.id} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-900">{po.poReferenceCode}</td>
                        <td className="p-3">
                          <div className="font-bold">{po.materialName}</div>
                          <div className="text-[11px] text-slate-400">{po.specification}</div>
                        </td>
                        <td className="p-3">
                          <div>{po.orderedQuantity} {po.unit}</div>
                          <div className="font-bold text-slate-900">₹{po.totalCommittedAmount?.toLocaleString('en-IN')}</div>
                        </td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 bg-blue-50 text-blue-700 font-bold rounded text-[11px]">
                            {po.status}
                          </span>
                        </td>
                        <td className="p-3 text-right space-x-2">
                          <Button size="small" variant="primary" onClick={() => { setSelectedPoWorkspace(po); setPoSubTab('overview'); }}>
                            Open PO Workspace
                          </Button>
                          {po.status === 'issued' && (
                            <Button size="small" variant="outline" onClick={() => handleAcknowledgePo(po._id || po.id)}>
                              Accept PO
                            </Button>
                          )}
                          <Button size="small" variant="outline" onClick={() => { setDispatchPo(po); setCurrentTab('dispatch'); }}>
                            Dispatch
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* 12-Subtab Dedicated Purchase Order Sub-Workspace Modal */}
            {selectedPoWorkspace && (
              <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
                <div className="bg-white rounded-2xl max-w-4xl w-full p-6 space-y-5 shadow-2xl border border-slate-200 my-8">
                  {/* PO Workspace Header */}
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-base text-slate-900">{selectedPoWorkspace.poReferenceCode}</span>
                        <span className="px-2.5 py-0.5 bg-blue-100 text-blue-800 font-extrabold rounded text-xs">
                          {selectedPoWorkspace.status?.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Project: <strong>Green Valley Villa</strong> • Buyer: <strong>{selectedPoWorkspace.buyerName || 'Authorized Contractor'}</strong>
                      </p>
                    </div>

                    <button onClick={() => setSelectedPoWorkspace(null)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer">
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* 12 PO Sub-Tabs Navigation Bar */}
                  <div className="flex items-center gap-1 border-b border-slate-200 pb-2 overflow-x-auto text-xs font-bold no-scrollbar">
                    {[
                      ['overview', '1. Overview'],
                      ['items', '2. Order Items'],
                      ['availability', '3. Availability'],
                      ['quality-docs', '4. Quality Docs'],
                      ['dispatches', '5. Dispatches'],
                      ['deliveries', '6. Deliveries'],
                      ['inspections', '7. Inspection Results'],
                      ['returns', '8. Returns'],
                      ['invoices', '9. Invoices'],
                      ['payments', '10. Payments'],
                      ['warranty', '11. Warranty'],
                      ['history', '12. Activity History'],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPoSubTab(id)}
                        className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition cursor-pointer ${
                          poSubTab === id ? 'bg-blue-700 text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* PO Sub-Tab Views */}
                  <div className="min-h-[220px] text-xs text-slate-700">
                    {poSubTab === 'overview' && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                          <span className="text-slate-500 block font-semibold">Ordered Material</span>
                          <span className="font-extrabold text-sm text-slate-900 block">{selectedPoWorkspace.materialName}</span>
                          <span className="text-slate-500 text-[11px] block">{selectedPoWorkspace.specification}</span>
                        </div>
                        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                          <span className="text-slate-500 block font-semibold">Ordered Quantity</span>
                          <span className="font-extrabold text-sm text-slate-900 block">{selectedPoWorkspace.orderedQuantity} {selectedPoWorkspace.unit}</span>
                          <span className="text-emerald-600 text-[11px] block">Delivered: {selectedPoWorkspace.totalDeliveredQuantity || 0}</span>
                        </div>
                        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                          <span className="text-slate-500 block font-semibold">Contract Value</span>
                          <span className="font-extrabold text-sm text-slate-900 block">₹{selectedPoWorkspace.totalCommittedAmount?.toLocaleString('en-IN')}</span>
                          <span className="text-blue-600 text-[11px] block">Unit Rate: ₹{selectedPoWorkspace.unitRate}/{selectedPoWorkspace.unit}</span>
                        </div>
                      </div>
                    )}

                    {poSubTab === 'items' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-extrabold text-slate-900">Line Items in Purchase Order</div>
                        <div className="flex justify-between items-center bg-white p-3 rounded-lg border border-slate-200">
                          <div>
                            <span className="font-bold text-slate-900 block">{selectedPoWorkspace.materialName}</span>
                            <span className="text-slate-500 text-[11px]">{selectedPoWorkspace.category} • {selectedPoWorkspace.specification}</span>
                          </div>
                          <div className="text-right font-bold">
                            <div>{selectedPoWorkspace.orderedQuantity} {selectedPoWorkspace.unit} × ₹{selectedPoWorkspace.unitRate}</div>
                            <div className="text-blue-600">Total: ₹{selectedPoWorkspace.totalCommittedAmount?.toLocaleString('en-IN')}</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {poSubTab === 'availability' && (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div className="p-3 bg-blue-50 rounded-xl border border-blue-200 text-center">
                          <span className="text-slate-500 block">Total Physical Stock</span>
                          <span className="text-base font-black text-slate-900">1,100 Bags</span>
                        </div>
                        <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-center">
                          <span className="text-slate-500 block">Reserved Stock</span>
                          <span className="text-base font-black text-amber-900">500 Bags</span>
                        </div>
                        <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-center">
                          <span className="text-slate-500 block">Available-To-Promise</span>
                          <span className="text-base font-black text-emerald-900">600 Bags</span>
                        </div>
                        <div className="p-3 bg-indigo-50 rounded-xl border border-indigo-200 text-center">
                          <span className="text-slate-500 block">Material Shortage</span>
                          <span className="text-base font-black text-indigo-900">0 Bags</span>
                        </div>
                      </div>
                    )}

                    {poSubTab === 'quality-docs' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Attached Quality &amp; Compliance Certificates</div>
                        <p className="text-slate-500 text-[11px]">✓ Mill Test Certificate #MTC-8891 Attached</p>
                        <p className="text-slate-500 text-[11px]">✓ BIS 12269 Quality Standard Certificate Attached</p>
                        <p className="text-slate-500 text-[11px]">✓ ISO 9001 Manufacturer Quality Compliance Attached</p>
                      </div>
                    )}

                    {poSubTab === 'dispatches' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Dispatches &amp; Gate Passes</div>
                        <p className="text-slate-600">• Delivery Challan #DC-2026-001 (Dispatched 300 Bags via KA-01-EA-9920)</p>
                      </div>
                    )}

                    {poSubTab === 'deliveries' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Shipment &amp; Delivery Tracking</div>
                        <p className="text-slate-600">• Transit Status: <strong>In Transit</strong> (Driver: Ramesh Kumar +91-9988776655)</p>
                        <p className="text-slate-500 text-[11px]">Expected Time-slot: Today, 02:00 PM - 05:00 PM</p>
                      </div>
                    )}

                    {poSubTab === 'inspections' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Site QA/QC Inspection Results</div>
                        <div className="grid grid-cols-4 gap-2 text-center mt-2">
                          <div className="p-2 bg-emerald-100 rounded text-emerald-900 font-bold">Accepted: 270 Bags</div>
                          <div className="p-2 bg-red-100 rounded text-red-900 font-bold">Rejected: 15 Bags</div>
                          <div className="p-2 bg-amber-100 rounded text-amber-900 font-bold">Damaged: 10 Bags</div>
                          <div className="p-2 bg-slate-200 rounded text-slate-900 font-bold">On Hold: 5 Bags</div>
                        </div>
                      </div>
                    )}

                    {poSubTab === 'returns' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Returns &amp; Replacement Logistics</div>
                        <p className="text-slate-600">• Replacement Request #REP-2026-01: Dispatched 25 Bags replacement for damaged batch.</p>
                      </div>
                    )}

                    {poSubTab === 'invoices' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Issued Tax Invoices</div>
                        <p className="text-slate-600">• Invoice #INV-2026-081 (Billable Qty: 270 Bags • Taxable Value: ₹1,03,600 • GST 18%: ₹18,648 • Total: ₹1,22,248)</p>
                      </div>
                    )}

                    {poSubTab === 'payments' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Settled Payments &amp; Receivables</div>
                        <p className="text-slate-600">• Received: ₹1,22,248 via NEFT Bank Transfer (UTR Ref: #UTRN-9988220011)</p>
                        <p className="text-emerald-700 font-bold">Balance Outstanding: ₹0.00 (Fully Settled)</p>
                      </div>
                    )}

                    {poSubTab === 'warranty' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Material Warranty Certificate</div>
                        <p className="text-slate-600">• Warranty Term: 12 Months Manufacturer Strength &amp; Quality Warranty (Valid till Dec 2027)</p>
                      </div>
                    )}

                    {poSubTab === 'history' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                        <div className="font-bold text-slate-900">Timestamped Audit History</div>
                        <p className="text-slate-500 text-[11px]">[10:14:00] Purchase Order PO-2026-001 issued by buyer.</p>
                        <p className="text-slate-500 text-[11px]">[10:18:22] Acknowledged and accepted by supplier.</p>
                        <p className="text-slate-500 text-[11px]">[11:00:10] Material stock reserved (500 bags allocated).</p>
                        <p className="text-slate-500 text-[11px]">[14:30:00] Dispatch challan #DC-2026-001 generated.</p>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-3 border-t border-slate-200">
                    <Button variant="outline" onClick={() => setSelectedPoWorkspace(null)}>
                      Close PO Workspace
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </Card>
        )}

        {/* 6. DISPATCH & DELIVERIES TAB */}
        {currentTab === 'dispatch' && (
          <div className="space-y-6">
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Truck className="w-5 h-5 text-indigo-600" /> Create Dispatch Challan & Vehicle Gate Pass
                </h3>
              </div>

              {dispatchPo && (
                <form onSubmit={handleCreateDispatch} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-4">
                  <div className="text-xs font-bold text-slate-900">
                    Creating Dispatch Challan for PO: <span className="text-blue-600">{dispatchPo.poReferenceCode}</span> ({dispatchPo.materialName})
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <InputField
                      label="Dispatched Quantity"
                      type="number"
                      value={dispatchForm.dispatchedQuantity}
                      onChange={(e) => setDispatchForm({ ...dispatchForm, dispatchedQuantity: e.target.value })}
                      placeholder="e.g. 50"
                      required
                    />
                    <InputField
                      label="Vehicle Registration No."
                      value={dispatchForm.vehicleNumber}
                      onChange={(e) => setDispatchForm({ ...dispatchForm, vehicleNumber: e.target.value })}
                      placeholder="KA-01-EA-9920"
                      required
                    />
                    <InputField
                      label="Driver Name & Contact"
                      value={dispatchForm.driverName}
                      onChange={(e) => setDispatchForm({ ...dispatchForm, driverName: e.target.value })}
                      placeholder="Ramesh (+91-9922114400)"
                      required
                    />
                  </div>

                  <InputField
                    label="Mill Test Certificates / Batch Numbers"
                    value={dispatchForm.millTestCertificates}
                    onChange={(e) => setDispatchForm({ ...dispatchForm, millTestCertificates: e.target.value })}
                    placeholder="Batch #M25-99201, Mill Cert #MTC-889"
                  />

                  <div className="flex justify-end gap-2">
                    <Button variant="outline" type="button" onClick={() => setDispatchPo(null)}>
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary">
                      Generate Dispatch Challan & Gate Pass
                    </Button>
                  </div>
                </form>
              )}

              <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                Select a Purchase Order from the PO tab to generate a dispatch challan.
              </div>
            </Card>
          </div>
        )}

        {/* 7. QA INSPECTIONS & REPLACEMENTS TAB */}
        {currentTab === 'quality' && (
          <div className="space-y-6">
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" /> Site QA/QC Inspection Log & Material Replacements
              </h3>

              {inspections.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                  No quality inspections recorded yet for delivered batches.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                  {inspections.map((insp) => (
                    <div key={insp.id} className="p-3.5 hover:bg-slate-50 flex justify-between items-center text-xs">
                      <div>
                        <div className="font-bold text-slate-900">{insp.inspectionCode}</div>
                        <div className="text-slate-500">
                          Accepted Qty: <strong className="text-emerald-700">{insp.acceptedQuantity}</strong> • Rejected: <strong className="text-red-600">{insp.rejectedQuantity}</strong>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-bold rounded">
                        {insp.inspectionStatus}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {/* 8. INVOICING & PAYMENTS TAB */}
        {currentTab === 'invoicing' && (
          <div className="space-y-6">
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <BadgeIndianRupee className="w-5 h-5 text-emerald-600" /> Tax Invoices & Payment Settlement
                </h3>
              </div>

              <form onSubmit={handleCreateInvoice} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-4">
                <h4 className="text-xs font-extrabold text-slate-900">Generate New Tax Invoice</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <InputField
                    label="PO Reference Code"
                    value={invoiceForm.poReferenceCode}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, poReferenceCode: e.target.value })}
                    placeholder="PO-2025-089"
                    required
                  />
                  <InputField
                    label="Line Item Description"
                    value={invoiceForm.lineItemDescription}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, lineItemDescription: e.target.value })}
                    placeholder="Ready Mix Concrete M25"
                    required
                  />
                  <InputField
                    label="Quantity"
                    type="number"
                    value={invoiceForm.quantity}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, quantity: e.target.value })}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <InputField
                    label="Unit Rate (₹)"
                    type="number"
                    value={invoiceForm.unitRate}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, unitRate: e.target.value })}
                    required
                  />
                  <InputField
                    label="GST / Tax (₹)"
                    type="number"
                    value={invoiceForm.taxAmount}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, taxAmount: e.target.value })}
                  />
                  <InputField
                    label="Payment Due Date"
                    type="date"
                    value={invoiceForm.dueDate}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })}
                    required
                  />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" variant="primary">
                    <Send className="w-3.5 h-3.5 mr-1" /> Issue Tax Invoice
                  </Button>
                </div>
              </form>

              {/* Invoices List */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-900 font-bold">
                    <tr>
                      <th className="p-3">Invoice #</th>
                      <th className="p-3">PO Reference</th>
                      <th className="p-3">Total Amount</th>
                      <th className="p-3">Balance Due</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoices.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-slate-400">
                          No invoices issued yet.
                        </td>
                      </tr>
                    ) : (
                      invoices.map((inv) => (
                        <tr key={inv.id} className="hover:bg-slate-50">
                          <td className="p-3 font-bold text-slate-900">{inv.invoiceCode}</td>
                          <td className="p-3 font-medium text-slate-700">{inv.poReferenceCode}</td>
                          <td className="p-3 font-bold text-slate-900">₹{inv.totalAmount?.toLocaleString('en-IN')}</td>
                          <td className="p-3 font-bold text-emerald-700">₹{inv.balanceDue?.toLocaleString('en-IN')}</td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-bold rounded text-[11px]">
                              {inv.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* 9. RATINGS & PERFORMANCE TAB */}
        {currentTab === 'performance' && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Star className="w-5 h-5 text-amber-500 fill-amber-400" /> Supplier Performance Metrics & Quality Ratings
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
              <div className="text-center">
                <div className="text-3xl font-black text-slate-900">4.9 / 5.0</div>
                <p className="text-xs text-slate-500 mt-1">Overall Supplier Rating</p>
              </div>
              <div className="text-center border-x border-slate-200">
                <div className="text-3xl font-black text-emerald-600">98.5%</div>
                <p className="text-xs text-slate-500 mt-1">On-Time Delivery Rate</p>
              </div>
              <div className="text-center">
                <div className="text-3xl font-black text-blue-600">99.2%</div>
                <p className="text-xs text-slate-500 mt-1">QA/QC Batch Acceptance Rate</p>
              </div>
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}

function FileCheckIcon(props) {
  return <CheckCircle2 {...props} />;
}
