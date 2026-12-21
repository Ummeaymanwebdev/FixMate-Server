
import { Router } from "express";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import { verifyToken, verifyAdmin } from "../middleware/auth.js";

const r = Router();
r.use(verifyToken, verifyAdmin);

r.get("/users", async (req, res) => {
  res.json(
    await getDB()
      .collection("user")
      .find({})
      .sort({ createdAt: -1 })
      .toArray()
  );
});

r.patch("/users/:id/role", async (req, res) => {
  const { role } = req.body || {};

  if (!["customer", "technician", "admin"].includes(role)) {
    return res.status(400).json({ message: "Invalid role" });
  }

  if (!ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ message: "User not found" });
  }

  if (req.params.id === req.user.id) {
    return res.status(403).json({ message: "You cannot change your own role" });
  }

  const x = await getDB().collection("user").updateOne(
    { _id: new ObjectId(req.params.id) },
    { $set: { role, updatedAt: new Date() } }
  );

  x.matchedCount
    ? res.json({ message: "Role updated" })
    : res.status(404).json({ message: "User not found" });
});

r.get("/services", async (req, res) => {
  const q = req.query.status
    ? { approvalStatus: String(req.query.status) }
    : {};

  res.json(
    await getDB()
      .collection("services")
      .find(q)
      .sort({ createdAt: -1 })
      .toArray()
  );
});

r.patch("/services/:id/approval", async (req, res) => {
  const body = req.body || {};
  const status = body.approvalStatus || body.status;

  if (!["approved", "rejected"].includes(status)) {
    return res.status(400).json({ message: "Invalid status" });
  }

  if (!ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ message: "Service not found" });
  }

  const x = await getDB().collection("services").updateOne(
    { _id: new ObjectId(req.params.id) },
    { $set: { approvalStatus: status, updatedAt: new Date() } }
  );

  x.matchedCount
    ? res.json({ message: `Service ${status}` })
    : res.status(404).json({ message: "Service not found" });
});

r.get("/bookings", async (req, res) => {
  const q = req.query.status
    ? { status: String(req.query.status) }
    : {};

  res.json(
    await getDB()
      .collection("bookings")
      .find(q)
      .sort({ createdAt: -1 })
      .toArray()
  );
});

r.get("/payments", async (req, res) => {
  const payments = await getDB()
    .collection("payments")
    .find({})
    .sort({ paidAt: -1 })
    .toArray();

  const revenue = payments.reduce(
    (total, p) => total + (Number.isFinite(p.amount) ? p.amount : 0),
    0
  );

  res.json({ payments, revenue });
});

export default r;
