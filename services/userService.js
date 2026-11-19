import UserModel from "../models/userModel.js";
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import OrderModel from "../models/orderModel.js";
import { generateAndSendOtpService, verifyOtpService } from "./smsService.js";


const createUserService = async (userData) => {
  try {
    const { password, ...userDetails } = userData;

    // Validate user data
    if (!userDetails.mobileNumber || !userDetails.email || !password || !userDetails.role) {
      throw new Error('Missing required fields');
    }

    // Check if the mobile number or email is already taken
    const existingUser = await UserModel.findOne({
      $or: [{ mobileNumber: userDetails.mobileNumber }, { email: userDetails.email }],
    });
    if (existingUser) {
      throw new Error('Mobile number or email is already taken');
    }



    // Hashing password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create and save the user in one step using create
    const user = new UserModel({
      ...userDetails,
      password: hashedPassword,
    });
    await user.save();
    // Find orders by matching createdBy field with user's mobileNumber
   

    return { success: true, message: 'User created successfully', user: user, };
  } catch (error) {
    console.error('Error creating user:', error);
    return { success: false, error: error.message || 'Internal Server Error' };
  }
};

const loginService = async (loginData) => {
  try {
    const { mobileNumber, password } = loginData;

    // Validate login data
    if (!mobileNumber || !password) {
      throw new Error('Mobile number and password are required');
    }

    // Find the user by mobile number
    const user = await UserModel.findOne({ mobileNumber });

    // Check if the user exists
    if (!user) {
      throw new Error('Invalid mobile number or password');
    }

    // Compare the provided password with the stored hashed password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      throw new Error('Invalid mobile number or password');
    }

    // Find orders where any productDetails has a createdBy field matching the user's mobileNumber
    const orders = await OrderModel.find({
      'productDetails.createdBy': mobileNumber,
    });  

    // Generate a JWT token
    const token = jwt.sign({ userId: mobileNumber }, process.env.JWT_SECRET_KEY, {
      expiresIn: '1d',
    });

    return { success: true, message: 'Login successful', token, user, orders };
  } catch (error) {
    console.error('Error during login:', error);
    return { success: false, error: error.message || 'Internal Server Error' };
  }
};

const sendLoginOtpService = async (mobileNumber) => {
  try {
    const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
    if (cleanNumber.length !== 10) {
      throw new Error("Please provide a valid 10-digit mobile number");
    }

    const result = await generateAndSendOtpService(cleanNumber);
    return { success: true, message: result.message };
  } catch (error) {
    console.error("Error in sendLoginOtpService:", error);
    return { success: false, error: error.message || "Failed to send login OTP" };
  }
};

const loginWithOtpService = async (mobileNumber, otp) => {
  try {
    const cleanNumber = String(mobileNumber).replace(/[^0-9]/g, "").slice(-10);
    
    // Verify OTP using existing OTP verification service
    await verifyOtpService(cleanNumber, otp);

    // Look up user
    let user = await UserModel.findOne({ mobileNumber: cleanNumber });

    // Find orders where createdBy matches mobileNumber
    const orders = await OrderModel.find({
      'productDetails.createdBy': cleanNumber,
    });

    // Generate token
    const token = jwt.sign(
      { userId: cleanNumber, role: user ? user.role : 'customer' },
      process.env.JWT_SECRET_KEY,
      { expiresIn: '1d' }
    );

    return {
      success: true,
      message: 'Login successful',
      token,
      user: user || { mobileNumber: cleanNumber, role: 'customer' },
      orders,
    };
  } catch (error) {
    console.error("Error in loginWithOtpService:", error);
    return { success: false, error: error.message || "Failed to login with OTP" };
  }
};



const getUsersService = async () => {
  try {
    // Fetch all users from the database
    const users = await UserModel.find({}, { password: 0 }); // Exclude password field

    return { success: true, users };
  } catch (error) {
    console.error('Error fetching users:', error);
    return { success: false, error: 'Internal Server Error' };
  }
};
// userService.js

const hashPassword = async (password) => {
  const saltRounds = 10;
  return bcrypt.hash(password, saltRounds);
};

const updateUserServiceById = async (_id, updateData) => {
  try {
    // Check if the updateData includes a password field
    if ('password' in updateData) {
      // Handle password update separately 
      updateData.password = await hashPassword(updateData.password);
    }

    // Assuming User is a Mongoose model
    const updatedUser = await UserModel.findByIdAndUpdate(_id, updateData, { new: true });

    if (!updatedUser) {
      return { success: false, error: 'User not found', updatedUser };
    }

    return { success: true, updatedUser };
  } catch (error) {
    return { success: false, error: error.message || 'Error updating user' };
  }
};





const deleteUserService = async (userId) => {
  try {
    // Delete user in the database based on userId
    const deletedUser = await UserModel.findByIdAndDelete({ _id: userId });

    if (!deletedUser) {
      throw new Error('User not found');
    }

    return true;
  } catch (error) {
    console.error('Error deleting user:', error);
    return { success: false, error: error.message || 'Internal Server Error' };
  }
};

const getOneUserService = async (userId) => {
  try {
    // Get user from the database based on userId
    const user = await UserModel.findOne({ _id: userId });

    if (!user) {
      throw new Error('User not found');
    }

    return { success: true, user };
  } catch (error) {
    console.error('Error retrieving user:', error);
    return { success: false, error: error.message || 'Internal Server Error' };
  }
};



export {
  createUserService,
  loginService,
  sendLoginOtpService,
  loginWithOtpService,
  getUsersService,
  updateUserServiceById,
  deleteUserService,
  getOneUserService,
};

