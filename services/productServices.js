
import ProductModel from "../models/productModel.js";
import {
    parsePerfumeVariantsFromDescription,
    parseVariantsInput,
} from "../utils/variantHelpers.js";


const generateProductId = () => {
    try {
        const now = new Date();
        const year = String(now.getFullYear()).slice(-2);
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const hour = String(now.getHours()).padStart(2, '0');
        const second = String(now.getSeconds()).padStart(2, '0')

        const tekiskyMart = 'TekiskyMart:';
        const orderId = `${tekiskyMart}${year}${hour}${second}`;

        return orderId;
    } catch (error) {
        throw new Error("Failed to generate order ID: " + error.message);
    }
};



const APPROVED_CACHE_TTL_MS = 30 * 1000;
const approvedCacheByView = new Map();

export const invalidateApprovedProductsCache = () => {
    approvedCacheByView.clear();
};

export const addProductSerivce = async (data, imageUrl) => {
    const productId = await generateProductId();
    try {
        const isApproved = data.approved === true || String(data.approved).toLowerCase() === "true";
        const approvalStatus = data.approvalStatus || (isApproved ? "approved" : "pending");

        let parsedVariants = parseVariantsInput(data.variants, data);
        if (
            parsedVariants.length === 0 &&
            String(data.productCategory || "").trim().toUpperCase() === "PERFUMES"
        ) {
            parsedVariants = parsePerfumeVariantsFromDescription(data);
        }

        const totalVariantStock =
            parsedVariants.length > 0
                ? parsedVariants
                      .filter((v) => v.enabled !== false)
                      .reduce((sum, v) => sum + Number(v.stock || 0), 0)
                : null;

        const payload = {
            ...data,
            approved: approvalStatus === "approved",
            approvalStatus,
            imageURL: imageUrl,
            productId: productId,
            variants: parsedVariants,
        };

        if (totalVariantStock !== null) {
            payload.availableStockQty = totalVariantStock;
        }

        const newProduct = new ProductModel(payload);

        const savedProduct = await newProduct.save();
        invalidateApprovedProductsCache();
        console.log(savedProduct)
        return 'successfull';
    } catch (error) {
        if (error.name === 'ValidationError') {
            console.error("Validation error:", error.message);
            throw new Error("Validation error");
        } else {
            console.error("Error adding product:", error);
            throw new Error("Failed to add product");
        }
    }
};



// Assuming this file is productServices.js


export const getProductService = async () => {
    try {
        // Fetch all products from the database using Mongoose
        const products = await ProductModel.find();
        // const {availableStockQty} = products
        //console.log(availableStockQt)


        return products; // Return the fetched products
    } catch (error) {
        // Handle any errors that occur during the retrieval
        console.error('Error in fetching products:', error);
        throw new Error('Error in fetching products');
    }
};

export const productUpdateService = async (id, updatedData) => {
    try {
        const dataToUpdate = { ...updatedData };

        if (dataToUpdate.approvalStatus) {
            const normalizedStatus = String(dataToUpdate.approvalStatus).toLowerCase().trim();
            if (["pending", "approved", "rejected"].includes(normalizedStatus)) {
                dataToUpdate.approvalStatus = normalizedStatus;
                dataToUpdate.approved = normalizedStatus === "approved";
            }
        } else if (typeof dataToUpdate.approved === "boolean") {
            dataToUpdate.approvalStatus = dataToUpdate.approved ? "approved" : "pending";
        } else if (typeof dataToUpdate.approved === "string") {
            const isApprovedBool = dataToUpdate.approved.toLowerCase() === "true";
            dataToUpdate.approved = isApprovedBool;
            dataToUpdate.approvalStatus = isApprovedBool ? "approved" : "pending";
        }

        if (Array.isArray(dataToUpdate.imageURL)) {
            dataToUpdate.imageURL = dataToUpdate.imageURL.filter(
                (url) => typeof url === "string" && url.trim() && !url.startsWith("blob:")
            );
        }

        if (dataToUpdate.variants !== undefined) {
            const parsedVariants = parseVariantsInput(dataToUpdate.variants, dataToUpdate);
            dataToUpdate.variants = parsedVariants;
            if (parsedVariants.length > 0) {
                dataToUpdate.availableStockQty = parsedVariants
                    .filter((v) => v.enabled !== false)
                    .reduce((sum, v) => sum + Number(v.stock || 0), 0);
            }
        }

        const updatedProduct = await ProductModel.findByIdAndUpdate(
            id,
            dataToUpdate,
            { new: true, runValidators: true }
        );
        invalidateApprovedProductsCache();
        return updatedProduct;
    } catch (error) {
        console.error('Error in updating the product:', error);
        throw new Error('Error in updating the product');
    }
};

