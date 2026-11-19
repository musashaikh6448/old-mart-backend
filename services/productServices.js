
import ProductModel from "../models/productModel.js";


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



export const addProductSerivce = async (data, imageUrl) => {
    const productId = await generateProductId();
    try {
        const newProduct = new ProductModel({ ...data, imageURL: imageUrl, productId: productId });

        const savedProduct = await newProduct.save();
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
        // Update a product in the database using Mongoose
        const updatedProduct = await ProductModel.findByIdAndUpdate(
            id,
            updatedData,
            { new: true }
        );
        return updatedProduct; // Return the updated product
    } catch (error) {
        // Handle any errors that occur during the update
        console.error('Error in updating the product:', error);
        throw new Error('Error in updating the product');
    }
};


export const productDeleteService = async (id) => {
    try {
        // Fetch all products from the database using Mongoose
        const products = await ProductModel.findByIdAndDelete({ _id: id });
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


export const getApprovedProductService = async () => {
    try {
        let approvedProducts = await ProductModel.find({ approved: true });
        if (!approvedProducts || approvedProducts.length === 0) {
            approvedProducts = await ProductModel.find();
        }
        return approvedProducts;
    } catch (error) {
        console.error(error.message);
        throw error;
    }
};

export const bulkAddProductsService = async (productsData, createdByMobile = "0000000000") => {
    try {
        if (!Array.isArray(productsData) || productsData.length === 0) {
            throw new Error("No products provided for import");
        }

        const preparedProducts = [];
        const errors = [];

        for (let i = 0; i < productsData.length; i++) {
            const row = productsData[i];
            const rowNum = i + 1;

            const productName = String(row.productName || row["Product Name"] || "").trim();
            if (!productName) {
                errors.push(`Row ${rowNum}: Product Name is required`);
                continue;
            }

            const category = String(row.productCategory || row["Product Category"] || "OTHERS").trim();
            const catCode = category.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) || "PROD";
            const generatedId = `TM_${catCode}_${Date.now()}_${i + 1}`;
            const productId = String(row.productId || row["Product ID"] || generatedId).trim();

            let imageURL = [];
            const rawImage = row.imageURL || row.image || row["Image URL"] || row["Image"];
            if (Array.isArray(rawImage)) {
                imageURL = rawImage;
            } else if (typeof rawImage === "string" && rawImage.trim()) {
                imageURL = rawImage.split(/[,;\n]/).map(u => u.trim()).filter(Boolean);
            }
            if (imageURL.length === 0) {
                imageURL = ["https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop"];
            }

            const parseBoolean = (val, defaultVal = false) => {
                if (typeof val === "boolean") return val;
                if (typeof val === "string") {
                    const lower = val.toLowerCase().trim();
                    if (["true", "yes", "1", "approved"].includes(lower)) return true;
                    if (["false", "no", "0"].includes(lower)) return false;
                }
                if (typeof val === "number") return val === 1;
                return defaultVal;
            };

            const offerPrice = Number(row.offerPrice || row["Offer Price"]) || 0;
            const mrp = Number(row.mrp || row["MRP"] || row["Mrp"]) || offerPrice;
            const stock = Number(row.availableStockQty || row["Available Stock Quantity"] || row["Stock"]) || 0;
            const weight = Number(row.packetweight || row["Packet Weight"] || row["Weight"]) || 0;

            const productDoc = {
                productId: productId,
                header: String(row.header || category || productName).trim(),
                productCategory: category,
                otherCategory: String(row.otherCategory || row["Other Category"] || "").trim(),
                productName: productName,
                productType: String(row.productType || row["Product Type"] || category).trim(),
                productBrand: String(row.productBrand || row["Product Brand"] || "Tekisky").trim(),
                availableStockQty: stock,
                mrp: mrp,
                offerPrice: offerPrice,
                tekiskyPrice: String(row.tekiskyPrice || row["Tekisky Price"] || offerPrice),
                packetweight: weight,
                unitOfMeasure: String(row.unitOfMeasure || row["Unit Of Measure"] || "Piece").trim(),
                description: String(row.description || row["Description"] || productName).trim(),
                createdBy: String(row.createdBy || createdByMobile || "0000000000").trim(),
                imageURL: imageURL,
                manufactureDate: String(row.manufactureDate || row["Manufacture Date"] || "").trim(),
                expiryDate: String(row.expiryDate || row["Expiry Date"] || "").trim(),
                sellerInformation: String(row.sellerInformation || row["Seller Information"] || "Tekisky Mart").trim(),
                approved: parseBoolean(row.approved, true),
                dealOfDay: parseBoolean(row.dealOfDay, false),
                size: String(row.size || row["Size"] || "").trim(),
                color: String(row.color || row["Color"] || "").trim(),
                material: String(row.material || row["Material"] || "").trim(),
            };

            preparedProducts.push(productDoc);
        }

        if (preparedProducts.length === 0) {
            throw new Error(`No valid products found in file. ${errors.join(", ")}`);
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

        return {
            success: true,
            count: inserted.length,
            errors: errors,
            products: inserted,
        };
    } catch (error) {
        console.error("Error in bulkAddProductsService:", error);
        throw error;
    }
};
