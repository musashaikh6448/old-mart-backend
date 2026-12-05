import jwt from 'jsonwebtoken';
import UserModel from '../models/userModel.js';

const authenticateToken = (req, res, next) => {
  const rawHeader = req.header('Authorization');

  if (!rawHeader) {
    return res.status(401).json({ error: 'Access denied. Token is missing.' });
  }

  const token = rawHeader.startsWith('Bearer ') ? rawHeader.slice(7).trim() : rawHeader.trim();

  jwt.verify(token, process.env.JWT_SECRET_KEY, (error, user) => {
    if (error) {
      return res.status(403).json({ error: 'Access denied. Invalid token.' });
    }

    req.user = user;
    next();
  });
};

export const authorizeAdmin = async (req, res, next) => {
  try {
    const mobileNumber = req.user?.userId;
    if (!mobileNumber) {
      return res.status(403).json({ success: false, error: 'Access denied. Admin authorization required.' });
    }

    const user = await UserModel.findOne({ mobileNumber }).select('role mobileNumber');
    if (!user || user.role !== 'superadmin') {
      return res.status(403).json({ success: false, error: 'Access denied. Superadmin privileges required.' });
    }

    req.adminUser = user;
    next();
  } catch (error) {
    console.error('Error in authorizeAdmin:', error);
    return res.status(500).json({ success: false, error: 'Failed to verify admin authorization.' });
  }
};

export default authenticateToken;