export const updateProductApprovalService = async (id, approvalStatus) => {
    const normalizedStatus = String(approvalStatus || "").toLowerCase().trim();
    if (!["pending", "approved", "rejected"].includes(normalizedStatus)) {
        throw new Error("Invalid approval status. Must be pending, approved, or rejected.");
    }

    const updatedProduct = await ProductModel.findByIdAndUpdate(
        id,
        {
            $set: {
                approvalStatus: normalizedStatus,
                approved: normalizedStatus === "approved",
            },
        },
        { new: true, runValidators: true }
    );

    invalidateApprovedProductsCache();
    return updatedProduct;
};

export const updateProductDealOfDayService = async (id, dealOfDay) => {
    if (typeof dealOfDay !== "boolean") {
        throw new Error("Invalid dealOfDay value. Must be a boolean.");
    }

    const updatedProduct = await ProductModel.findByIdAndUpdate(
        id,
        { $set: { dealOfDay } },
        { new: true, runValidators: true }
    );

    invalidateApprovedProductsCache();
    return updatedProduct;
};


export const productDeleteService = async (id) => {
    try {
        // Fetch all products from the database using Mongoose
        const products = await ProductModel.findByIdAndDelete({ _id: id });
        invalidateApprovedProductsCache();
        return products; // Return the fetched products
    } catch (error) {
        // Handle any errors that occur during the retrieval
        console.error('Error in deleting the  products:', error);
        throw new Error('Error in deleting products');
    }
};




export const getOneProductService = async (productId) => {
    try {
        const product = await ProductModel.findOne({ _id: productId }).exec();

        if (!product) {
            console.error(`Product not found for the given ID: ${productId}`);
            return null; // Return null or an empty object
        }

        return product;
    } catch (error) {
        console.error('Error while getting product:', error);
        throw error; // Re-throw the error to propagate it
    }
};


export const dealOfTheDayService = async () => {
    try {
        const dealProduct = await ProductModel.findOne({ dealOfDay: true })
        return dealProduct
    } catch (error) {
        console.error('Error while getting dealProduct:', error);
        throw error; // Re-throw the error to propagate it
    }



}

export const getCategoriesService = async () => {
    try {
        const categories = await ProductModel.aggregate([
            { $group: { _id: "$productCategory" } },
            { $project: { _id: 0, category: "$_id" } }
        ]);

        return categories.map(category => category.category);
    } catch (error) {
        console.error("Error fetching categories:", error);
        throw error; // Rethrow the error for handling in the calling code
    }
};


