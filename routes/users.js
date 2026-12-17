import { Router } from "express";
import { getDB } from "../config/db.js";
import { verifyToken } from "../middleware/auth.js";

const r = Router();
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);

r.get("/me", verifyToken, async (req, res) => {
  const u = await getDB().collection("user").findOne({ email: req.user.email });
  res.json({ name: u.name, email: u.email, image: u.image || "", role: req.user.role, phone: u.phone || "", area: u.area || "", bio: u.bio || "" });
});

// role can never be changed here
r.patch("/profile", verifyToken, async (req, res) => {
  const set = {};
  const name = str(req.body.name, 80);
  if (name !== undefined) {
    if (name.length < 2) return res.status(400).json({ message: "Name is too short" });
    set.name = name;
  }
  for (const [k, max] of [["phone", 20], ["area", 80], ["bio", 400], ["image", 500]]) {
    const v = str(req.body[k], max);
    if (v !== undefined) set[k] = v;
  }
  set.updatedAt = new Date();
  await getDB().collection("user").updateOne({ email: req.user.email }, { $set: set });
  res.json({ message: "Profile updated" });
});

export default r;
