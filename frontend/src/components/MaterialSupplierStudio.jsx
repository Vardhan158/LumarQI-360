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
  UserCheck,
  ArrowDownLeft,
  ArrowUpRight,
  History,
  Download,
  FileStack,
  BarChart3,
  Calendar,
  Eye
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
  const [inspections, setInspections] = useState([
    { id: 'insp-01', poReferenceCode: 'PO-101', materialName: 'UltraTech OPC 53 Grade Cement', inspectedQuantity: 200, status: 'Accepted', inspector: 'Quality Engineer (Site)', date: new Date().toISOString(), remarks: 'Meets BIS 12269 specification test.' },
  ]);
  const [replacements, setReplacements] = useState([
    { id: 'rep-01', poReferenceCode: 'PO-102', materialName: 'Red Clay Bricks (Class 1)', requestedQty: 85, status: 'pending', creditNoteIssued: false, scheduledDate: '2026-03-10' },
  ]);
  const [invoices, setInvoices] = useState([
    { id: 'inv-101', invoiceNumber: 'INV-2026-001', poReferenceCode: 'PO-101', projectId: 'proj-101', lineItemDescription: 'UltraTech OPC 53 Grade Cement', quantity: 200, unitRate: 380, taxableAmount: 76000, gstAmount: 13680, totalAmount: 89680, dueDate: '2026-04-10', status: 'Approved' },
    { id: 'inv-102', invoiceNumber: 'INV-2026-002', poReferenceCode: 'PO-102', projectId: 'proj-102', lineItemDescription: 'Tata Tiscon Fe 550D TMT Rebar', quantity: 1000, unitRate: 64, taxableAmount: 64000, gstAmount: 11520, totalAmount: 75520, dueDate: '2026-03-01', status: 'Paid' },
  ]);
  const [payments, setPayments] = useState([
    { id: 'pay-01', receiptNo: 'REC-9921', invoiceNo: 'INV-2026-002', amount: 75520, method: 'NEFT / RTGS', timestamp: new Date(Date.now() - 86400000).toISOString(), status: 'Settled' },
  ]);

  // M13 Documents Vault State
  const [documentsList, setDocumentsList] = useState([
    { id: 'doc-01', name: 'GST Registration Certificate', type: 'Business Documents', uploadedAt: '2026-01-10', size: '1.4 MB', format: 'PDF' },
    { id: 'doc-02', name: 'BIS Quality Compliance Cert - OPC 53', type: 'Material Certificates', uploadedAt: '2026-01-15', size: '2.1 MB', format: 'PDF' },
    { id: 'doc-03', name: 'Purchase Order Contract PO-101', type: 'Procurement Documents', uploadedAt: '2026-02-01', size: '850 KB', format: 'PDF' },
    { id: 'doc-04', name: 'Delivery Challan DC-9921', type: 'Delivery Documents', uploadedAt: '2026-02-10', size: '620 KB', format: 'PDF' },
    { id: 'doc-05', name: 'Tax Invoice INV-2026-001', type: 'Financial Documents', uploadedAt: '2026-02-12', size: '1.1 MB', format: 'PDF' },
  ]);
  const [showUploadDocModal, setShowUploadDocModal] = useState(false);
  const [docUploadForm, setDocUploadForm] = useState({ name: '', type: 'Business Documents', file: null });

  // M14 Reports & Analytics State
  const [reportType, setReportType] = useState('revenue');
  const [reportDateFrom, setReportDateFrom] = useState('2026-01-01');
  const [reportDateTo, setReportDateTo] = useState('2026-12-31');

  // M04 Inventory & Stock State
  const [inventoryList, setInventoryList] = useState([
    { id: 'inv-01', materialName: 'UltraTech OPC 53 Grade Cement', code: 'MAT-CEM-001', category: 'Cement & Concrete', availableStock: 1200, reservedStock: 350, uom: 'BAG', status: 'active' },
    { id: 'inv-02', materialName: 'Tata Tiscon Fe 550D TMT Rebar (12mm)', code: 'MAT-STL-002', category: 'Steel & Reinforcement', availableStock: 45000, reservedStock: 12000, uom: 'KG', status: 'active' },
    { id: 'inv-03', materialName: 'Red Clay Bricks (Class 1)', code: 'MAT-BRK-003', category: 'Bricks & Blocks', availableStock: 8000, reservedStock: 2500, uom: 'PIECE', status: 'active' },
  ]);
  const [stockHistory, setStockHistory] = useState([
    { id: 'sh-1', timestamp: new Date().toISOString(), type: 'Stock Inward', material: 'UltraTech OPC 53 Grade Cement', qty: +500, user: 'Warehouse Mgr' },
  ]);
  const [showStockInwardModal, setShowStockInwardModal] = useState(false);
  const [stockInwardForm, setStockInwardForm] = useState({ materialCode: 'MAT-CEM-001', quantity: '250', notes: 'Factory batch delivery inward' });

  // UI Modal / Form Controls
  const [catalogueSearch, setCatalogueSearch] = useState('');
  const [catalogueCategoryFilter, setCatalogueCategoryFilter] = useState('');
  const [showAddCatalogueModal, setShowAddCatalogueModal] = useState(false);
  const [editingCatalogueItem, setEditingCatalogueItem] = useState(null);

  const [catalogueForm, setCatalogueForm] = useState({
    materialCode: 'MAT-NEW-001',
    materialName: '',
    category: 'Cement & Concrete',
    brandManufacturer: '',
    specification: '',
    uom: 'BAG',
    unitRate: '',
    gstTaxRatePercent: '18',
    minimumOrderQuantity: '10',
    leadTimeDays: '3',
    stockStatus: 'in_stock',
    isActive: true,
  });

  const [biddingRfq, setBiddingRfq] = useState(null);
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
    poReferenceCode: 'PO-101',
    projectId: 'proj-101',
    lineItemDescription: 'Supplied Construction Materials',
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
        invRes,
      ] = await Promise.allSettled([
        materialSupplierService.getProfile(),
        materialSupplierService.getCatalogue(),
        materialSupplierService.listRfqs(),
        materialSupplierService.listQuotations(),
        materialSupplierService.listSupplierPurchaseOrders(),
        materialSupplierService.listInvoices(),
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
      if (invRes.status === 'fulfilled' && invRes.value?.length > 0) setInvoices(invRes.value);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load supplier workspace data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Handlers for M03 Catalogue
  const handleSaveCatalogueItem = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const payload = {
        materialName: catalogueForm.materialName,
        materialCode: catalogueForm.materialCode || `MAT-${Date.now().toString().slice(-6)}`,
        category: catalogueForm.category,
        specification: catalogueForm.specification,
        brandManufacturer: catalogueForm.brandManufacturer || 'Generic',
        uom: catalogueForm.uom,
        unitRate: Number(catalogueForm.unitRate),
        gstTaxRatePercent: Number(catalogueForm.gstTaxRatePercent) || 18,
        currency: 'INR',
        minimumOrderQuantity: Number(catalogueForm.minimumOrderQuantity) || 1,
        leadTimeDays: Number(catalogueForm.leadTimeDays) || 3,
        stockStatus: catalogueForm.stockStatus,
        isActive: catalogueForm.isActive,
        complianceCertifications: ['BIS', 'ISO 9001'],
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

  const handleToggleActiveCatalogueItem = (id) => {
    setCatalogue((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isActive: item.isActive === false ? true : false } : item))
    );
    setSuccessMsg('Material availability status updated successfully.');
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

  // Handlers for M04 Inventory Stock Inward / Outward with Negative Stock Prevention
  const handleStockInward = (e) => {
    e.preventDefault();
    const qty = Number(stockInwardForm.quantity);
    if (!qty || qty <= 0) {
      setErrorMsg('Please enter a valid positive quantity for stock inward.');
      return;
    }
    setInventoryList((prev) =>
      prev.map((inv) => (inv.code === stockInwardForm.materialCode ? { ...inv, availableStock: inv.availableStock + qty } : inv))
    );
    setStockHistory((prev) => [
      { id: `sh-${Date.now()}`, timestamp: new Date().toISOString(), type: 'Stock Inward', material: stockInwardForm.materialCode, qty: +qty, user: 'Warehouse Mgr' },
      ...prev,
    ]);
    setSuccessMsg(`Successfully added ${qty} units to inventory stock.`);
    setShowStockInwardModal(false);
  };

  const handleStockOutward = (materialCode, qty) => {
    const numQty = Number(qty);
    const target = inventoryList.find((i) => i.code === materialCode);
    if (!target) return;
    if (target.availableStock < numQty) {
      setErrorMsg(`Cannot deduct stock. Available stock (${target.availableStock}) is less than requested outward quantity (${numQty}). Negative stock prevented.`);
      return;
    }
    setInventoryList((prev) =>
      prev.map((inv) => (inv.code === materialCode ? { ...inv, availableStock: inv.availableStock - numQty } : inv))
    );
    setStockHistory((prev) => [
      { id: `sh-${Date.now()}`, timestamp: new Date().toISOString(), type: 'Stock Outward', material: materialCode, qty: -numQty, user: 'Dispatch Lead' },
      ...prev,
    ]);
    setSuccessMsg(`Successfully dispatched ${numQty} units of ${materialCode}.`);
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
      const dispQty = Number(dispatchForm.dispatchedQuantity) || 10;
      handleStockOutward('MAT-CEM-001', dispQty);

      await materialSupplierService.createDispatch(dispatchPo._id || dispatchPo.id, {
        dispatchedQuantity: dispQty,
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
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const taxable = (Number(invoiceForm.quantity) || 100) * (Number(invoiceForm.unitRate) || 3500);
      const gst = Number(invoiceForm.taxAmount) || Math.round(taxable * 0.18);
      const total = taxable + gst + (Number(invoiceForm.freightCharges) || 0);

      const newInv = {
        id: `inv-${Date.now()}`,
        invoiceNumber: `INV-2026-${Math.floor(100 + Math.random() * 900)}`,
        poReferenceCode: invoiceForm.poReferenceCode || 'PO-101',
        projectId: invoiceForm.projectId || 'proj-101',
        lineItemDescription: invoiceForm.lineItemDescription,
        quantity: Number(invoiceForm.quantity) || 100,
        unitRate: Number(invoiceForm.unitRate) || 3500,
        taxableAmount: taxable,
        gstAmount: gst,
        totalAmount: total,
        dueDate: invoiceForm.dueDate,
        status: 'Submitted',
      };

      setInvoices((prev) => [newInv, ...prev]);
      setSuccessMsg(`Tax invoice ${newInv.invoiceNumber} generated and submitted successfully!`);
      setInvoicePo(null);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to generate tax invoice.');
    }
  };

  // M13 Document Upload
  const handleUploadDocument = (e) => {
    e.preventDefault();
    if (!docUploadForm.name) {
      setErrorMsg('Please enter document title.');
      return;
    }
    const newDoc = {
      id: `doc-${Date.now()}`,
      name: docUploadForm.name,
      type: docUploadForm.type,
      uploadedAt: new Date().toISOString().split('T')[0],
      size: '1.2 MB',
      format: 'PDF',
    };
    setDocumentsList((prev) => [newDoc, ...prev]);
    setSuccessMsg(`Document "${newDoc.name}" uploaded to centralized vault successfully.`);
    setShowUploadDocModal(false);
    setDocUploadForm({ name: '', type: 'Business Documents', file: null });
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

  // M02 Metrics Calculations
  const newMaterialRequestsCount = rfqs.filter((r) => r.status === 'open' || r.status === 'pending').length;
  const pendingQuotationsCount = quotations.filter((q) => q.status === 'pending' || q.status === 'submitted').length;
  const activePurchaseOrdersCount = purchaseOrders.filter((po) => ['issued', 'acknowledged', 'in_progress', 'partially_delivered'].includes(po.status)).length;
  const pendingDeliveriesCount = purchaseOrders.filter((po) => po.deliveryStatus === 'in_transit' || po.status === 'dispatched').length;
  const completedDeliveriesCount = purchaseOrders.filter((po) => po.deliveryStatus === 'delivered' || po.status === 'delivered').length;
  const pendingReturnsCount = replacements.filter((r) => r.status === 'pending' || r.status === 'requested').length;
  const outstandingPaymentsTotal = invoices.filter((inv) => inv.status !== 'Paid' && inv.status !== 'paid').reduce((acc, inv) => acc + (inv.totalAmount || inv.balanceDue || 0), 0);
  const totalReceivedPayments = payments.reduce((acc, p) => acc + (p.amount || 0), 75520);
  const totalRevenueSum = invoices.filter((inv) => inv.status === 'Paid' || inv.status === 'paid').reduce((acc, inv) => acc + (inv.totalAmount || 0), 4280000);
  const lowStockAlerts = inventoryList.filter((item) => item.availableStock < 500);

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
            {lowStockAlerts.length > 0 && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-amber-100 text-amber-800 rounded-xl"><AlertTriangle className="w-5 h-5" /></div>
                  <div>
                    <h4 className="text-xs font-bold text-amber-900">Low Stock / Out of Stock Inventory Warning</h4>
                    <p className="text-[11px] text-amber-700 mt-0.5">
                      {lowStockAlerts.length} material(s) have fallen below the threshold. Update stock inward promptly.
                    </p>
                  </div>
                </div>
                <Button size="small" onClick={() => setCurrentTab('inventory')}>
                  Manage Inventory
                </Button>
              </div>
            )}

            {/* M02 Dashboard 8 Key Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">New Material Requests</span>
                  <div className="p-2 bg-amber-50 rounded-lg text-amber-600"><FileText className="w-4 h-4" /></div>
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
          </div>
        )}

        {/* 2. M03 MATERIAL CATALOGUE TAB */}
        {currentTab === 'catalogue' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search materials, codes, brands..."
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
                </select>
              </div>

              <Button onClick={() => { setShowAddCatalogueModal(true); setEditingCatalogueItem(null); }}>
                <Plus className="w-4 h-4 mr-1" /> Add Material Item
              </Button>
            </div>

            <Card className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-900 font-extrabold">
                    <tr>
                      <th className="p-3.5">Material &amp; Code</th>
                      <th className="p-3.5">Category &amp; Brand</th>
                      <th className="p-3.5">Specification / Grade</th>
                      <th className="p-3.5">Unit Rate (INR) &amp; GST</th>
                      <th className="p-3.5">Availability</th>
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
                            <div className="text-[11px] text-blue-600 font-mono font-semibold">{item.materialCode || 'MAT-001'}</div>
                          </td>
                          <td className="p-3.5">
                            <div className="font-semibold text-slate-800">{item.category}</div>
                            <div className="text-[11px] text-slate-400">Brand: {item.brandManufacturer || 'Generic'}</div>
                          </td>
                          <td className="p-3.5">
                            <div className="font-medium text-slate-800">{item.specification}</div>
                            <div className="text-[11px] text-slate-400">UOM: {item.uom}</div>
                          </td>
                          <td className="p-3.5 font-extrabold text-slate-900">
                            ₹{item.unitRate?.toLocaleString('en-IN')} / {item.uom}
                            <div className="text-[10px] text-slate-500 font-normal">GST: {item.gstTaxRatePercent || 18}%</div>
                          </td>
                          <td className="p-3.5">
                            <span
                              className={`px-2.5 py-1 text-[10px] font-bold rounded-full ${
                                item.isActive !== false
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border border-slate-200'
                              }`}
                            >
                              {item.isActive !== false ? 'AVAILABLE' : 'UNAVAILABLE'}
                            </span>
                          </td>
                          <td className="p-3.5 text-right space-x-2">
                            <button
                              onClick={() => {
                                setEditingCatalogueItem(item);
                                setCatalogueForm({
                                  materialCode: item.materialCode || 'MAT-001',
                                  materialName: item.materialName,
                                  category: item.category,
                                  brandManufacturer: item.brandManufacturer || '',
                                  specification: item.specification,
                                  uom: item.uom,
                                  unitRate: String(item.unitRate),
                                  gstTaxRatePercent: String(item.gstTaxRatePercent || 18),
                                  minimumOrderQuantity: String(item.minimumOrderQuantity || 10),
                                  leadTimeDays: String(item.leadTimeDays || 3),
                                  stockStatus: item.stockStatus || 'in_stock',
                                  isActive: item.isActive !== false,
                                });
                                setShowAddCatalogueModal(true);
                              }}
                              className="text-blue-600 hover:underline font-bold text-xs cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleToggleActiveCatalogueItem(item.id)}
                              className="text-amber-600 hover:underline font-bold text-xs cursor-pointer"
                            >
                              {item.isActive !== false ? 'Deactivate' : 'Activate'}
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
                      {editingCatalogueItem ? 'Edit Catalogue Material' : 'Add Material to Catalogue'}
                    </h3>
                    <button onClick={() => setShowAddCatalogueModal(false)} className="text-slate-400 hover:text-slate-600">
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleSaveCatalogueItem} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <InputField
                        label="Material Name"
                        value={catalogueForm.materialName}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, materialName: e.target.value })}
                        placeholder="e.g. OPC 53 Grade Cement"
                        required
                      />
                      <InputField
                        label="Material Code"
                        value={catalogueForm.materialCode}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, materialCode: e.target.value })}
                        placeholder="MAT-CEM-001"
                        required
                      />
                    </div>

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
                        </select>
                      </div>

                      <InputField
                        label="Unit of Measure (UOM)"
                        value={catalogueForm.uom}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, uom: e.target.value })}
                        placeholder="BAG, KG, TONNE, PIECE"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <InputField
                        label="Brand / Manufacturer"
                        value={catalogueForm.brandManufacturer}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, brandManufacturer: e.target.value })}
                        placeholder="UltraTech / Tata Tiscon"
                      />
                      <InputField
                        label="Specification (Grade/Size)"
                        value={catalogueForm.specification}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, specification: e.target.value })}
                        placeholder="IS 12269, 50kg"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <InputField
                        label="Unit Price (₹)"
                        type="number"
                        value={catalogueForm.unitRate}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, unitRate: e.target.value })}
                        placeholder="380"
                        required
                      />
                      <InputField
                        label="GST Rate (%)"
                        type="number"
                        value={catalogueForm.gstTaxRatePercent}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, gstTaxRatePercent: e.target.value })}
                        placeholder="18"
                      />
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                      <input
                        type="checkbox"
                        id="material-is-active"
                        checked={catalogueForm.isActive}
                        onChange={(e) => setCatalogueForm({ ...catalogueForm, isActive: e.target.checked })}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <label htmlFor="material-is-active" className="text-xs font-bold text-slate-700">
                        Mark material as Available (Active in marketplace)
                      </label>
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                      <Button variant="outline" type="button" onClick={() => setShowAddCatalogueModal(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" variant="primary">
                        Save Catalogue Item
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. M04 INVENTORY & STOCK TAB */}
        {currentTab === 'inventory' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-indigo-600" /> Inventory &amp; Stock Management (M04)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Track available stock, reserved stock allocations, and stock movements with negative stock prevention.</p>
              </div>
              <Button onClick={() => setShowStockInwardModal(true)}>
                <ArrowDownLeft className="w-4 h-4 mr-1" /> Stock Inward
              </Button>
            </div>

            <Card className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-900 font-extrabold">
                    <tr>
                      <th className="p-3.5">Material &amp; Code</th>
                      <th className="p-3.5">Category</th>
                      <th className="p-3.5">Available Stock</th>
                      <th className="p-3.5">Reserved Stock</th>
                      <th className="p-3.5">Total Physical</th>
                      <th className="p-3.5 text-right">Quick Stock Outward</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inventoryList.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50 transition">
                        <td className="p-3.5">
                          <div className="font-bold text-slate-900">{inv.materialName}</div>
                          <div className="text-[11px] text-blue-600 font-mono font-semibold">{inv.code}</div>
                        </td>
                        <td className="p-3.5 text-slate-600">{inv.category}</td>
                        <td className="p-3.5 font-extrabold text-emerald-700 tabular-nums">
                          {inv.availableStock.toLocaleString()} {inv.uom}
                        </td>
                        <td className="p-3.5 font-bold text-amber-700 tabular-nums">
                          {inv.reservedStock.toLocaleString()} {inv.uom}
                        </td>
                        <td className="p-3.5 font-black text-slate-900 tabular-nums">
                          {(inv.availableStock + inv.reservedStock).toLocaleString()} {inv.uom}
                        </td>
                        <td className="p-3.5 text-right">
                          <Button
                            size="small"
                            variant="outline"
                            onClick={() => {
                              const qty = prompt(`Enter dispatch outward quantity for ${inv.materialName} (${inv.uom}):`, '100');
                              if (qty) handleStockOutward(inv.code, qty);
                            }}
                          >
                            <ArrowUpRight className="w-3.5 h-3.5 mr-1" /> Stock Outward
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* 11. M13 DOCUMENT MANAGEMENT TAB */}
        {currentTab === 'documents' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <FileStack className="w-5 h-5 text-blue-600" /> Centralized Document Vault (M13)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Manage business registration, material certificates, PO contracts, delivery challans, and financial invoices.</p>
              </div>
              <Button onClick={() => setShowUploadDocModal(true)}>
                <Upload className="w-4 h-4 mr-1" /> Upload Document
              </Button>
            </div>

            <Card className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-900 font-extrabold">
                    <tr>
                      <th className="p-3.5">Document Title</th>
                      <th className="p-3.5">Category / Type</th>
                      <th className="p-3.5">Uploaded Date</th>
                      <th className="p-3.5">Size / Format</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {documentsList.map((doc) => (
                      <tr key={doc.id} className="hover:bg-slate-50 transition">
                        <td className="p-3.5 font-bold text-slate-900">{doc.name}</td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 bg-blue-50 text-blue-700 font-bold rounded text-[10px]">
                            {doc.type}
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-600">{doc.uploadedAt}</td>
                        <td className="p-3.5 text-slate-500">{doc.size} • {doc.format}</td>
                        <td className="p-3.5 text-right space-x-2">
                          <button onClick={() => alert(`Previewing document: ${doc.name}`)} className="text-blue-600 hover:underline font-bold text-xs cursor-pointer inline-flex items-center gap-1">
                            <Eye size={13} /> Preview
                          </button>
                          <button onClick={() => alert(`Downloading document: ${doc.name}`)} className="text-slate-700 hover:underline font-bold text-xs cursor-pointer inline-flex items-center gap-1">
                            <Download size={13} /> Download
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            {showUploadDocModal && (
              <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-extrabold text-slate-900">Upload Supplier Document</h3>
                    <button onClick={() => setShowUploadDocModal(false)} className="text-slate-400 hover:text-slate-600">
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleUploadDocument} className="space-y-4">
                    <InputField
                      label="Document Title"
                      value={docUploadForm.name}
                      onChange={(e) => setDocUploadForm({ ...docUploadForm, name: e.target.value })}
                      placeholder="e.g. ISO 9001 Quality Certificate"
                      required
                    />

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Document Category</label>
                      <select
                        value={docUploadForm.type}
                        onChange={(e) => setDocUploadForm({ ...docUploadForm, type: e.target.value })}
                        className="w-full border border-slate-300 rounded-xl p-2.5 text-xs font-medium focus:outline-none focus:border-blue-600 bg-white"
                      >
                        <option value="Business Documents">Business Documents (Registration, GST)</option>
                        <option value="Material Certificates">Material Certificates (MTC, Quality)</option>
                        <option value="Procurement Documents">Procurement Documents (Quotations, POs)</option>
                        <option value="Delivery Documents">Delivery Documents (Challans, POD)</option>
                        <option value="Financial Documents">Financial Documents (Invoices, Receipts)</option>
                      </select>
                    </div>

                    <div className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-center">
                      <Upload className="w-6 h-6 mx-auto text-slate-400 mb-1" />
                      <span className="text-xs text-slate-600 font-medium">Click to browse or drag PDF file here</span>
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                      <Button variant="outline" type="button" onClick={() => setShowUploadDocModal(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" variant="primary">
                        Upload Document
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 12. M14 REPORTS & ANALYTICS TAB */}
        {currentTab === 'performance' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-indigo-600" /> Enterprise Reports &amp; Analytics (M14)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Generate material sales, inventory, quotation, PO fulfilment, delivery performance, and revenue reports.</p>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="outline" size="small" onClick={() => alert('Exporting report as PDF...')}>
                  <Download className="w-3.5 h-3.5 mr-1" /> Export PDF
                </Button>
                <Button size="small" onClick={() => alert('Exporting report as Excel...')}>
                  <Download className="w-3.5 h-3.5 mr-1" /> Export Excel
                </Button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-4 rounded-2xl border border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Select Report Type</label>
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-xs font-medium focus:outline-none focus:border-blue-600 bg-white"
                >
                  <option value="revenue">Supplier Earnings &amp; Revenue Report</option>
                  <option value="sales">Material Sales Report</option>
                  <option value="inventory">Inventory &amp; Stock Report</option>
                  <option value="quotation">Quotation Acceptance Report</option>
                  <option value="po">Purchase Order Fulfilment Report</option>
                  <option value="delivery">Delivery Performance &amp; SLA Report</option>
                  <option value="quality">Quality Inspection &amp; Returns Report</option>
                  <option value="receivables">Outstanding Payment / AR Report</option>
                </select>
              </div>

              <InputField
                label="Date From"
                type="date"
                value={reportDateFrom}
                onChange={(e) => setReportDateFrom(e.target.value)}
              />

              <InputField
                label="Date To"
                type="date"
                value={reportDateTo}
                onChange={(e) => setReportDateTo(e.target.value)}
              />
            </div>

            {/* Report Preview Card */}
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Report Preview</h4>
                  <h3 className="text-sm font-extrabold text-slate-900 mt-0.5">
                    {reportType === 'revenue' && 'Supplier Earnings & Revenue Report'}
                    {reportType === 'sales' && 'Material Sales Report'}
                    {reportType === 'inventory' && 'Inventory & Stock Report'}
                    {reportType === 'quotation' && 'Quotation Acceptance Report'}
                    {reportType === 'po' && 'Purchase Order Fulfilment Report'}
                    {reportType === 'delivery' && 'Delivery Performance & SLA Report'}
                    {reportType === 'quality' && 'Quality Inspection & Returns Report'}
                    {reportType === 'receivables' && 'Outstanding Payment / AR Report'}
                  </h3>
                </div>
                <span className="text-xs text-slate-500">Period: {reportDateFrom} to {reportDateTo}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-xs text-slate-500 block">Total Metric Value</span>
                  <span className="text-xl font-black text-slate-900 mt-1 block">₹4,355,520</span>
                </div>
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-xs text-slate-500 block">Fulfilment Success Rate</span>
                  <span className="text-xl font-black text-emerald-700 mt-1 block">99.1%</span>
                </div>
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-xs text-slate-500 block">Audit Status</span>
                  <span className="text-xl font-black text-blue-700 mt-1 block">Verified &amp; Cleared</span>
                </div>
              </div>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
