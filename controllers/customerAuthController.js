import {
  sendCustomerOtpService,
  verifyCustomerOtpService,
  getCustomerProfileService,
  updateCustomerProfileService,
} from "../services/customerAuthService.js";

export const sendCustomerOtpController = async (req, res) => {
  try {
    const { mobileNumber } = req.body;
    if (!mobileNumber) {
      return res.status(400).json({
        success: false,
        error: "Mobile number is required to send OTP",
      });
    }

    const result = await sendCustomerOtpService(mobileNumber);
    return res.status(200).json(result);
  } catch (error) {
    console.error("Error in sendCustomerOtpController:", error);
    return res.status(400).json({
      success: false,
      error: error.message || "Failed to send OTP",
    });
  }
};

export const verifyCustomerOtpController = async (req, res) => {
  try {
    const { mobileNumber, otp, name } = req.body;
    if (!mobileNumber || !otp) {
      return res.status(400).json({
        success: false,
        error: "Both mobile number and OTP code are required",
      });
    }

    const result = await verifyCustomerOtpService(mobileNumber, otp, name);
    return res.status(200).json(result);
  } catch (error) {
    console.error("Error in verifyCustomerOtpController:", error);
    return res.status(400).json({
      success: false,
      error: error.message || "Invalid or expired OTP",
    });
  }
};

export const customerLogoutController = async (req, res) => {
  try {
    // Stateless JWT logout (client discards token)
    return res.status(200).json({
      success: true,
      message: "Customer logged out successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message || "Internal server error",
    });
  }
};

export const getCustomerMeController = async (req, res) => {
  try {
    const mobileNumber = req.customer?.mobileNumber || req.customer?.userId;
    const result = await getCustomerProfileService(mobileNumber);
    return res.status(200).json(result);
  } catch (error) {
    console.error("Error in getCustomerMeController:", error);
    return res.status(404).json({
      success: false,
      error: error.message || "Customer account not found",
    });
  }
};

export const updateCustomerProfileController = async (req, res) => {
  try {
    const mobileNumber = req.customer?.mobileNumber || req.customer?.userId;
    const result = await updateCustomerProfileService(mobileNumber, req.body);
    return res.status(200).json(result);
  } catch (error) {
    console.error("Error in updateCustomerProfileController:", error);
    return res.status(400).json({
      success: false,
      error: error.message || "Failed to update profile",
    });
  }
};
