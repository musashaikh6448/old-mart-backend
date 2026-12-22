import aws from "aws-sdk";
import xlsx from "xlsx";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  addProductSerivce,
  dealOfTheDayService,
  getOneProductService,
  getProductService,
  productDeleteService,
  productUpdateService,
  updateProductApprovalService,
  updateProductDealOfDayService,
  getCategoriesService,
  getApprovedProductService,
  bulkAddProductsService,
} from "../services/productServices.js";
import dotenv from "dotenv";
import UserModel from "../models/userModel.js";
import ProductModel from "../models/productModel.js";
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const localUploadsDir = path.resolve(__dirname, "../uploads/products");

//AWS Upload Code
aws.config.update({
  accessKeyId: process.env.AWSS_OPEN_KEY,
  secretAccessKey: process.env.AWSS_SEC_KEY,
  region: process.env.AWSS_REGION,
});

const s3 = new aws.S3();

const uploadFile = async (file) => {
  // console.log('File Buffer:', file.buffer); // Log the file buffer
  const params = {
    Bucket: process.env.AWSS_BUCKET_NAME,
    Key: `images/${Date.now()}_${file.originalname}`,
    Body: file.buffer,
  };
  // console.log('Upload Params:', params);
  try {
    const data = await s3.upload(params).promise();
    return data;
  } catch (error) {
    throw new Error(`Error uploading file: ${error.message}`);
  }
};

const saveImageWithFallback = async (file, req) => {
  try {
    const data = await uploadFile(file);
    if (data?.Location) {
      return data.Location;
    }
  } catch (s3Error) {
    console.warn("S3 upload unavailable, falling back to local /uploads storage:", s3Error.message);
  }

  await fs.promises.mkdir(localUploadsDir, { recursive: true });
  const safeOriginal = path.basename(file.originalname || "image.jpg").replace(/[^a-zA-Z0-9._-]/g, "_");
  const uniqueName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeOriginal}`;
  const targetPath = path.join(localUploadsDir, uniqueName);
  await fs.promises.writeFile(targetPath, file.buffer);
  return `${req.protocol}://${req.get("host")}/uploads/products/${uniqueName}`;
};

// createing prodact in DB
export const addProduct = async (req, res) => {
  try {
    if (req.files && req.files.length > 0) {
      const uploadedImagesUrl = await Promise.all(
        req.files.map((file) => saveImageWithFallback(file, req))
      );

      const status = await addProductSerivce(req.body, uploadedImagesUrl);

      if (status === "successfull") {
        res
          .status(201)
          .json({ success: true, message: "Successfully added product" });
      } else {
        throw new Error("Failed to add product");
      }
    } else {
      throw new Error("Please add an image");
    }
  } catch (error) {
    console.error("Error in controller adding product:", error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};

//get prodact services
export const getProduct = async (req, res) => {
  try {
    const products = await getProductService();
    res.status(200).json({ success: true, products: products }); // Sending status and products as an object
  } catch (error) {
    console.error("Error in getting products:", error);
    res
      .status(500)
      .json({ status: "error", message: "Error in getting products" });
  }
};

export const updateProduct = async (req, res) => {
  try {
    const id = req.params.id;
    const updatedData = req.body;

    if (req.files && req.files.length > 0) {
      const uploadedFileUrls = await Promise.all(
        req.files.map((file) => saveImageWithFallback(file, req))
      );

      updatedData.imageURL = uploadedFileUrls;
    }

    const updatedProduct = await productUpdateService(id, updatedData);
    if (!updatedProduct) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Product updated successfully",
      product: updatedProduct,
    });
  } catch (error) {
    console.error("Error in controller updating product:", error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateProductApproval = async (req, res) => {
  try {
    const { id } = req.params;
    let { approvalStatus, approved } = req.body || {};

    if (!approvalStatus && typeof approved === "boolean") {
      approvalStatus = approved ? "approved" : "rejected";
    }

    const normalized = String(approvalStatus || "").toLowerCase().trim();
    if (!["pending", "approved", "rejected"].includes(normalized)) {
      return res.status(400).json({
        success: false,
        message: "Invalid approvalStatus. Allowed values: pending, approved, rejected.",
      });
    }

    const updatedProduct = await updateProductApprovalService(id, normalized);
    if (!updatedProduct) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const label = normalized.charAt(0).toUpperCase() + normalized.slice(1);
    res.status(200).json({
      success: true,
      message: `Product status updated to ${label}`,
      product: updatedProduct,
    });
  } catch (error) {
    console.error("Error updating product approval status:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to update approval status",
    });
  }
};

export const updateProductDealOfDay = async (req, res) => {
  try {
    const { id } = req.params;
    const { dealOfDay } = req.body || {};

    if (typeof dealOfDay !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "Invalid dealOfDay value. Must be boolean true or false.",
      });
    }

    const updatedProduct = await updateProductDealOfDayService(id, dealOfDay);
    if (!updatedProduct) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.status(200).json({
      success: true,
      message: `Deal of the Day ${dealOfDay ? "enabled" : "disabled"} successfully`,
      product: updatedProduct,
    });
  } catch (error) {
    console.error("Error updating Deal of the Day:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to update Deal of the Day",
    });
  }
};

