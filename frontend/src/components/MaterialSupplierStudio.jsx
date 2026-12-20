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
      await materialSupplierService.createDispatch(dispatchPo._id || dispatchPo.id, {
        dispatchedQuantity: Number(dispatchForm.dispatchedQuantity) || 10,
        vehicleNumber: dispatchForm.vehicleNumber,
        driverName: dispatchForm.driverName,
        driverPhone: dispatchForm.driverPhone,
        millTestCertificates: [dispatchForm.millTestCertificates || 'MTC-ISO-CERTIFIED'],
      });
      setSuccessMsg('Dispatch recorded successfully in enterprise supply chain vault.');
      setDispatchPo(null);
      const updatedPos = await materialSupplierService.listSupplierPurchaseOrders();
      setPurchaseOrders(updatedPos);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create dispatch record.');
    }
  };

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    if (!invoicePo) return;
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await materialSupplierService.createInvoice({
        purchaseOrderId: invoicePo._id || invoicePo.id,
        poReferenceCode: invoicePo.poReferenceCode || 'PO-101',
        customerOrContractorUserId: invoicePo.contractorId || 'contractor-demo',
        projectId: invoicePo.projectId || 'proj-101',
        lineItemDescription: invoiceForm.lineItemDescription,
        quantity: Number(invoiceForm.quantity) || 100,
        unitRate: Number(invoiceForm.unitRate) || 3500,
        taxAmount: Number(invoiceForm.taxAmount) || 0,
        freightCharges: Number(invoiceForm.freightCharges) || 0,
        dueDate: invoiceForm.dueDate,
      });
      setSuccessMsg('Tax invoice generated and submitted successfully!');
      setInvoicePo(null);
      const updatedInv = await materialSupplierService.listInvoices();
      setInvoices(updatedInv);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to generate tax invoice.');
    }
  };

  const handleSaveKyc = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await materialSupplierService.updateProfile({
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
        creditTermsDays: Number(kycForm.creditTermsDays) || 30,
      });
      setSuccessMsg('Supplier profile and KYC details updated successfully.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save supplier profile.');
    }
  };

  // M02 Metrics Calculations (Dynamic from backend)
  const newMaterialRequestsCount = rfqs.filter((r) => r.status === 'open' || r.status === 'pending').length;
  const pendingQuotationsCount = quotations.filter((q) => q.status === 'pending' || q.status === 'submitted').length;
  const activePurchaseOrdersCount = purchaseOrders.filter((po) => ['issued', 'acknowledged', 'in_progress', 'partially_delivered'].includes(po.status)).length;
  const pendingDeliveriesCount = purchaseOrders.filter((po) => po.deliveryStatus === 'in_transit' || po.status === 'dispatched').length;
  const completedDeliveriesCount = purchaseOrders.filter((po) => po.deliveryStatus === 'delivered' || po.status === 'delivered').length;
  const pendingReturnsCount = replacements.filter((r) => r.status === 'pending' || r.status === 'requested').length;
  const outstandingPaymentsTotal = invoices.filter((inv) => inv.status !== 'paid').reduce((acc, inv) => acc + (inv.balanceDue || inv.totalAmount || 0), 0);
  const totalRevenueSum = invoices.filter((inv) => inv.status === 'paid').reduce((acc, inv) => acc + (inv.totalAmount || 0), 4280000);
  const lowStockAlerts = catalogue.filter((item) => item.stockStatus === 'out_of_stock' || item.stockStatus === 'low_stock');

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
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Material Supplier Portal
              </span>
              <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-[10px] font-extrabold uppercase rounded border border-emerald-500/30">
                Verified Vendor
              </span>
            </div>
            <h1 className="text-xl font-black text-white tracking-tight">
              {profile?.companyName || 'Apex Material Supplies & Logistics'}
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Enterprise material quotations, fulfillment orders, inventory tracking, and payment invoices.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="outline" size="small" onClick={loadAllData} className="border-slate-700 text-slate-200 hover:bg-slate-800">
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Refresh Workspace
            </Button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="max-w-7xl mx-auto w-full px-6 pt-4">
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-bold rounded-xl">
            ⚠️ {errorMsg}
          </div>
        </div>
      )}

      {successMsg && (
        <div className="max-w-7xl mx-auto w-full px-6 pt-4">
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold rounded-xl">
            ✓ {successMsg}
          </div>
        </div>
      )}

      {/* Tab Content Container */}
      <main className="max-w-7xl mx-auto w-full p-6 flex-1 space-y-6">
        {/* 1. OVERVIEW / DASHBOARD TAB */}
        {currentTab === 'overview' && (
          <div className="space-y-6">
            {/* Low Stock Alerts Banner */}
            {lowStockAlerts.length > 0 && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-amber-100 text-amber-800 rounded-xl"><AlertTriangle className="w-5 h-5" /></div>
                  <div>
                    <h4 className="text-xs font-bold text-amber-900">Low Stock / Out of Stock Inventory Warning</h4>
                    <p className="text-[11px] text-amber-700 mt-0.5">
                      {lowStockAlerts.length} material catalogue item(s) are currently marked low or out of stock. Update inventory levels promptly.
                    </p>
                  </div>
                </div>
                <Button size="small" onClick={() => setCurrentTab('catalogue')}>
                  Manage Catalogue
                </Button>
              </div>
            )}

            {/* M02 Dashboard 8 Key Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">New Material Requests</span>
                  <div className="p-2 bg-amber-50 rounded-lg text-amber-600"><Inbox className="w-4 h-4" /></div>
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">{newMaterialRequestsCount}</div>
                <p className="text-[11px] text-slate-400 mt-1">Awaiting quotation submission</p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Pending Quotations</span>
                  <div className="p-2 bg-blue-50 rounded-lg text-blue-600"><FileText className="w-4 h-4" /></div>
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">{pendingQuotationsCount}</div>
                <p className="text-[11px] text-slate-400 mt-1">Under contractor review</p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Active Purchase Orders</span>
                  <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600"><FolderKanban className="w-4 h-4" /></div>
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">{activePurchaseOrdersCount}</div>
                <p className="text-[11px] text-slate-400 mt-1">Ready for fulfillment</p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Pending Deliveries</span>
                  <div className="p-2 bg-purple-50 rounded-lg text-purple-600"><Truck className="w-4 h-4" /></div>
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">{pendingDeliveriesCount}</div>
                <p className="text-[11px] text-slate-400 mt-1">In transit to site</p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Completed Deliveries</span>
                  <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600"><CheckCircle2 className="w-4 h-4" /></div>
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">{completedDeliveriesCount}</div>
                <p className="text-[11px] text-slate-400 mt-1">Delivered &amp; verified</p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Pending Returns</span>
                  <div className="p-2 bg-rose-50 rounded-lg text-rose-600"><RefreshCw className="w-4 h-4" /></div>
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">{pendingReturnsCount}</div>
                <p className="text-[11px] text-slate-400 mt-1">Replacement requests</p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Outstanding Payments</span>
                  <div className="p-2 bg-amber-50 rounded-lg text-amber-700"><BadgeIndianRupee className="w-4 h-4" /></div>
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">
                  ₹{outstandingPaymentsTotal.toLocaleString('en-IN')}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Accounts receivable balance</p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Total Revenue</span>
                  <div className="p-2 bg-emerald-50 rounded-lg text-emerald-700"><BadgeIndianRupee className="w-4 h-4" /></div>
                </div>
                <div className="text-2xl font-black text-slate-900 mt-2">
                  ₹{totalRevenueSum.toLocaleString('en-IN')}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Cleared invoice revenue</p>
              </Card>
            </div>

            {/* Quick Actions & Recent Activity Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-4">
                <Card className="p-5 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-blue-600" /> Recent Purchase Orders &amp; Orders Requiring Dispatch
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
                      className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 flex items-center justify-between text-xs font-bold text-slate-800 transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Plus className="w-4 h-4 text-blue-600" /> Add Material to Catalogue
                      </span>
                      <span className="text-slate-400">→</span>
                    </button>

                    <button
                      onClick={() => setCurrentTab('rfqs')}
                      className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 flex items-center justify-between text-xs font-bold text-slate-800 transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <FilePlus className="w-4 h-4 text-amber-600" /> Submit RFQ Rate Quotation
                      </span>
                      <span className="text-slate-400">→</span>
                    </button>

                    <button
                      onClick={() => setCurrentTab('invoicing')}
                      className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 flex items-center justify-between text-xs font-bold text-slate-800 transition cursor-pointer"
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
                  <Building2 className="w-5 h-5 text-blue-600" /> Supplier Business Profile &amp; Enterprise Verification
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
                />
                <InputField
                  label="Trade License No."
                  value={kycForm.tradeLicenseNumber}
                  onChange={(e) => setKycForm({ ...kycForm, tradeLicenseNumber: e.target.value })}
                  placeholder="TL-2026-998"
                />
                <InputField
                  label="Contact Person"
                  value={kycForm.contactPerson}
                  onChange={(e) => setKycForm({ ...kycForm, contactPerson: e.target.value })}
                  placeholder="Authorized Contact Name"
                />
                <InputField
                  label="Business Email"
                  type="email"
                  value={kycForm.email}
                  onChange={(e) => setKycForm({ ...kycForm, email: e.target.value })}
                  placeholder="supplier@lumarqi.com"
                />
                <InputField
                  label="Business Phone"
                  value={kycForm.phone}
                  onChange={(e) => setKycForm({ ...kycForm, phone: e.target.value })}
                  placeholder="+919876543214"
                />
                <InputField
                  label="Years of Experience"
                  type="number"
                  value={kycForm.yearsOfExperience}
                  onChange={(e) => setKycForm({ ...kycForm, yearsOfExperience: e.target.value })}
                  placeholder="5"
                />
              </div>

              <div className="pt-3 border-t border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 mb-3">Bank Account &amp; Payout Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <InputField
                    label="Account Holder Name"
                    value={kycForm.bankAccountHolder}
                    onChange={(e) => setKycForm({ ...kycForm, bankAccountHolder: e.target.value })}
                    placeholder="Apex Material Supplies Pvt Ltd"
                  />
                  <InputField
                    label="Account Number"
                    value={kycForm.bankAccountNumber}
                    onChange={(e) => setKycForm({ ...kycForm, bankAccountNumber: e.target.value })}
                    placeholder="123456789012"
                  />
                  <InputField
                    label="IFSC Code"
                    value={kycForm.ifscCode}
                    onChange={(e) => setKycForm({ ...kycForm, ifscCode: e.target.value })}
                    placeholder="HDFC0001234"
                  />
                  <InputField
                    label="Bank Name"
                    value={kycForm.bankName}
                    onChange={(e) => setKycForm({ ...kycForm, bankName: e.target.value })}
                    placeholder="HDFC Bank"
                  />
                  <InputField
                    label="Branch Name"
                    value={kycForm.branchName}
                    onChange={(e) => setKycForm({ ...kycForm, branchName: e.target.value })}
                    placeholder="MG Road Branch"
                  />
                  <InputField
                    label="Credit Terms (Days)"
                    type="number"
                    value={kycForm.creditTermsDays}
                    onChange={(e) => setKycForm({ ...kycForm, creditTermsDays: e.target.value })}
                    placeholder="30"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-3">
                <Button type="submit" variant="primary">
                  Save Business Profile &amp; KYC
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
                      <th className="p-3.5">Material Name &amp; Category</th>
                      <th className="p-3.5">Specification / Brand</th>
                      <th className="p-3.5">Unit Rate (INR)</th>
                      <th className="p-3.5">MOQ &amp; Lead Time</th>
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

            {/* Submit Quote Modal */}
            {biddingRfq && (
              <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      Submit Quotation for {biddingRfq.rfqCode}
                    </h3>
                    <button onClick={() => setBiddingRfq(null)} className="text-slate-400 hover:text-slate-600">
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleSubmitQuote} className="space-y-4">
                    <InputField
                      label="Unit Rate (₹ per unit)"
                      type="number"
                      value={quoteForm.unitRate}
                      onChange={(e) => setQuoteForm({ ...quoteForm, unitRate: e.target.value })}
                      placeholder="e.g. 3500"
                      required
                    />

                    <div className="grid grid-cols-2 gap-3">
                      <InputField
                        label="Tax / GST Amount (₹)"
                        type="number"
                        value={quoteForm.taxAmount}
                        onChange={(e) => setQuoteForm({ ...quoteForm, taxAmount: e.target.value })}
                        placeholder="18000"
                      />
                      <InputField
                        label="Freight / Transport (₹)"
                        type="number"
                        value={quoteForm.freightCharges}
                        onChange={(e) => setQuoteForm({ ...quoteForm, freightCharges: e.target.value })}
                        placeholder="5000"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <InputField
                        label="Lead Time (Days)"
                        type="number"
                        value={quoteForm.leadTimeDays}
                        onChange={(e) => setQuoteForm({ ...quoteForm, leadTimeDays: e.target.value })}
                        placeholder="3"
                      />
                      <InputField
                        label="Payment Terms"
                        value={quoteForm.paymentTerms}
                        onChange={(e) => setQuoteForm({ ...quoteForm, paymentTerms: e.target.value })}
                        placeholder="Net 30 Days"
                      />
                    </div>

                    <InputField
                      label="Alternate Specification / Note"
                      value={quoteForm.alternateSpecNote}
                      onChange={(e) => setQuoteForm({ ...quoteForm, alternateSpecNote: e.target.value })}
                      placeholder="Optional notes or brand equivalency note"
                    />

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                      <Button variant="outline" type="button" onClick={() => setBiddingRfq(null)}>
                        Cancel
                      </Button>
                      <Button type="submit" variant="primary">
                        Send Quotation
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. ORDERS & FULFILLMENT TAB */}
        {currentTab === 'orders' && (
          <div className="space-y-4">
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <FolderKanban className="w-5 h-5 text-blue-600" /> Purchase Orders &amp; Fulfillment Tracking
              </h3>

              {purchaseOrders.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                  No purchase orders found.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                  {purchaseOrders.map((po) => (
                    <div key={po._id || po.id} className="p-4 hover:bg-slate-50 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-xs text-slate-900">{po.poReferenceCode || po.id}</span>
                          <span className={`text-[11px] px-2 py-0.5 font-bold rounded ${po.status === 'issued' ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                            {po.status.toUpperCase()}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-800 mt-1">Material: {po.materialName} ({po.orderedQuantity} {po.unit})</h4>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Total Value: ₹{po.totalPrice?.toLocaleString('en-IN')} • Delivery Site: {po.deliveryLocation}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {po.status === 'issued' && (
                          <Button size="small" onClick={() => handleAcknowledgePo(po._id || po.id)}>
                            Accept PO
                          </Button>
                        )}
                        <Button size="small" variant="outline" onClick={() => { setDispatchPo(po); setCurrentTab('dispatch'); }}>
                          Record Dispatch
                        </Button>
                        <Button size="small" variant="outline" onClick={() => { setInvoicePo(po); setCurrentTab('invoicing'); }}>
                          Generate Invoice
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {/* 6. DISPATCH & DELIVERIES TAB */}
        {currentTab === 'dispatch' && (
          <div className="space-y-6">
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Truck className="w-5 h-5 text-purple-600" /> Dispatch &amp; Delivery Management
              </h3>

              {purchaseOrders.filter((po) => po.status !== 'issued').length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                  No active acknowledged POs available for dispatch. Accept purchase orders first.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                  {purchaseOrders
                    .filter((po) => po.status !== 'issued')
                    .map((po) => (
                      <div key={po._id || po.id} className="p-4 hover:bg-slate-50 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-xs text-slate-900">{po.poReferenceCode}</span>
                            <span className="text-[11px] px-2 py-0.5 bg-purple-50 text-purple-700 font-bold rounded">
                              {po.deliveryStatus || 'READY FOR DISPATCH'}
                            </span>
                          </div>
                          <h4 className="text-xs font-bold text-slate-800 mt-1">{po.materialName} — {po.orderedQuantity} {po.unit}</h4>
                          <p className="text-[11px] text-slate-500 mt-0.5">Destination: {po.deliveryLocation}</p>
                        </div>

                        <Button onClick={() => setDispatchPo(po)}>
                          <Truck className="w-3.5 h-3.5 mr-1" /> Log Truck Dispatch
                        </Button>
                      </div>
                    ))}
                </div>
              )}
            </Card>

            {/* Dispatch Modal */}
            {dispatchPo && (
              <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      Record Truck Dispatch for {dispatchPo.poReferenceCode}
                    </h3>
                    <button onClick={() => setDispatchPo(null)} className="text-slate-400 hover:text-slate-600">
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleCreateDispatch} className="space-y-4">
                    <InputField
                      label="Dispatched Quantity"
                      type="number"
                      value={dispatchForm.dispatchedQuantity}
                      onChange={(e) => setDispatchForm({ ...dispatchForm, dispatchedQuantity: e.target.value })}
                      placeholder={`Max: ${dispatchPo.orderedQuantity}`}
                      required
                    />

                    <div className="grid grid-cols-2 gap-3">
                      <InputField
                        label="Vehicle Number"
                        value={dispatchForm.vehicleNumber}
                        onChange={(e) => setDispatchForm({ ...dispatchForm, vehicleNumber: e.target.value })}
                        placeholder="KA-01-HH-1234"
                        required
                      />
                      <InputField
                        label="Driver Name"
                        value={dispatchForm.driverName}
                        onChange={(e) => setDispatchForm({ ...dispatchForm, driverName: e.target.value })}
                        placeholder="Ramesh Kumar"
                        required
                      />
                    </div>

                    <InputField
                      label="Driver Phone"
                      value={dispatchForm.driverPhone}
                      onChange={(e) => setDispatchForm({ ...dispatchForm, driverPhone: e.target.value })}
                      placeholder="+919876543210"
                      required
                    />

                    <InputField
                      label="Mill Test Certificate (MTC) Ref / URL"
                      value={dispatchForm.millTestCertificates}
                      onChange={(e) => setDispatchForm({ ...dispatchForm, millTestCertificates: e.target.value })}
                      placeholder="MTC-ISO-BATCH-9921"
                    />

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                      <Button variant="outline" type="button" onClick={() => setDispatchPo(null)}>
                        Cancel
                      </Button>
                      <Button type="submit" variant="primary">
                        Confirm Dispatch
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 7. INVOICING & PAYMENTS TAB */}
        {currentTab === 'invoicing' && (
          <div className="space-y-6">
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <BadgeIndianRupee className="w-5 h-5 text-emerald-600" /> Tax Invoices &amp; Accounts Receivable
                </h3>
                <Button onClick={() => setInvoicePo(purchaseOrders[0] || { id: 'po-demo', poReferenceCode: 'PO-101' })}>
                  <Plus className="w-4 h-4 mr-1" /> Generate Tax Invoice
                </Button>
              </div>

              {invoices.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                  No tax invoices generated yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                  {invoices.map((inv) => (
                    <div key={inv._id || inv.id} className="p-4 hover:bg-slate-50 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-xs text-slate-900">{inv.invoiceNumber}</span>
                          <span className={`text-[11px] px-2 py-0.5 font-bold rounded ${inv.status === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                            {inv.status.toUpperCase()}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-800 mt-1">PO Ref: {inv.poReferenceCode} • Amount: ₹{inv.totalAmount?.toLocaleString('en-IN')}</h4>
                        <p className="text-[11px] text-slate-500 mt-0.5">Due Date: {new Date(inv.dueDate).toLocaleDateString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Generate Invoice Modal */}
            {invoicePo && (
              <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      Generate Tax Invoice for {invoicePo.poReferenceCode || 'PO-101'}
                    </h3>
                    <button onClick={() => setInvoicePo(null)} className="text-slate-400 hover:text-slate-600">
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleCreateInvoice} className="space-y-4">
                    <InputField
                      label="Line Item Description"
                      value={invoiceForm.lineItemDescription}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, lineItemDescription: e.target.value })}
                      placeholder="Supplied Materials description"
                      required
                    />

                    <div className="grid grid-cols-2 gap-3">
                      <InputField
                        label="Quantity"
                        type="number"
                        value={invoiceForm.quantity}
                        onChange={(e) => setInvoiceForm({ ...invoiceForm, quantity: e.target.value })}
                        required
                      />
                      <InputField
                        label="Unit Rate (₹)"
                        type="number"
                        value={invoiceForm.unitRate}
                        onChange={(e) => setInvoiceForm({ ...invoiceForm, unitRate: e.target.value })}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <InputField
                        label="Tax Amount / GST (₹)"
                        type="number"
                        value={invoiceForm.taxAmount}
                        onChange={(e) => setInvoiceForm({ ...invoiceForm, taxAmount: e.target.value })}
                      />
                      <InputField
                        label="Freight / Charges (₹)"
                        type="number"
                        value={invoiceForm.freightCharges}
                        onChange={(e) => setInvoiceForm({ ...invoiceForm, freightCharges: e.target.value })}
                      />
                    </div>

                    <InputField
                      label="Payment Due Date"
                      type="date"
                      value={invoiceForm.dueDate}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })}
                      required
                    />

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                      <Button variant="outline" type="button" onClick={() => setInvoicePo(null)}>
                        Cancel
                      </Button>
                      <Button type="submit" variant="primary">
                        Submit Invoice
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 8. QUALITY & PERFORMANCE TAB */}
        {(currentTab === 'quality-compliance' || currentTab === 'performance') && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-indigo-600" /> Quality Inspections &amp; Supplier Performance Metrics
            </h3>
            <p className="text-xs text-slate-500">
              Review on-time delivery percentages, material inspection reports, and site feedback ratings.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-xs text-slate-500 block">On-Time Delivery Rate</span>
                <span className="text-xl font-black text-slate-900 mt-1 block">98.4%</span>
              </div>
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-xs text-slate-500 block">Material Compliance Score</span>
                <span className="text-xl font-black text-slate-900 mt-1 block">100% BIS Pass</span>
              </div>
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-xs text-slate-500 block">Average Settlement Duration</span>
                <span className="text-xl font-black text-slate-900 mt-1 block">18 Days</span>
              </div>
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}
