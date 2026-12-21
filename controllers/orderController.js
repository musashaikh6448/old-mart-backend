import {
  saveOrder,
  getAllOrders,
  getOrderById,
  deleteOrderById,
  updateOrderById,
} from "../services/orderService.js";
import dotenv from "dotenv";
import axios from "axios";
dotenv.config();
import { mongoose } from "mongoose";

import { getOneProductService } from "../services/productServices.js";
import OtpModel from "../models/otpModel.js";
import {
  generateAndSendOtpService,
  verifyOtpService,
  sendOrderSmsViaFast2SMS,
} from "../services/smsService.js";


let orderCounter = 10001;
const generateOrderId = () => {
  try {
    const now = new Date();
    const year = String(now.getFullYear()).slice(-2);
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const hour = String(now.getHours()).padStart(2, "0");

    const tekiskyMart = "TekiskyMart:";
    const orderId = `${tekiskyMart}${orderCounter}`;

    orderCounter += 1; // Increment the counter for the next order

    return orderId;
  } catch (error) {
    throw new Error("Failed to generate order ID: " + error.message);
  }
};

const sendMessage = async (senderNumber, recipientNumber, _id) => {
  try {
    const accessToken = process.env.WHATSAPP_TOKEN;
    const baseUrl = "https://tekiskymart.com/";
    const url = "https://graph.facebook.com/v18.0/160700440470778/messages";

    // Construct the message template data
    const templateData = {
      messaging_product: "whatsapp",
      type: "template",
      template: {
        name: "tekiskymart",
        language: {
          code: "en_US",
        },
        components: [
          {
            type: "body",
            parameters: [
              {
                type: "text",
                text: `https://tekiskymart.com/order-bill/${_id}`,
              },
            ],
          },
        ],
      },
    };

    // Set the request headers
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    };

    // Set the recipient and data for the message
    const data = { ...templateData, to: recipientNumber };

    // Log the data being sent
    console.log("Sending message with data:", JSON.stringify(data));

    // Send the message using Axios
    const response = await axios.post(url, data, { headers });

    // Log the response
    console.log("WhatsApp API response:", response.data);

    // Check the response status
    if (response.status !== 200) {
      console.error(
        `WhatsApp API request failed with status code ${response.status}`
      );
    } else {
      console.log("Message sent successfully!");
    }
  } catch (error) {
    // Log any errors during sending
    console.error("Error sending WhatsApp message:", error.message);
    if (error.response) {
      console.error("WhatsApp API error response:", error.response.data);
    }
  }
};

export const sendCheckoutOtp = async (req, res) => {
  try {
    const { mobileNumber } = req.body;
    if (!mobileNumber) {
      return res.status(400).json({
        success: false,
        message: "Mobile number is required to send OTP",
      });
    }

    const result = await generateAndSendOtpService(mobileNumber);
    return res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (error) {
    console.error("Error in sendCheckoutOtp:", error);
    return res.status(400).json({
      success: false,
      message: error.message || "Failed to send OTP",
    });
  }
};

export const verifyCheckoutOtp = async (req, res) => {
  try {
    const { mobileNumber, otp } = req.body;
    if (!mobileNumber || !otp) {
      return res.status(400).json({
        success: false,
        message: "Both mobile number and OTP are required",
      });
    }

    const result = await verifyOtpService(mobileNumber, otp);
    return res.status(200).json({
      success: true,
      verified: true,
      message: result.message,
    });
  } catch (error) {
    console.error("Error in verifyCheckoutOtp:", error);
    return res.status(400).json({
      success: false,
      message: error.message || "Failed to verify OTP",
    });
  }
};


export const addOrder = async (req, res) => {
  try {
    const { mobileNumber, otp } = req.body;
    const cleanNumber = mobileNumber
      ? String(mobileNumber).replace(/[^0-9]/g, "").slice(-10)
      : null;

    // Optional direct OTP verification if otp passed with order payload
    if (otp && cleanNumber) {
      const otpRecord = await OtpModel.findOne({
        mobileNumber: cleanNumber,
      }).sort({ createdAt: -1 });

      if (!otpRecord || otpRecord.otp !== String(otp).trim()) {
        return res.status(400).json({
          success: false,
          message: "Invalid or expired OTP. Please verify your number.",
        });
      }
      otpRecord.verified = true;
      await otpRecord.save();
    }

    // Generate a unique order ID
    const uniqueOrderID = generateOrderId();

    // Save the order
    const status = await saveOrder({ orderId: uniqueOrderID, ...req.body });

    // Check if the order was successfully saved
    if (status.success) {
      const { mobileNumber, customerName, productDetails, totalAmount, _id } =
        status.order;
      const additionalNumbers = ["6281017334", "7842363997"];

      // Send order confirmation message to the customer
      await sendMessage(mobileNumber, mobileNumber, _id);

      // Send Fast2SMS order notification
      await sendOrderSmsViaFast2SMS(mobileNumber, uniqueOrderID);

      // Send order confirmation message to junaid sir and umair sir
      for (const additionalNumber of additionalNumbers) {
        await sendMessage(mobileNumber, additionalNumber, _id);
      }

      // Respond with success message
      res.status(201).json({
        success: true,
        message: "Successfully added order",
        order: status.order,
      });
    } else {
      // Respond with error message if order was not successfully saved
      res.status(400).json({
        success: false,
        message: status.message || "Error while adding the order",
      });
    }
  } catch (error) {
    // Log and respond with error message if an error occurs
    console.error("Error in controller adding order:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};


export const getAllOrder = async (req, res) => {
  try {
    const orders = await getAllOrders();

    res.status(200).json({ success: true, orders: orders });
  } catch (error) {
    console.error("Error in getting orders:", error);
    res
      .status(500)
      .json({ status: "error", message: "Error in getting orders" });
  }
};

export const updateOrder = async (req, res) => {
  try {
    const id = req.params.id;

    // Assuming req.body contains the updated data for the order
    const updateData = req.body;

    const updatedOrder = await updateOrderById(id, updateData);

    if (updatedOrder) {
      res.status(200).json({
        success: true,
        message: "Order updated successfully",
        order: updatedOrder,
      });
    } else {
      res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const deleteOrder = async (req, res) => {
  try {
    const id = req.params.id;
    const deleteOrder = await deleteOrderById(id);
    res
      .status(200)
      .json({ success: true, message: "order deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getOrderById1 = async (req, res) => {
  try {
    const id = req.params.id;
    const updateOrder = await getOrderById(id);
    res.status(200).json({ success: true, order: updateOrder, updateOrder });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};



export const logoutUserController = (req, res) => {
  try {
    if (req.session && req.session.user) {
      localStorage.removeItem("token");

      req.session.destroy((err) => {
        if (err) {
          res.status(500).json({ error: "Unable to logout user." });
        } else {
          res.status(200).json({ message: "User logged out successfully." });
        }
      });
    } else {
      res.status(401).json({ error: "User not authenticated." });
    }
  } catch (error) {
    res.status(500).json({ error: "Internal server error." });
  }
};
