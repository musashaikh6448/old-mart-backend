import express from "express";
import {
  getCustomerOrders,
  getCustomerOrderById,
  getCustomerCart,
  addToCustomerCart,
  updateCustomerCartItem,
  deleteCustomerCartItem,
  mergeCustomerCart,
  getCustomerWishlist,
  addToCustomerWishlist,
  removeFromCustomerWishlist,
  getCustomerAddresses,
  addCustomerAddress,
  updateCustomerAddress,
  deleteCustomerAddress,
} from "../controllers/customerAccountController.js";
import {
  getCustomerMeController,
  updateCustomerProfileController,
} from "../controllers/customerAuthController.js";
import authenticateCustomerToken from "../authentication/customerAuth.js";

const router = express.Router();

// All customer account routes are protected
router.use(authenticateCustomerToken);

// Customer Profile
router.get("/profile", getCustomerMeController);
router.patch("/profile", updateCustomerProfileController);

// Customer Orders
router.get("/orders", getCustomerOrders);
router.get("/orders/:orderId", getCustomerOrderById);

// Customer Cart
router.get("/cart", getCustomerCart);
router.post("/cart", addToCustomerCart);
router.post("/cart/merge", mergeCustomerCart);
router.patch("/cart/:itemId", updateCustomerCartItem);
router.delete("/cart/:itemId", deleteCustomerCartItem);

// Customer Wishlist
router.get("/wishlist", getCustomerWishlist);
router.post("/wishlist", addToCustomerWishlist);
router.delete("/wishlist/:itemId", removeFromCustomerWishlist);

// Customer Addresses
router.get("/addresses", getCustomerAddresses);
router.post("/addresses", addCustomerAddress);
router.patch("/addresses/:addressId", updateCustomerAddress);
router.delete("/addresses/:addressId", deleteCustomerAddress);

export default router;
