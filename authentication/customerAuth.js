import jwt from "jsonwebtoken";

const authenticateCustomer = (req, res, next) => {
  const authHeader = req.header("Authorization");
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : authHeader;

  if (!token) {
    return res.status(401).json({
      success: false,
      error: "Access denied. Customer authentication token is missing.",
    });
  }

  jwt.verify(token, process.env.JWT_SECRET_KEY, (err, decoded) => {
    if (err) {
      return res.status(403).json({
        success: false,
        error: "Access denied. Invalid or expired token. Please log in again.",
      });
    }

    if (decoded.role && decoded.role !== "customer" && decoded.role !== "superadmin") {
      return res.status(403).json({
        success: false,
        error: "Unauthorized. Customer account credentials required.",
      });
    }

    req.customer = decoded;
    next();
  });
};

export default authenticateCustomer;
