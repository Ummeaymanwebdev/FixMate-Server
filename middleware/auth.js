import jwt from "jsonwebtoken";
import { getDB } from "../config/db.js";

// The JWT only proves WHO the user is (email). The role is always read from the DB,
// so when an admin changes a role it applies immediately and a token can never grant a role.
export async function verifyToken(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer /, "");
  if (!token) return res.status(401).json({ message: "Unauthorized" });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await getDB().collection("user").findOne({ email: payload.email });
    if (!user) return res.status(401).json({ message: "Unauthorized" });
    req.user = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      image: user.image || "",
      role: ["customer", "technician", "admin"].includes(user.role) ? user.role : "customer",
    };
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}
const role = (r) => (req, res, next) => (req.user?.role === r ? next() : res.status(403).json({ message: "Forbidden" }));
export const verifyCustomer = role("customer");
export const verifyTechnician = role("technician");
export const verifyAdmin = role("admin");