export const getApprovedProductService = async (options = {}) => {
    try {
        const searchTerm = String(options.search || "").trim();
        const isCatalogView = String(options.view || "").trim().toLowerCase() === "catalog";
        const projection = isCatalogView
            ? "-description -sellerInformation -createdAt -updatedAt -__v"
            : "-__v";

        if (searchTerm) {
            const escaped = searchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regex = new RegExp(escaped, "i");
            let searchResults = await ProductModel.find({
                approved: true,
                $or: [
                    { productName: regex },
                    { productCategory: regex },
                    { productBrand: regex },
                    { productType: regex },
                ],
            })
                .select(projection)
                .limit(25)
                .lean();

            if (!searchResults || searchResults.length === 0) {
                searchResults = await ProductModel.find({
                    $or: [
                        { productName: regex },
                        { productCategory: regex },
                        { productBrand: regex },
                        { productType: regex },
                    ],
                })
                    .select(projection)
                    .limit(25)
                    .lean();
            }
            return searchResults;
        }

        const cacheKey = isCatalogView ? "catalog" : "full";
        const cached = approvedCacheByView.get(cacheKey);
        if (cached && Date.now() - cached.ts < APPROVED_CACHE_TTL_MS) {
            return cached.data;
        }

        let approvedProducts = await ProductModel.find({ approved: true })
            .select(projection)
            .lean();
        if (!approvedProducts || approvedProducts.length === 0) {
            approvedProducts = await ProductModel.find()
                .select(projection)
                .lean();
        }

        approvedCacheByView.set(cacheKey, {
            ts: Date.now(),
            data: approvedProducts,
        });
        return approvedProducts;
    } catch (error) {
        console.error(error.message);
        throw error;
    }
};

const normalizeHeaderKey = (key) =>
    String(key || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");

const buildNormalizedRow = (row) => {
    const map = {};
    if (!row || typeof row !== "object") return map;
    for (const [k, v] of Object.entries(row)) {
        const nk = normalizeHeaderKey(k);
        if (nk && !(nk in map)) {
            map[nk] = v;
        }
    }
    return map;
};

const getRowValue = (normRow, aliases) => {
    for (const alias of aliases) {
        const val = normRow[normalizeHeaderKey(alias)];
        if (val !== undefined && val !== null && String(val).trim() !== "") {
            return val;
        }
    }
    return undefined;
};

const splitImageReferences = (raw) => {
    if (Array.isArray(raw)) {
        return raw.map((item) => String(item || "").trim()).filter(Boolean);
    }
    if (typeof raw !== "string") {
        return [];
    }
    const trimmed = raw.trim();
    if (!trimmed) return [];

    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
        try {
            const parsed = JSON.parse(trimmed);
            if (Array.isArray(parsed)) {
                return parsed.map((item) => String(item || "").trim()).filter(Boolean);
            }
        } catch {
            // Fall through to delimiter splitting
        }
    }

    return trimmed
        .split(/(?:\r?\n|[;|]|,\s*(?=https?:\/\/|\/uploads\/|[^,\s/]+\.[a-z0-9]{2,5}(?:$|[,\s;|])))/i)
        .map((item) => item.trim())
        .filter(Boolean);
};

export const isValidImageUrl = (value) => {
    if (typeof value !== "string") return false;
    const trimmed = value.trim();
    if (!trimmed) return false;
    if (trimmed.startsWith("/uploads/") && !trimmed.includes("..")) {
        return true;
    }
    try {
        const parsed = new URL(trimmed);
        return (
            (parsed.protocol === "http:" || parsed.protocol === "https:") &&
            Boolean(parsed.hostname) &&
            (parsed.hostname.includes(".") || parsed.hostname === "localhost")
        );
    } catch {
        return false;
    }
};

const resolveUploadedReference = (ref, uploadedImageLookup) => {
    if (!uploadedImageLookup) return null;
    const cleanRef = String(ref || "").trim().replace(/\\/g, "/");
    const fileName = cleanRef.split("/").pop()?.toLowerCase();
    if (!fileName) return null;

    if (uploadedImageLookup.byExactName?.has(fileName)) {
        return uploadedImageLookup.byExactName.get(fileName);
    }

    const dotIdx = fileName.lastIndexOf(".");
    const baseName = dotIdx > 0 ? fileName.slice(0, dotIdx) : fileName;
    if (uploadedImageLookup.byBaseName?.has(baseName)) {
        return uploadedImageLookup.byBaseName.get(baseName);
    }

    return null;
};

