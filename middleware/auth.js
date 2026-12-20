
import jwt from "jsonwebtoken";
import { getDB } from "../config/db.js";

export async function verifyToken(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");

  if (!token) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  if (!process.env.JWT_SECRET) {
    return next(new Error("JWT_SECRET is missing"));
  }

  let payload;

  // Verify JWT
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({
      message: "Invalid or expired token",
    });
  }

  const email =
    typeof payload === "object" && payload !== null
      ? payload.email
      : null;

  if (typeof email !== "string") {
    return res.status(401).json({ message: "Unauthorized" });
  }

  // Fetch current user and role from database
  try {
    const user = await getDB()
      .collection("user")
      .findOne({ email });

    if (!user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      image: user.image || "",
      role: ["customer", "technician", "admin"].includes(user.role)
        ? user.role
        : "customer",
    };

    return next();
  } catch (error) {
    return next(error);
  }
}

const role = (requiredRole) => (req, res, next) => {
  if (req.user?.role === requiredRole) {
    return next();
  }

  return res.status(403).json({ message: "Forbidden" });
};

export const verifyCustomer = role("customer");
export const verifyTechnician = role("technician");
export const verifyAdmin = role("admin");
