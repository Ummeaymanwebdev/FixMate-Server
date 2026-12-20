
import { Router } from "express";
import { getDB } from "../config/db.js";
import { verifyToken } from "../middleware/auth.js";

const r = Router();

const str = (v, max) =>
  typeof v === "string" ? v.trim().slice(0, max) : undefined;

r.get("/me", verifyToken, async (req, res) => {
  const u = await getDB()
    .collection("user")
    .findOne(
      { email: req.user.email },
      {
        projection: {
          name: 1,
          email: 1,
          image: 1,
          phone: 1,
          area: 1,
          bio: 1,
        },
      }
    );

  if (!u) {
    return res.status(404).json({ message: "User not found" });
  }

  res.json({
    name: u.name,
    email: u.email,
    image: u.image || "",
    role: req.user.role,
    phone: u.phone || "",
    area: u.area || "",
    bio: u.bio || "",
  });
});

// Role cannot be changed through profile update
r.patch("/profile", verifyToken, async (req, res) => {
  const body = req.body || {};
  const set = {};

  const name = str(body.name, 80);

  if (name !== undefined) {
    if (name.length < 2) {
      return res.status(400).json({ message: "Name is too short" });
    }
    set.name = name;
  }

  for (const [key, max] of [
    ["phone", 20],
    ["area", 80],
    ["bio", 400],
    ["image", 500],
  ]) {
    const value = str(body[key], max);
    if (value !== undefined) set[key] = value;
  }

  if (Object.keys(set).length === 0) {
    return res.status(400).json({ message: "No valid profile data provided" });
  }

  const result = await getDB()
    .collection("user")
    .updateOne(
      { email: req.user.email },
      { $set: { ...set, updatedAt: new Date() } }
    );

  if (!result.matchedCount) {
    return res.status(404).json({ message: "User not found" });
  }

  res.json({ message: "Profile updated" });
});

export default r;
