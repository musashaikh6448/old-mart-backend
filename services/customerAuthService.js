import jwt from "jsonwebtoken";
import CustomerAccountModel from "../models/customerAccountModel.js";
import { generateAndSendOtpService, verifyOtpService } from "./smsService.js";

/**
 * Send OTP for customer login/signup
 */
export const sendCustomerOtpService = async (mobileNumber) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  if (cleanNumber.length !== 10) {
    throw new Error("Please enter a valid 10-digit Indian mobile number");
  }

  const result = await generateAndSendOtpService(cleanNumber);
  return {
    success: true,
    message: result.message,
    mobileNumber: cleanNumber,
  };
};

/**
 * Verify OTP and authenticate or register customer
 */
export const verifyCustomerOtpService = async (mobileNumber, otp, name = "") => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  if (cleanNumber.length !== 10) {
    throw new Error("Please enter a valid 10-digit Indian mobile number");
  }

  // Verify OTP through verified smsService logic
  await verifyOtpService(cleanNumber, otp);

  // Check if customer account already exists
  let customer = await CustomerAccountModel.findOne({ mobileNumber: cleanNumber });
  let isNewUser = false;

  if (!customer) {
    // Register new customer account
    isNewUser = true;
    customer = await CustomerAccountModel.create({
      name: name && name.trim() ? name.trim() : "Customer",
      mobileNumber: cleanNumber,
      isVerified: true,
      role: "customer",
    });
  } else {
    // If name was provided and account had default name, update it
    if (name && name.trim() && (!customer.name || customer.name === "Customer")) {
      customer.name = name.trim();
      await customer.save();
    }
  }

  // Generate Customer JWT Token
  const token = jwt.sign(
    {
      userId: cleanNumber,
      mobileNumber: cleanNumber,
      customerId: customer._id,
      role: "customer",
    },
    process.env.JWT_SECRET_KEY,
    { expiresIn: "30d" }
  );

  return {
    success: true,
    message: isNewUser
      ? "Account created successfully! Welcome to Tekisky Mart."
      : "Login successful! Welcome back.",
    token,
    customer: {
      _id: customer._id,
      name: customer.name,
      mobileNumber: customer.mobileNumber,
      email: customer.email,
      addresses: customer.addresses || [],
      role: customer.role,
    },
    isNewUser,
  };
};

/**
 * Get customer profile details
 */
export const getCustomerProfileService = async (mobileNumber) => {
  const customer = await CustomerAccountModel.findOne({ mobileNumber });
  if (!customer) {
    throw new Error("Customer account not found");
  }
  return {
    success: true,
    customer: {
      _id: customer._id,
      name: customer.name,
      mobileNumber: customer.mobileNumber,
      email: customer.email,
      addresses: customer.addresses || [],
      role: customer.role,
      createdAt: customer.createdAt,
    },
  };
};

/**
 * Update customer profile details
 */
export const updateCustomerProfileService = async (mobileNumber, updateData) => {
  const { name, email } = updateData;
  const customer = await CustomerAccountModel.findOne({ mobileNumber });
  if (!customer) {
    throw new Error("Customer account not found");
  }

  if (name !== undefined) customer.name = name.trim();
  if (email !== undefined) customer.email = email.trim();

  await customer.save();

  return {
    success: true,
    message: "Profile updated successfully",
    customer: {
      _id: customer._id,
      name: customer.name,
      mobileNumber: customer.mobileNumber,
      email: customer.email,
      addresses: customer.addresses || [],
      role: customer.role,
    },
  };
};
