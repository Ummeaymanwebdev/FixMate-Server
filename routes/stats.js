import { Router } from "express";
import { getDB } from "../config/db.js";
import { verifyToken } from "../middleware/auth.js";

const r = Router();

// Overview numbers + chart data for every dashboard (depends on the role)
r.get("/overview", verifyToken, async (req, res) => {
  const db = getDB();
  const { role, email } = req.user;
  const sum = async (match) =>
    (await db.collection("payments").aggregate([{ $match: match }, { $group: { _id: null, t: { $sum: "$amount" } } }]).toArray())[0]?.t || 0;
  const countBy = async (match) =>
    (await db.collection("bookings").aggregate([{ $match: match }, { $group: { _id: "$status", count: { $sum: 1 } } }]).toArray()).map((x) => ({
      status: x._id,
      count: x.count,
    }));
  const get = (rows, s) => rows.find((x) => x.status === s)?.count || 0;

  if (role === "customer") {
    const statusCounts = await countBy({ customerEmail: email });
    return res.json({
      role,
      total: statusCounts.reduce((a, x) => a + x.count, 0),
      active: get(statusCounts, "requested") + get(statusCounts, "accepted") + get(statusCounts, "in-progress"),
      completed: get(statusCounts, "completed"),
      spent: await sum({ customerEmail: email }),
      statusCounts,
    });
  }
  if (role === "technician") {
    const statusCounts = await countBy({ technicianEmail: email });
    return res.json({
      role,
      totalServices: await db.collection("services").countDocuments({ technicianEmail: email }),
      approved: await db.collection("services").countDocuments({ technicianEmail: email, approvalStatus: "approved" }),
      pendingRequests: get(statusCounts, "requested"),
      earned: await sum({ technicianEmail: email }),
      statusCounts,
    });
  }
    if (role !== "admin") {
    return res.status(403).json({ message: "Access denied" });
  }
  const categories = await db.collection("services").aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]).toArray();
  res.json({
    role,
    totalUsers: await db.collection("user").countDocuments({}),
    totalTechnicians: await db.collection("user").countDocuments({ role: "technician" }),
    pendingServices: await db.collection("services").countDocuments({ approvalStatus: "pending" }),
    revenue: await sum({}),
    statusCounts: await countBy({}),
    categoryCounts: categories.map((c) => ({ category: c._id, count: c.count })),
  });
});
export default r;
