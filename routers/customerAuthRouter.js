import express from "express";
import {
  sendCustomerOtpController,
  verifyCustomerOtpController,
  customerLogoutController,
  getCustomerMeController,
  updateCustomerProfileController,
} from "../controllers/customerAuthController.js";
import authenticateCustomerToken from "../authentication/customerAuth.js";

const router = express.Router();

// Public auth routes
router.post("/send-otp", sendCustomerOtpController);
router.post("/verify-otp", verifyCustomerOtpController);
router.post("/logout", customerLogoutController);

// Protected customer profile routes
router.get("/me", authenticateCustomerToken, getCustomerMeController);
router.get("/profile", authenticateCustomerToken, getCustomerMeController);
router.patch("/profile", authenticateCustomerToken, updateCustomerProfileController);

export default router;
