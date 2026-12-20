import { Router } from "express";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import { verifyToken, verifyCustomer, verifyTechnician } from "../middleware/auth.js";

const r = Router();
const ACTIVE = ["requested", "accepted", "in-progress"];
// allowed job status transitions (technician)
const NEXT = { requested: ["accepted", "rejected"], accepted: ["in-progress"], "in-progress": ["completed"] };

// Customer: send a repair request
r.post("/", verifyToken, verifyCustomer, async (req, res) => {
  const {
  serviceId,
  customerPhone,
  address,
  preferredDate,
  problemDescription,
} = req.body || {};
  if (!ObjectId.isValid(serviceId)) return res.status(400).json({ message: "Invalid service" });
  if (!customerPhone || String(customerPhone).trim().length < 6) return res.status(400).json({ message: "A valid phone number is required" });
  if (!address || String(address).trim().length < 5) return res.status(400).json({ message: "Address is required" });
  if (!problemDescription || String(problemDescription).trim().length < 20)
    return res.status(400).json({ message: "Problem description must be at least 20 characters" });
  const date = new Date(preferredDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (isNaN(date) || date < today) return res.status(400).json({ message: "Preferred date must be today or later" });

  const db = getDB();
  const s = await db.collection("services").findOne({ _id: new ObjectId(serviceId), approvalStatus: "approved", isAvailable: true });
  if (!s) return res.status(404).json({ message: "Service is not available" });
  if (s.technicianEmail === req.user.email) return res.status(403).json({ message: "You cannot request your own service" });
  const dup = await db.collection("bookings").findOne({ serviceId, customerEmail: req.user.email, status: { $in: ACTIVE } });
  if (dup) return res.status(409).json({ message: "You already have an active request for this service" });

  const doc = {
    serviceId,
    serviceTitle: s.title,
    serviceImage: s.image,
    category: s.category,
    basePrice: s.basePrice,
    technicianName: s.technicianName,
    technicianEmail: s.technicianEmail,
    customerName: req.user.name,
    customerEmail: req.user.email,
    customerPhone: String(customerPhone).trim(),
    address: String(address).trim(),
    preferredDate: date,
    problemDescription: String(problemDescription).trim(),
    status: "requested",
    finalAmount: s.basePrice,
    paymentStatus: "unpaid",
    createdAt: new Date(),
  };
  const x = await db.collection("bookings").insertOne(doc);
  res.status(201).json({ message: "Request sent", bookingId: x.insertedId });
});

// Customer: own bookings only (email always comes from the verified user, never from the URL)
r.get("/my", verifyToken, verifyCustomer, async (req, res) => {
  res.json(await getDB().collection("bookings").find({ customerEmail: req.user.email }).sort({ createdAt: -1 }).toArray());
});

r.patch("/:id/cancel", verifyToken, verifyCustomer, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ message: "Booking not found" });
  const x = await getDB()
    .collection("bookings")
    .updateOne({ _id: new ObjectId(req.params.id), customerEmail: req.user.email, status: "requested" }, { $set: { status: "cancelled" } });
  x.modifiedCount ? res.json({ message: "Booking cancelled" }) : res.status(409).json({ message: "Only a requested job can be cancelled" });
});

// Technician: own jobs only
r.get("/technician", verifyToken, verifyTechnician, async (req, res) => {
  const q = { technicianEmail: req.user.email };
  if (req.query.status) q.status = String(req.query.status);
  res.json(await getDB().collection("bookings").find(q).sort({ createdAt: -1 }).toArray());
});

r.patch("/:id/status", verifyToken, verifyTechnician, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ message: "Booking not found" });
  const db = getDB();
  const b = await db.collection("bookings").findOne({ _id: new ObjectId(req.params.id), technicianEmail: req.user.email });
  if (!b) return res.status(404).json({ message: "Booking not found" });
  const { status, finalAmount } = req.body;
  if (!NEXT[b.status]?.includes(status)) return res.status(409).json({ message: `Cannot change status from '${b.status}' to '${status}'` });
  const set = { status };
  if (status === "completed") {
    const amount = Number(finalAmount);

if (!Number.isFinite(amount) || amount <= 0) {
  return res.status(400).json({
    message: "Final amount must be a valid number greater than 0",
  });
}
    set.finalAmount = amount;
  }
  // filter by the old status too, so two quick clicks cannot skip a step
  const x = await db.collection("bookings").updateOne({ _id: b._id, status: b.status }, { $set: set });
  x.modifiedCount ? res.json({ message: `Job marked as ${status}` }) : res.status(409).json({ message: "Job status has changed, refresh the page" });
});

export default r;