const resolveRowImages = ({ rawImage, productId, uploadedImageLookup }) => {
    const refs = splitImageReferences(rawImage);
    const resolvedUrls = [];
    const invalidRefs = [];

    if (refs.length > 0) {
        for (const ref of refs) {
            if (isValidImageUrl(ref)) {
                resolvedUrls.push(ref);
            } else {
                const uploadedUrl = resolveUploadedReference(ref, uploadedImageLookup);
                if (uploadedUrl) {
                    resolvedUrls.push(uploadedUrl);
                } else {
                    invalidRefs.push(ref);
                }
            }
        }

        if (invalidRefs.length > 0) {
            return { imageURL: [], invalidRefs, missingImage: false };
        }

        return {
            imageURL: Array.from(new Set(resolvedUrls)),
            invalidRefs: [],
            missingImage: resolvedUrls.length === 0,
        };
    }

    // No explicit image text in Excel: check if separate image files were uploaded matching this productId
    if (productId && uploadedImageLookup?.byProductId) {
        const pidKey = String(productId).trim().toLowerCase();
        const matchedByProductId = uploadedImageLookup.byProductId.get(pidKey);
        if (Array.isArray(matchedByProductId) && matchedByProductId.length > 0) {
            return {
                imageURL: Array.from(new Set(matchedByProductId)),
                invalidRefs: [],
                missingImage: false,
            };
        }
    }

    // Missing image: return empty array rather than silently reusing an old/unrelated image
    return { imageURL: [], invalidRefs: [], missingImage: true };
};

