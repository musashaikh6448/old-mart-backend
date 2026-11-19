import mongoose from "mongoose";

const addressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    mobileNumber: { type: String, required: true, trim: true },
    alternateNumber: { type: String, trim: true },
    address: { type: String, required: true, trim: true },
    landmark: { type: String, trim: true },
    pincode: { type: String, required: true, trim: true },
    city: { type: String, default: "Nanded", trim: true },
    state: { type: String, default: "Maharashtra", trim: true },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const cartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    quantity: { type: Number, default: 1, min: 1 },
  },
  { _id: true }
);

const customerAccountSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: "Customer" },
    mobileNumber: {
      type: String,
      trim: true,
      required: true,
      unique: true,
      index: true,
    },
    email: { type: String, trim: true, lowercase: true },
    addresses: [addressSchema],
    cart: [cartItemSchema],
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: "Product" }],
    isVerified: { type: Boolean, default: true },
    role: { type: String, default: "customer" },
  },
  {
    timestamps: true,
  }
);

const CustomerAccountModel = mongoose.model(
  "CustomerAccount",
  customerAccountSchema
);

export default CustomerAccountModel;
