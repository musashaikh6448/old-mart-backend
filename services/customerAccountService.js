import CustomerAccountModel from "../models/customerAccountModel.js";
import OrderModel from "../models/orderModel.js";
import ProductModel from "../models/productModel.js";

/* ==========================================================================
   ORDERS MANAGEMENT (OWNERSHIP ENFORCED)
   ========================================================================== */

export const getCustomerOrdersService = async (mobileNumber) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  const orders = await OrderModel.find({ mobileNumber: cleanNumber }).sort({
    createdAt: -1,
  });

  return {
    success: true,
    orders,
    total: orders.length,
  };
};

export const getCustomerOrderByIdService = async (mobileNumber, orderId) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);

  // Search by _id or orderId string
  const order = await OrderModel.findOne({
    $and: [
      { mobileNumber: cleanNumber },
      {
        $or: [
          { orderId: orderId },
          ...(orderId.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: orderId }] : []),
        ],
      },
    ],
  });

  if (!order) {
    throw new Error("Order not found or you do not have permission to view it.");
  }

  return {
    success: true,
    order,
  };
};

/* ==========================================================================
   CART SYNCHRONIZATION & MANAGEMENT
   ========================================================================== */

export const getCustomerCartService = async (mobileNumber) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  let customer = await CustomerAccountModel.findOne({
    mobileNumber: cleanNumber,
  }).populate("cart.product");

  if (!customer) {
    customer = await CustomerAccountModel.create({
      mobileNumber: cleanNumber,
      cart: [],
    });
  }

  // Filter out any deleted products
  const validCart = (customer.cart || []).filter((item) => item.product);

  return {
    success: true,
    cart: validCart,
    count: validCart.reduce((sum, item) => sum + (item.quantity || 1), 0),
  };
};

export const addToCustomerCartService = async (
  mobileNumber,
  productId,
  quantity = 1
) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  let customer = await CustomerAccountModel.findOne({
    mobileNumber: cleanNumber,
  });

  if (!customer) {
    customer = await CustomerAccountModel.create({
      mobileNumber: cleanNumber,
      cart: [],
    });
  }

  const existingIndex = customer.cart.findIndex(
    (item) => String(item.product) === String(productId)
  );

  if (existingIndex > -1) {
    customer.cart[existingIndex].quantity += Number(quantity);
  } else {
    customer.cart.push({ product: productId, quantity: Number(quantity) });
  }

  await customer.save();
  return getCustomerCartService(cleanNumber);
};

export const updateCustomerCartItemService = async (
  mobileNumber,
  itemId,
  quantity
) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  const customer = await CustomerAccountModel.findOne({
    mobileNumber: cleanNumber,
  });
  if (!customer) throw new Error("Customer not found");

  const item = customer.cart.id(itemId) || customer.cart.find((c) => String(c.product) === String(itemId));
  if (!item) throw new Error("Cart item not found");

  if (quantity <= 0) {
    customer.cart = customer.cart.filter((c) => String(c._id) !== String(item._id));
  } else {
    item.quantity = Number(quantity);
  }

  await customer.save();
  return getCustomerCartService(cleanNumber);
};

export const deleteCustomerCartItemService = async (mobileNumber, itemId) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  const customer = await CustomerAccountModel.findOne({
    mobileNumber: cleanNumber,
  });
  if (!customer) throw new Error("Customer not found");

  customer.cart = customer.cart.filter(
    (item) => String(item._id) !== String(itemId) && String(item.product) !== String(itemId)
  );

  await customer.save();
  return getCustomerCartService(cleanNumber);
};

export const mergeCustomerCartService = async (mobileNumber, guestCartItems = []) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  let customer = await CustomerAccountModel.findOne({
    mobileNumber: cleanNumber,
  });

  if (!customer) {
    customer = await CustomerAccountModel.create({
      mobileNumber: cleanNumber,
      cart: [],
    });
  }

  if (Array.isArray(guestCartItems)) {
    for (const gItem of guestCartItems) {
      const prodId = gItem._id || gItem.product?._id || gItem.product;
      const qty = Number(gItem.quantity?.[0] || gItem.quantity || 1);

      if (prodId) {
        const existingIdx = customer.cart.findIndex(
          (c) => String(c.product) === String(prodId)
        );
        if (existingIdx > -1) {
          customer.cart[existingIdx].quantity += qty;
        } else {
          customer.cart.push({ product: prodId, quantity: qty });
        }
      }
    }
    await customer.save();
  }

  return getCustomerCartService(cleanNumber);
};

