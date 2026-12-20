import { Router } from "express";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import { verifyToken, verifyTechnician } from "../middleware/auth.js";

const r = Router();
const CATEGORIES = ["Smartphone", "Laptop & PC", "AC", "Refrigerator", "TV", "Washing Machine", "Electrical"];
const MODES = ["Home Visit", "Shop Drop-off"];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const str = (v) => (typeof v === "string" ? v.trim() : "");


function parseService(b = {}) {
  const body = b && typeof b === "object" ? b : {};

  const data = {
    title: str(body.title),
    category: str(body.category),
    description: str(body.description),
    image: str(body.image),
    basePrice: Number(body.basePrice),
    estimatedDuration: str(body.estimatedDuration),
    serviceMode: str(body.serviceMode),
    serviceArea: str(body.serviceArea),
  };

  let error = null;

  if (data.title.length < 3) error = "Title is required (min 3 characters)";
  else if (!CATEGORIES.includes(data.category)) error = "Invalid category";
  else if (data.description.length < 10) error = "Description is too short (min 10 characters)";
  else if (!data.image) error = "Service image is required";
  else if (!Number.isFinite(data.basePrice) || data.basePrice <= 0)
    error = "Base price must be a positive number";
  else if (!data.estimatedDuration) error = "Estimated duration is required";
  else if (!MODES.includes(data.serviceMode)) error = "Invalid service mode";
  else if (!data.serviceArea) error = "Service area is required";

  return { data, error };
}



r.get("/", async (req, res) => {
  const { search = "", category = "", mode = "", sort = "newest" } = req.query;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(24, Math.max(1, parseInt(req.query.limit) || 9));
  const q = { approvalStatus: "approved", isAvailable: true };
  if (category) q.category = String(category);
  if (mode) q.serviceMode = String(mode);
  if (String(search).trim()) {
    const rx = new RegExp(esc(String(search).trim()), "i");
    q.$or = [{ title: rx }, { category: rx }];
  }
  const order = { low: { basePrice: 1 }, high: { basePrice: -1 }, newest: { createdAt: -1 } }[sort] || { createdAt: -1 };
  const col = getDB().collection("services");
  const [services, total] = await Promise.all([
    col.find(q).sort(order).skip((page - 1) * limit).limit(limit).toArray(),
    col.countDocuments(q),
  ]);
  res.json({ services, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

// Technician: own services (must be before /:id)
r.get("/mine", verifyToken, verifyTechnician, async (req, res) => {
  res.json(await getDB().collection("services").find({ technicianEmail: req.user.email }).sort({ createdAt: -1 }).toArray());
});

r.get("/:id", async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ message: "Service not found" });
  const db = getDB();
  const s = await db.collection("services").findOne({ _id: new ObjectId(req.params.id), approvalStatus: "approved", isAvailable: true });
  if (!s) return res.status(404).json({ message: "Service not found" });
  const t = await db.collection("user").findOne({ email: s.technicianEmail });
  res.json({ ...s, technician: t ? { name: t.name, image: t.image || "", area: t.area || "", bio: t.bio || "" } : null });
});

r.post("/", verifyToken, verifyTechnician, async (req, res) => {
  const { data, error } = parseService(req.body);
  if (error) return res.status(400).json({ message: error });
  const doc = {
    ...data,
    technicianName: req.user.name,
    technicianEmail: req.user.email,
    approvalStatus: "pending",
    isAvailable: true,
    createdAt: new Date(),
  };
  const x = await getDB().collection("services").insertOne(doc);
  res.status(201).json({ ...doc, _id: x.insertedId });
});

r.patch("/:id", verifyToken, verifyTechnician, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ message: "Service not found" });
  const { data, error } = parseService(req.body);
  if (error) return res.status(400).json({ message: error });
  // editing sends the service back to admin approval
  const x = await getDB()
    .collection("services")
    .updateOne({ _id: new ObjectId(req.params.id), technicianEmail: req.user.email }, { $set: { ...data, approvalStatus: "pending" } });
  x.matchedCount ? res.json({ message: "Updated, waiting for admin approval" }) : res.status(404).json({ message: "Service not found" });
});


r.patch("/:id/availability", verifyToken, verifyTechnician, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ message: "Service not found" });
  }

  if (typeof req.body?.isAvailable !== "boolean") {
    return res.status(400).json({
      message: "isAvailable must be true or false",
    });
  }

  const x = await getDB()
    .collection("services")
    .updateOne(
      {
        _id: new ObjectId(req.params.id),
        technicianEmail: req.user.email,
      },
      {
        $set: {
          isAvailable: req.body.isAvailable,
          updatedAt: new Date(),
        },
      }
    );

  return x.matchedCount
    ? res.json({ message: "Availability updated" })
    : res.status(404).json({ message: "Service not found" });
});


r.delete("/:id", verifyToken, verifyTechnician, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ message: "Service not found" });
  const x = await getDB().collection("services").deleteOne({ _id: new ObjectId(req.params.id), technicianEmail: req.user.email });
  x.deletedCount ? res.json({ message: "Service deleted" }) : res.status(404).json({ message: "Service not found" });
});

export default r;
