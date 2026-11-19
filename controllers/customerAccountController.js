import {
  getCustomerOrdersService,
  getCustomerOrderByIdService,
  getCustomerCartService,
  addToCustomerCartService,
  updateCustomerCartItemService,
  deleteCustomerCartItemService,
  mergeCustomerCartService,
  getCustomerWishlistService,
  addToCustomerWishlistService,
  removeFromCustomerWishlistService,
  getCustomerAddressesService,
  addCustomerAddressService,
  updateCustomerAddressService,
  deleteCustomerAddressService,
} from "../services/customerAccountService.js";

/* Helper to get mobileNumber from token */
const getMobile = (req) => req.customer?.mobileNumber || req.customer?.userId;

// Orders
export const getCustomerOrders = async (req, res) => {
  try {
    const result = await getCustomerOrdersService(getMobile(req));
    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const getCustomerOrderById = async (req, res) => {
  try {
    const result = await getCustomerOrderByIdService(getMobile(req), req.params.orderId);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(404).json({ success: false, error: error.message });
  }
};

// Cart
export const getCustomerCart = async (req, res) => {
  try {
    const result = await getCustomerCartService(getMobile(req));
    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const addToCustomerCart = async (req, res) => {
  try {
    const { productId, quantity } = req.body;
    if (!productId) {
      return res.status(400).json({ success: false, error: "productId is required" });
    }
    const result = await addToCustomerCartService(getMobile(req), productId, quantity);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(400).json({ success: false, error: error.message });
  }
};

export const updateCustomerCartItem = async (req, res) => {
  try {
    const { quantity } = req.body;
    const result = await updateCustomerCartItemService(getMobile(req), req.params.itemId, quantity);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(400).json({ success: false, error: error.message });
  }
};

export const deleteCustomerCartItem = async (req, res) => {
  try {
    const result = await deleteCustomerCartItemService(getMobile(req), req.params.itemId);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(400).json({ success: false, error: error.message });
  }
};

export const mergeCustomerCart = async (req, res) => {
  try {
    const { items } = req.body;
    const result = await mergeCustomerCartService(getMobile(req), items);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(400).json({ success: false, error: error.message });
  }
};

// Wishlist
export const getCustomerWishlist = async (req, res) => {
  try {
    const result = await getCustomerWishlistService(getMobile(req));
    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const addToCustomerWishlist = async (req, res) => {
  try {
    const { productId } = req.body;
    if (!productId) {
      return res.status(400).json({ success: false, error: "productId is required" });
    }
    const result = await addToCustomerWishlistService(getMobile(req), productId);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(400).json({ success: false, error: error.message });
  }
};

export const removeFromCustomerWishlist = async (req, res) => {
  try {
    const result = await removeFromCustomerWishlistService(getMobile(req), req.params.itemId);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(400).json({ success: false, error: error.message });
  }
};

// Addresses
export const getCustomerAddresses = async (req, res) => {
  try {
    const result = await getCustomerAddressesService(getMobile(req));
    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const addCustomerAddress = async (req, res) => {
  try {
    const { fullName, mobileNumber, address, pincode } = req.body;
    if (!fullName || !mobileNumber || !address || !pincode) {
      return res.status(400).json({
        success: false,
        error: "fullName, mobileNumber, address, and pincode are required",
      });
    }
    const result = await addCustomerAddressService(getMobile(req), req.body);
    return res.status(201).json(result);
  } catch (error) {
    return res.status(400).json({ success: false, error: error.message });
  }
};

export const updateCustomerAddress = async (req, res) => {
  try {
    const result = await updateCustomerAddressService(
      getMobile(req),
      req.params.addressId,
      req.body
    );
    return res.status(200).json(result);
  } catch (error) {
    return res.status(400).json({ success: false, error: error.message });
  }
};

export const deleteCustomerAddress = async (req, res) => {
  try {
    const result = await deleteCustomerAddressService(
      getMobile(req),
      req.params.addressId
    );
    return res.status(200).json(result);
  } catch (error) {
    return res.status(400).json({ success: false, error: error.message });
  }
};
