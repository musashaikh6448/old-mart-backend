import mongoose from "mongoose";

const variantSchema = new mongoose.Schema(
  {
    variantId: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    attributes: { type: mongoose.Schema.Types.Mixed, default: {} },
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, min: 0 },
    stock: { type: Number, required: true, default: 0, min: 0 },
    enabled: { type: Boolean, default: true },
    sku: { type: String, trim: true },
  },
  { _id: true }
);

const productSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true, unique: true, trim: true },
    header: { type: String, required: true, trim: true },
    productCategory: { type: String, trim: true },
    otherCategory: { type: String, trim: true },
    productName: { type: String, required: true, trim: true },
    productType: { type: String, required: true, trim: true },
    productBrand: { type: String, required: true, trim: true },
    availableStockQty: { type: Number, required: true },
    mrp: { type: Number, required: true },
    offerPrice: { type: Number, required: true, trim: true },
    packetweight: { type: Number, trim: true },
    unitOfMeasure: { type: String, trim: true },
    description: { type: String, required: true, trim: true },
    createdBy: { type: String, required: true, trim: true },
    imageURL: { type: Array, required: true },
    manufactureDate: { type: String, trim: true },
    expiryDate: { type: String, trim: true },
    sellerInformation: { type: String },
    approved: { type: Boolean, required: true, default: false },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    dealOfDay: { type: Boolean, default: false },
    tekiskyPrice: { type: String },
    // New fields for clothing
    size: { type: String, trim: true },
    color: { type: String, trim: true },
    material: { type: String, trim: true },
    variants: { type: [variantSchema], default: [] },
  },
  { timestamps: true }
);

productSchema.index({ approved: 1, productCategory: 1 });
productSchema.index({ approved: 1, dealOfDay: -1 });

const ProductModel = mongoose.model("Product", productSchema);

export default ProductModel;
