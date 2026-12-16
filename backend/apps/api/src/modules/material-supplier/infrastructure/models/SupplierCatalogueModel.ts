import mongoose, { Schema, Document } from 'mongoose';
import { CatalogueStockStatus } from '../../domain/types.js';

export interface ISupplierCatalogueDocument extends Document {
  supplierUserId: string;
  supplierMaterialCode: string;
  materialMasterId?: string;
  materialName: string;
  category: string;
  subcategory?: string;
  specification: string;
  manufacturerName?: string;
  brandName?: string;
  productGradeModel?: string;
  description?: string;
  dimensions?: string;
  uom: string;
  packagingDetails?: string;
  unitRate: number;
  currency: string;
  hsnCode?: string;
  gstTaxRatePercent?: number;
  isTaxInclusive?: boolean;
  tierPricing?: Array<{ minQty: number; maxQty: number; unitRate: number }>;
  bulkDiscountPercent?: number;
  freightChargePerUom?: number;
  loadingCharges?: number;
  packagingCharges?: number;
  minimumOrderQuantity: number;
  minimumOrderValue?: number;
  maximumSupplyCapacity?: number;
  leadTimeDays: number;
  validityDays?: number;
  priceEffectiveDate?: Date;
  priceExpiryDate?: Date;
  creditPeriodDays?: number;
  stockStatus: CatalogueStockStatus;
  productImages?: string[];
  technicalDatasheetUrl?: string;
  applicableStandards?: string[];
  certificationDocuments?: Array<{ docName: string; docUrl: string }>;
  warrantyInfo?: string;
  storageRequirements?: string;
  shelfLifeInfo?: string;
  versionNumber: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const supplierCatalogueSchema = new Schema<ISupplierCatalogueDocument>(
  {
    supplierUserId: { type: String, required: true, index: true },
    supplierMaterialCode: { type: String, required: true, index: true },
    materialMasterId: { type: String, default: '' },
    materialName: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, index: true },
    subcategory: { type: String, default: '', trim: true },
    specification: { type: String, required: true, trim: true },
    manufacturerName: { type: String, default: 'Generic', trim: true },
    brandName: { type: String, default: 'Generic', trim: true },
    productGradeModel: { type: String, default: '', trim: true },
    description: { type: String, default: '' },
    dimensions: { type: String, default: '' },
    uom: { type: String, required: true, trim: true },
    packagingDetails: { type: String, default: '' },
    unitRate: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    hsnCode: { type: String, default: '2523' },
    gstTaxRatePercent: { type: Number, default: 18 },
    isTaxInclusive: { type: Boolean, default: false },
    tierPricing: [
      {
        minQty: { type: Number, required: true },
        maxQty: { type: Number, required: true },
        unitRate: { type: Number, required: true },
      },
    ],
    bulkDiscountPercent: { type: Number, default: 0 },
    freightChargePerUom: { type: Number, default: 0 },
    loadingCharges: { type: Number, default: 0 },
    packagingCharges: { type: Number, default: 0 },
    minimumOrderQuantity: { type: Number, default: 1, min: 1 },
    minimumOrderValue: { type: Number, default: 0 },
    maximumSupplyCapacity: { type: Number, default: 10000 },
    leadTimeDays: { type: Number, default: 3, min: 0 },
    validityDays: { type: Number, default: 30 },
    priceEffectiveDate: { type: Date, default: Date.now },
    priceExpiryDate: { type: Date },
    creditPeriodDays: { type: Number, default: 30 },
    stockStatus: {
      type: String,
      enum: ['in_stock', 'out_of_stock', 'made_to_order'],
      default: 'in_stock',
    },
    productImages: [{ type: String }],
    technicalDatasheetUrl: { type: String, default: '' },
    applicableStandards: [{ type: String }],
    certificationDocuments: [
      {
        docName: { type: String },
        docUrl: { type: String },
      },
    ],
    warrantyInfo: { type: String, default: '12 Months Manufacturer Warranty' },
    storageRequirements: { type: String, default: 'Store in dry indoor conditions' },
    shelfLifeInfo: { type: String, default: '120 Days from manufacture' },
    versionNumber: { type: Number, default: 1 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const SupplierCatalogueModel =
  (mongoose.models.SupplierCatalogue as mongoose.Model<ISupplierCatalogueDocument> | undefined) ||
  mongoose.model<ISupplierCatalogueDocument>('SupplierCatalogue', supplierCatalogueSchema);