export const deleteProduct = async (req, res) => {
  try {
    const id = req.params.id;
    const updateProduct = await productDeleteService(id);
    res
      .status(200)
      .json({ success: true, message: "product deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const findProductsByMobileNumber = async (req, res) => {
  try {
    const createdBy = req.params.mobileNumber;

    // Use findOne if mobileNumber is not the document ID
    const products = await ProductModel.find({ createdBy });

    if (products) {
      // Send the found data as a JSON response
      res.status(200).json({ products, message: "Data found successfully" });
    } else {
      // Send a 404 response if no data is found
      res
        .status(404)
        .json({ message: "No data found for the provided mobile number" });
    }
  } catch (error) {
    console.error("Error:", error.message);
    // Send a 500 response for internal server error
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const getOneProduct = async (req, res) => {
  const id = req.params.id;
  try {
    const getOneProduct = await getOneProductService(id);

    res.status(200).json({ success: true, getOneProduct: getOneProduct });
  } catch (error) {
    console.log("error while getoneProduact catch block");
    res.status(400).json({ success: false, message: error.message });
  }
};

export const dealOfTheDay = async (req, res) => {
  try {
    const getDealOfTheDay = await dealOfTheDayService();
    res.status(200).json({ success: true, DealOfTheDay: getDealOfTheDay });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const getCategories = async (req, res) => {
  try {
    const categories = await getCategoriesService();
    res.status(200).json({
      success: true,
      categories: categories,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const getApprovedProduct = async (req, res) => {
  try {
    const approvedProduct = await getApprovedProductService({
      search: req.query?.search,
      view: req.query?.view,
    });

    if (!req.query?.search) {
      res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
    }

    res.status(200).json({
      success: true,
      products: approvedProduct,
    });
  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      success: false,
      message: "Error retrieving approved products",
    });
  }
};

const IMAGE_HEADER_KEYS = new Set([
  "imageurl",
  "imageurls",
  "image",
  "images",
  "productimage",
  "productimages",
  "img",
  "imgurl",
  "photo",
  "photos",
  "picture",
  "pictures",
  "imagefile",
  "imagefiles",
  "thumbnail",
]);

const extractProductsFromWorksheet = (worksheet) => {
  const rows = xlsx.utils.sheet_to_json(worksheet, { defval: "" });
  if (!worksheet["!ref"] || rows.length === 0) return rows;

  const range = xlsx.utils.decode_range(worksheet["!ref"]);
  const headerMap = {};

  for (let c = range.s.c; c <= range.e.c; c++) {
    const headerCell = worksheet[xlsx.utils.encode_cell({ r: range.s.r, c })];
    if (headerCell && headerCell.v !== undefined) {
      const headerName = String(headerCell.v).trim();
      const normalized = headerName.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (IMAGE_HEADER_KEYS.has(normalized)) {
        headerMap[c] = headerName;
      }
    }
  }

  for (let r = range.s.r + 1; r <= range.e.r; r++) {
    const rowIdx = r - (range.s.r + 1);
    if (rowIdx >= rows.length) break;

    for (const [colIdxStr, headerName] of Object.entries(headerMap)) {
      const c = Number(colIdxStr);
      const cell = worksheet[xlsx.utils.encode_cell({ r, c })];
      if (cell?.l?.Target) {
        const currentVal = String(rows[rowIdx][headerName] || "").trim();
        if (!/^https?:\/\//i.test(currentVal)) {
          rows[rowIdx][headerName] = cell.l.Target;
        }
      }
    }
  }

  return rows;
};

const buildUploadedImageLookup = async (imageFiles, req) => {
  const byExactName = new Map();
  const byBaseName = new Map();
  const byProductId = new Map();

  for (const file of imageFiles) {
    if (!file.mimetype || !file.mimetype.startsWith("image/")) {
      throw new Error(`Invalid image file type for "${file.originalname}". Only image files are allowed.`);
    }

    const uploadedUrl = await saveImageWithFallback(file, req);
    const originalLower = path.basename(file.originalname || "").toLowerCase();
    const dotIdx = originalLower.lastIndexOf(".");
    const baseName = dotIdx > 0 ? originalLower.slice(0, dotIdx) : originalLower;

    byExactName.set(originalLower, uploadedUrl);
    if (!byBaseName.has(baseName)) {
      byBaseName.set(baseName, uploadedUrl);
    }

    // Match <productId>.jpg as well as <productId>_1.jpg, <productId>-2.png, <productId> (1).jpg
    const productIdCandidate = baseName.replace(/(?:[_-]\d+|\s*\(\d+\))$/, "").trim();
    const candidates = Array.from(new Set([baseName, productIdCandidate].filter(Boolean)));
    for (const candidate of candidates) {
      const list = byProductId.get(candidate) || [];
      list.push(uploadedUrl);
      byProductId.set(candidate, list);
    }
  }

  return { byExactName, byBaseName, byProductId };
};

export const bulkImportProducts = async (req, res) => {
  try {
    let products = [];
    const mobileNumber = req.user?.userId || "0000000000";

    const excelFile = req.files?.file?.[0] || req.file || null;
    const uploadedImages = [
      ...(req.files?.images || []),
      ...(req.files?.files || []),
    ];

    if (excelFile) {
      const workbook = xlsx.read(excelFile.buffer, { type: "buffer" });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      products = extractProductsFromWorksheet(worksheet);
    } else if (Array.isArray(req.body.products)) {
      products = req.body.products;
    } else if (typeof req.body.products === "string") {
      products = JSON.parse(req.body.products);
    } else if (Array.isArray(req.body)) {
      products = req.body;
    } else {
      return res.status(400).json({
        success: false,
        message: "No file or product list received for bulk import",
      });
    }

    if (!products || products.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Uploaded file is empty or cannot be read",
      });
    }

    const uploadedImageLookup =
      uploadedImages.length > 0
        ? await buildUploadedImageLookup(uploadedImages, req)
        : null;

    const result = await bulkAddProductsService(
      products,
      mobileNumber,
      uploadedImageLookup
    );

    res.status(201).json({
      success: true,
      message: `Successfully added ${result.count} product(s)!`,
      count: result.count,
      errors: result.errors,
      warnings: result.warnings,
      products: result.products,
    });
  } catch (error) {
    console.error("Error in bulkImportProducts controller:", error);
    const isValidation = /required|invalid|missing|empty|no valid products/i.test(error.message || "");
    res.status(isValidation ? 400 : 500).json({
      success: false,
      message: error.message || "Failed to bulk import products",
    });
  }
};
