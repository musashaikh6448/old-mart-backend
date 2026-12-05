import {
  addProduct,
  deleteProduct,
  getProduct,
  updateProduct,
  updateProductApproval,
  updateProductDealOfDay,
  getOneProduct,
  dealOfTheDay,
  getCategories,
  findProductsByMobileNumber,
  getApprovedProduct,
  bulkImportProducts,
} from "../controllers/productController.js";
import express from "express";
import multer from "multer";
import authenticateToken, { authorizeAdmin } from "../authentication/userAuth.js";
const upload = multer({ storage: multer.memoryStorage() });

const adminRoutes = express.Router();

// Protected Routes
adminRoutes.post("/addproduct", authenticateToken, upload.array("files", 5), addProduct);
adminRoutes.post(
  "/bulk-import",
  authenticateToken,
  authorizeAdmin,
  upload.fields([
    { name: "file", maxCount: 1 },
    { name: "images", maxCount: 200 },
    { name: "files", maxCount: 200 },
  ]),
  bulkImportProducts
);
adminRoutes.get("/getproduct", authenticateToken, getProduct);
adminRoutes.put("/update/:id", upload.array("files", 5), authenticateToken, updateProduct);
adminRoutes.patch("/:id/approval", authenticateToken, authorizeAdmin, updateProductApproval);
adminRoutes.patch("/:id/deal-of-day", authenticateToken, authorizeAdmin, updateProductDealOfDay);
adminRoutes.get("/delete/:id", authenticateToken, deleteProduct);
// Public Routes
adminRoutes.get("/getoneproduct/:id", getOneProduct);
adminRoutes.get("/dealoftheday", dealOfTheDay);
adminRoutes.get("/getcategories", getCategories);
adminRoutes.get("/mobile/:mobileNumber", findProductsByMobileNumber);
adminRoutes.get("/approved", getApprovedProduct);

export default adminRoutes;