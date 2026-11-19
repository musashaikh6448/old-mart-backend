import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

import OtpModel from "../models/otpModel.js";

/**
 * Send OTP to a 10-digit mobile number using Fast2SMS DLT/OTP route
 */
export const sendOtpViaFast2SMS = async (mobileNumber, otp) => {
  const apiKey = process.env.FAST2SMS_API_KEY;
  const senderId = process.env.FAST2SMS_SENDER_ID || "TEKSKY";
  const customerTeId =
    process.env.FAST2SMS_DLT_CUSTOMER_TE_ID ||
    process.env.FAST2SMS_DLT_TE_ID ||
    "208423";

  if (!apiKey) {
    throw new Error("FAST2SMS_API_KEY is not configured in backend environment.");
  }

  // Format mobile number to 10 digits
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  if (cleanNumber.length !== 10) {
    throw new Error("Invalid 10-digit mobile number provided.");
  }

  let lastError = null;

  // Attempt 1: DLT route with sender_id and message template ID
  try {
    const dltPayload = {
      route: "dlt",
      sender_id: senderId,
      message: customerTeId,
      variables_values: String(otp),
      flash: 0,
      numbers: cleanNumber,
    };

    console.log("[Fast2SMS] Sending OTP via DLT route:", {
      ...dltPayload,
      authorization: "***",
    });

    const response = await axios.post(
      "https://www.fast2sms.com/dev/bulkV2",
      dltPayload,
      {
        headers: {
          authorization: apiKey,
          "Content-Type": "application/json",
        },
      }
    );

    console.log("[Fast2SMS] DLT route response:", response.data);
    if (response.data && (response.data.return === true || response.data.status_code === 200)) {
      return { success: true, data: response.data, method: "dlt" };
    }
    console.warn("[Fast2SMS] DLT route returned non-success, trying OTP route fallback:", response.data);
  } catch (err) {
    lastError = err;
    console.warn("[Fast2SMS] DLT route error, falling back to OTP route:", err?.response?.data || err.message);
  }

  // Attempt 2: Fast2SMS built-in OTP route
  try {
    const otpPayload = {
      route: "otp",
      variables_values: String(otp),
      numbers: cleanNumber,
    };

    console.log("[Fast2SMS] Sending OTP via OTP route:", {
      ...otpPayload,
      authorization: "***",
    });

    const response = await axios.post(
      "https://www.fast2sms.com/dev/bulkV2",
      otpPayload,
      {
        headers: {
          authorization: apiKey,
          "Content-Type": "application/json",
        },
      }
    );

    console.log("[Fast2SMS] OTP route response:", response.data);
    if (response.data && (response.data.return === true || response.data.status_code === 200)) {
      return { success: true, data: response.data, method: "otp" };
    }

    const message = Array.isArray(response.data?.message)
      ? response.data.message.join(", ")
      : response.data?.message || "Fast2SMS OTP sending failed";
    throw new Error(message);
  } catch (err) {
    console.error("[Fast2SMS] OTP route error:", err?.response?.data || err.message);
    const errMessage =
      err?.response?.data?.message?.[0] ||
      err?.response?.data?.message ||
      err.message ||
      "Failed to send OTP via SMS";
    throw new Error(errMessage);
  }
};

/**
 * Generate and dispatch OTP with resend cooldown and rate limit checks
 */
export const generateAndSendOtpService = async (mobileNumber) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  if (cleanNumber.length !== 10) {
    throw new Error("Please provide a valid 10-digit mobile number");
  }

  // Check for existing OTP record to enforce 60-second cooldown
  const existingOtp = await OtpModel.findOne({ mobileNumber: cleanNumber }).sort({ createdAt: -1 });
  if (existingOtp && existingOtp.lastSentAt) {
    const timeSinceLastSent = (Date.now() - new Date(existingOtp.lastSentAt).getTime()) / 1000;
    const cooldownSeconds = 60;
    if (timeSinceLastSent < cooldownSeconds) {
      const remainingTime = Math.ceil(cooldownSeconds - timeSinceLastSent);
      throw new Error(`Please wait ${remainingTime} seconds before requesting a new OTP.`);
    }
  }

  // Generate random 6-digit OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  // Clear previous OTPs for this number
  await OtpModel.deleteMany({ mobileNumber: cleanNumber });

  // Save new OTP with 10-minute expiry and attempt tracking
  await OtpModel.create({
    mobileNumber: cleanNumber,
    otp,
    verified: false,
    attempts: 0,
    lastSentAt: new Date(),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  // Send OTP via Fast2SMS
  await sendOtpViaFast2SMS(cleanNumber, otp);

  return {
    success: true,
    message: `OTP sent successfully to ${cleanNumber}`,
    mobileNumber: cleanNumber,
  };
};

/**
 * Verify OTP with expiration, attempt limits, and error handling
 */
export const verifyOtpService = async (mobileNumber, otp) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  const cleanOtp = String(otp || "").trim();

  if (cleanNumber.length !== 10) {
    throw new Error("Invalid 10-digit mobile number provided");
  }
  if (!cleanOtp) {
    throw new Error("OTP verification code is required");
  }

  const otpRecord = await OtpModel.findOne({ mobileNumber: cleanNumber }).sort({ createdAt: -1 });

  if (!otpRecord) {
    throw new Error("OTP expired or not found. Please request a new OTP.");
  }

  // Check expiration
  if (otpRecord.expiresAt && new Date() > new Date(otpRecord.expiresAt)) {
    await OtpModel.deleteMany({ mobileNumber: cleanNumber });
    throw new Error("OTP has expired. Please request a new one.");
  }

  // Check max attempts (rate limiting: max 5 failed attempts)
  if (otpRecord.attempts >= 5) {
    await OtpModel.deleteMany({ mobileNumber: cleanNumber });
    throw new Error("Too many failed attempts. This OTP is invalidated. Please request a new one.");
  }

  // Compare OTP
  if (otpRecord.otp !== cleanOtp) {
    otpRecord.attempts = (otpRecord.attempts || 0) + 1;
    await otpRecord.save();
    const remainingAttempts = 5 - otpRecord.attempts;
    throw new Error(`Invalid OTP. ${remainingAttempts} attempt(s) remaining.`);
  }

  // Mark as verified
  otpRecord.verified = true;
  await otpRecord.save();

  return {
    success: true,
    verified: true,
    message: "Mobile number verified successfully!",
  };
};


/**
 * Optional: Send Order Notification / Confirmation SMS
 */
export const sendOrderSmsViaFast2SMS = async (mobileNumber, orderId) => {
  const apiKey = process.env.FAST2SMS_API_KEY;
  if (!apiKey) return;

  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  if (cleanNumber.length !== 10) return;

  try {
    const payload = {
      route: "q",
      message: `Your TekiskyMart order ${orderId} has been placed successfully! View bill: https://tekiskymart.com/order-bill/`,
      language: "english",
      flash: 0,
      numbers: cleanNumber,
    };

    await axios.post("https://www.fast2sms.com/dev/bulkV2", payload, {
      headers: {
        authorization: apiKey,
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.warn("[Fast2SMS] Order SMS notification failed (non-critical):", error?.response?.data || error.message);
  }
};
