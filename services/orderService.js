import OrderModel from "../models/orderModel.js";
import ProductModel from "../models/productModel.js";
import { getOneProductService } from "./productServices.js";
import { resolveMatchingVariant } from "../utils/variantHelpers.js";

const saveOrder = async (data) => {
  try {
    // Check if products array exists and is iterable
    if (!data.products || !Array.isArray(data.products) || data.products.length === 0) {
      throw new Error("Products array is missing or empty");
    }

    const productsDetails = [];
    const validatedOrderProducts = [];
    const stockUpdates = [];
    let computedSubTotal = 0;

    for (const orderDetails of data.products) {
      const productId = orderDetails?.product;
      const requestedQty = Number(orderDetails?.quantity);

      if (!productId || !Number.isFinite(requestedQty) || requestedQty < 1) {
        throw new Error("Invalid product ID or quantity in order");
      }

      const quantity = Math.floor(requestedQty);
      const productInfo = await getOneProductService(productId);

      if (!productInfo) {
        throw new Error(`Product not found for ID: ${productId}`);
      }

      const { hasVariants, variant } = resolveMatchingVariant(productInfo, {
        variantId: orderDetails.variantId,
        variantLabel: orderDetails.variantLabel,
      });

      let unitOfferPrice = Number(productInfo.offerPrice || 0);
      let unitMrp = Number(productInfo.mrp || unitOfferPrice);
      let selectedVariantId = undefined;
      let selectedVariantLabel = undefined;
      let selectedVariantAttributes = undefined;

      if (hasVariants || orderDetails.variantId) {
        if (!variant) {
          throw new Error(
            `Please select a valid variant for "${productInfo.productName}"`
          );
        }
        if (variant.enabled === false) {
          throw new Error(
            `Selected variant "${variant.label}" for "${productInfo.productName}" is currently unavailable`
          );
        }
        if (Number(variant.stock || 0) < quantity) {
          throw new Error(
            `Insufficient stock for "${productInfo.productName}" (${variant.label}). Available: ${variant.stock}`
          );
        }

        unitOfferPrice = Number(variant.price || 0);
        unitMrp = Number(variant.mrp || unitOfferPrice);
        selectedVariantId = variant.variantId;
        selectedVariantLabel = variant.label;
        selectedVariantAttributes = variant.attributes || {};

        stockUpdates.push({
          type: "variant",
          productId,
          variantId: variant.variantId,
          quantity,
        });
      } else {
        const currentStock = Number(productInfo.availableStockQty || 0);
        if (currentStock < quantity) {
          throw new Error(
            `Insufficient stock for "${productInfo.productName}". Available: ${currentStock}`
          );
        }

        stockUpdates.push({
          type: "product",
          productId,
          quantity,
        });
      }

      computedSubTotal += unitOfferPrice * quantity;

      validatedOrderProducts.push({
        product: productInfo._id,
        quantity,
        ...(selectedVariantId ? { variantId: selectedVariantId } : {}),
        ...(selectedVariantLabel ? { variantLabel: selectedVariantLabel } : {}),
        ...(selectedVariantAttributes
          ? { variantAttributes: selectedVariantAttributes }
          : {}),
        unitPrice: unitOfferPrice,
      });

      productsDetails.push({
        productName: productInfo.productName,
        imageURL: Array.isArray(productInfo.imageURL) ? productInfo.imageURL : [],
        packetweight: Number(productInfo.packetweight || 0),
        unitOfMeasure: productInfo.unitOfMeasure || "Piece",
        description: productInfo.description || productInfo.productName,
        mrp: unitMrp,
        offerPrice: unitOfferPrice,
        createdBy: productInfo.createdBy || "TekiskyMart",
        quantity,
        ...(selectedVariantId ? { variantId: selectedVariantId } : {}),
        ...(selectedVariantLabel ? { variantLabel: selectedVariantLabel } : {}),
        ...(selectedVariantAttributes
          ? { variantAttributes: selectedVariantAttributes }
          : {}),
      });
    }

    // Recompute authoritative total on backend (delivery ₹30 below ₹500)
    const deliveryCharge = computedSubTotal < 500 ? 30 : 0;
    const authoritativeTotal = computedSubTotal + deliveryCharge;

    // Persist stock decrements after all items have been validated
    for (const upd of stockUpdates) {
      if (upd.type === "variant") {
        const variantRes = await ProductModel.updateOne(
          {
            _id: upd.productId,
            "variants.variantId": upd.variantId,
            "variants.stock": { $gte: upd.quantity },
          },
          { $inc: { "variants.$.stock": -upd.quantity } }
        );
        if (!variantRes.modifiedCount) {
          throw new Error("Stock changed during checkout. Please try again.");
        }

        const refreshed = await ProductModel.findById(upd.productId).select("variants availableStockQty productCategory");
        if (refreshed && Array.isArray(refreshed.variants) && refreshed.variants.length > 0) {
          const totalVariantStock = refreshed.variants
            .filter((v) => v.enabled !== false)
            .reduce((sum, v) => sum + Math.max(0, Number(v.stock || 0)), 0);
          await ProductModel.updateOne(
            { _id: upd.productId },
            { $set: { availableStockQty: totalVariantStock } }
          );
        }
      } else {
        const prodRes = await ProductModel.updateOne(
          {
            _id: upd.productId,
            availableStockQty: { $gte: upd.quantity },
          },
          { $inc: { availableStockQty: -upd.quantity } }
        );
        if (!prodRes.modifiedCount) {
          throw new Error("Stock changed during checkout. Please try again.");
        }
      }
    }

    const orderPayload = {
      ...data,
      products: validatedOrderProducts,
      productDetails: productsDetails,
      totalAmount: authoritativeTotal,
    };

    const newOrder = new OrderModel(orderPayload);
    const savedOrder = await newOrder.save();

    return { success: true, order: savedOrder };
  } catch (error) {
    console.error("Error while adding the order:", error);
    return { success: false, message: error.message || "Error processing order" };
  }
};
export default saveOrder;


let getAllOrders = async () => {
  try {
    let allOrders = await OrderModel.find();

    return allOrders;
  } catch (err) {
    console.error('Error in fetching orders:', err);
    throw new Error('Error in fetching orders');
  }
};

let getOrderById = async (id) => {
  try {

    let order = await OrderModel.findById(id);
    return order;
  } catch (err) {
    console.error('Error in fetching order:', err);
    throw new Error('Error in fetching order');

  }
};

let deleteOrderById = async (id) => {
  try {
    //console.log(req.params.id);
    let orderDeleted = await OrderModel.findByIdAndDelete(id);
    return orderDeleted;
  } catch (err) {
    console.error('Error in deleting the  orders:', err);
    throw new Error('Error in deleting orders');
  }
};

let updateOrderById = async (id, updateData) => {
  try {
    // console.log(req.params.id);
    let orderUpdated = await OrderModel.findByIdAndUpdate(id, updateData, { new: true });
    return orderUpdated;
  } catch (err) {
    console.error('Error in updating the  order:', err);
    throw new Error('Error in fetching order');
  }
};


export { saveOrder, getAllOrders, getOrderById, deleteOrderById, updateOrderById };