/* ==========================================================================
   WISHLIST MANAGEMENT
   ========================================================================== */

export const getCustomerWishlistService = async (mobileNumber) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  let customer = await CustomerAccountModel.findOne({
    mobileNumber: cleanNumber,
  }).populate("wishlist");

  if (!customer) {
    customer = await CustomerAccountModel.create({
      mobileNumber: cleanNumber,
      wishlist: [],
    });
  }

  return {
    success: true,
    wishlist: customer.wishlist || [],
  };
};

export const addToCustomerWishlistService = async (mobileNumber, productId) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  let customer = await CustomerAccountModel.findOne({
    mobileNumber: cleanNumber,
  });

  if (!customer) {
    customer = await CustomerAccountModel.create({
      mobileNumber: cleanNumber,
      wishlist: [],
    });
  }

  if (!customer.wishlist.some((p) => String(p) === String(productId))) {
    customer.wishlist.push(productId);
    await customer.save();
  }

  return getCustomerWishlistService(cleanNumber);
};

export const removeFromCustomerWishlistService = async (mobileNumber, productId) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  const customer = await CustomerAccountModel.findOne({
    mobileNumber: cleanNumber,
  });
  if (!customer) throw new Error("Customer not found");

  customer.wishlist = (customer.wishlist || []).filter(
    (p) => String(p) !== String(productId) && String(p._id) !== String(productId)
  );

  await customer.save();
  return getCustomerWishlistService(cleanNumber);
};

/* ==========================================================================
   ADDRESSES MANAGEMENT
   ========================================================================== */

export const getCustomerAddressesService = async (mobileNumber) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  let customer = await CustomerAccountModel.findOne({
    mobileNumber: cleanNumber,
  });

  if (!customer) {
    customer = await CustomerAccountModel.create({
      mobileNumber: cleanNumber,
      addresses: [],
    });
  }

  return {
    success: true,
    addresses: customer.addresses || [],
  };
};

export const addCustomerAddressService = async (mobileNumber, addressData) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  let customer = await CustomerAccountModel.findOne({
    mobileNumber: cleanNumber,
  });

  if (!customer) {
    customer = await CustomerAccountModel.create({
      mobileNumber: cleanNumber,
      addresses: [],
    });
  }

  // If this address is set to default, reset others
  if (addressData.isDefault || customer.addresses.length === 0) {
    customer.addresses.forEach((addr) => {
      addr.isDefault = false;
    });
    addressData.isDefault = true;
  }

  customer.addresses.push(addressData);
  await customer.save();

  return {
    success: true,
    message: "Address added successfully",
    addresses: customer.addresses,
  };
};

export const updateCustomerAddressService = async (
  mobileNumber,
  addressId,
  addressData
) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  const customer = await CustomerAccountModel.findOne({
    mobileNumber: cleanNumber,
  });
  if (!customer) throw new Error("Customer not found");

  const address = customer.addresses.id(addressId);
  if (!address) throw new Error("Address not found");

  if (addressData.isDefault) {
    customer.addresses.forEach((addr) => {
      addr.isDefault = false;
    });
  }

  Object.assign(address, addressData);
  await customer.save();

  return {
    success: true,
    message: "Address updated successfully",
    addresses: customer.addresses,
  };
};

export const deleteCustomerAddressService = async (mobileNumber, addressId) => {
  const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
  const customer = await CustomerAccountModel.findOne({
    mobileNumber: cleanNumber,
  });
  if (!customer) throw new Error("Customer not found");

  customer.addresses = customer.addresses.filter(
    (addr) => String(addr._id) !== String(addressId)
  );

  // If we deleted default address and have others, make the first one default
  if (customer.addresses.length > 0 && !customer.addresses.some((a) => a.isDefault)) {
    customer.addresses[0].isDefault = true;
  }

  await customer.save();

  return {
    success: true,
    message: "Address deleted successfully",
    addresses: customer.addresses,
  };
};