export const bulkAddProductsService = async (
    productsData,
    createdByMobile = "0000000000",
    uploadedImageLookup = null
) => {
    try {
        if (!Array.isArray(productsData) || productsData.length === 0) {
            throw new Error("No products provided for import");
        }

        const preparedProducts = [];
        const errors = [];
        const warnings = [];
        const importTimestamp = Date.now();

        const parseBoolean = (val, defaultVal = false) => {
            if (typeof val === "boolean") return val;
            if (typeof val === "string") {
                const lower = val.toLowerCase().trim();
                if (["true", "yes", "1", "approved", "active", "on"].includes(lower)) return true;
                if (["false", "no", "0", "rejected", "pending", "inactive", "off"].includes(lower)) return false;
            }
            if (typeof val === "number") return val === 1;
            return defaultVal;
        };

        for (let i = 0; i < productsData.length; i++) {
            const rawRow = productsData[i];
            const row = buildNormalizedRow(rawRow);
            const rowNum = i + 1;

            const productName = String(
                getRowValue(row, ["productName", "name", "title"]) || ""
            ).trim();
            if (!productName) {
                errors.push(`Row ${rowNum}: Product Name is required`);
                continue;
            }

            const category = String(
                getRowValue(row, ["productCategory", "category"]) || "OTHERS"
            ).trim();
            const catCode = category.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) || "PROD";
            const generatedId = `TM_${catCode}_${importTimestamp}_${i + 1}`;
            const productId = String(
                getRowValue(row, ["productId", "sku", "id"]) || generatedId
            ).trim();

            const rawImage = getRowValue(row, [
                "imageURL",
                "imageURLs",
                "image",
                "images",
                "productImage",
                "productImages",
                "img",
                "imgUrl",
                "photo",
                "photos",
                "picture",
                "pictures",
                "imageFile",
                "imageFiles",
                "thumbnail",
            ]);

            const { imageURL, invalidRefs, missingImage } = resolveRowImages({
                rawImage,
                productId,
                uploadedImageLookup,
            });

            if (invalidRefs.length > 0) {
                errors.push(
                    `Row ${rowNum} (${productName}): Invalid image URL or missing image file (${invalidRefs.join(", ")})`
                );
                continue;
            }

            if (missingImage) {
                warnings.push(
                    `Row ${rowNum} (${productName}): No image URL or matching file provided; saved without image`
                );
            }

            const offerPrice = Number(getRowValue(row, ["offerPrice", "sellingPrice", "price"])) || 0;
            const mrp = Number(getRowValue(row, ["mrp", "retailPrice"])) || offerPrice;
            const stock = Number(getRowValue(row, ["availableStockQty", "stock", "quantity", "qty"])) || 0;
            const weight = Number(getRowValue(row, ["packetweight", "packetWeight", "weight"])) || 0;

            const rawApprovalStatus = getRowValue(row, ["approvalStatus", "status"]);
            const rawApproved = getRowValue(row, ["approved", "isApproved"]);
            let approvalStatus = "pending";
            let approved = false;

            if (rawApprovalStatus !== undefined) {
                const statusLower = String(rawApprovalStatus).toLowerCase().trim();
                if (["approved", "rejected", "pending"].includes(statusLower)) {
                    approvalStatus = statusLower;
                    approved = statusLower === "approved";
                }
            } else if (rawApproved !== undefined) {
                approved = parseBoolean(rawApproved, false);
                approvalStatus = approved ? "approved" : "pending";
            }

            const dealOfDay = parseBoolean(
                getRowValue(row, ["dealOfDay", "isDealOfTheDay", "dealOfTheDay"]),
                false
            );

            const rawVariants = getRowValue(row, ["variants", "variantOptions"]);
            let variants = parseVariantsInput(rawVariants, { mrp, offerPrice });
            const descriptionText = String(getRowValue(row, ["description", "desc"]) || productName).trim();
            if (variants.length === 0 && category.toUpperCase() === "PERFUMES") {
                variants = parsePerfumeVariantsFromDescription({
                    description: descriptionText,
                    availableStockQty: stock,
                    mrp,
                    offerPrice,
                });
            }

            const productDoc = {
                productId,
                header: String(getRowValue(row, ["header"]) || category || productName).trim(),
                productCategory: category,
                otherCategory: String(getRowValue(row, ["otherCategory", "subCategory"]) || "").trim(),
                productName,
                productType: String(getRowValue(row, ["productType", "type"]) || category).trim(),
                productBrand: String(getRowValue(row, ["productBrand", "brand"]) || "Tekisky").trim(),
                availableStockQty: stock,
                mrp,
                offerPrice,
                tekiskyPrice: String(getRowValue(row, ["tekiskyPrice"]) ?? offerPrice),
                packetweight: weight,
                unitOfMeasure: String(getRowValue(row, ["unitOfMeasure", "unit"]) || "Piece").trim(),
                description: descriptionText,
                createdBy: String(getRowValue(row, ["createdBy"]) || createdByMobile || "0000000000").trim(),
                imageURL,
                manufactureDate: String(getRowValue(row, ["manufactureDate", "mfgDate"]) || "").trim(),
                expiryDate: String(getRowValue(row, ["expiryDate", "expDate"]) || "").trim(),
                sellerInformation: String(getRowValue(row, ["sellerInformation", "seller"]) || "Tekisky Mart").trim(),
                approved,
                approvalStatus,
                dealOfDay,
                size: String(getRowValue(row, ["size"]) || "").trim(),
                color: String(getRowValue(row, ["color"]) || "").trim(),
                material: String(getRowValue(row, ["material"]) || "").trim(),
                ...(variants.length > 0 ? { variants } : {}),
            };

            preparedProducts.push(productDoc);
        }

        if (preparedProducts.length === 0) {
            const detail = errors.length > 0 ? errors.slice(0, 5).join("; ") : "No valid products found in file.";
            throw new Error(detail);
        }

        const inserted = [];
        for (const prod of preparedProducts) {
            const saved = await ProductModel.findOneAndUpdate(
                { productId: prod.productId },
                { $set: prod },
                { upsert: true, new: true, setDefaultsOnInsert: true }
            );
            inserted.push(saved);
        }

        invalidateApprovedProductsCache();
        return {
            success: true,
            count: inserted.length,
            errors,
            warnings,
            products: inserted,
        };
    } catch (error) {
        console.error("Error in bulkAddProductsService:", error);
        throw error;
    }
};
