import { Router } from "express";
import Stripe from "stripe";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import { verifyToken, verifyCustomer } from "../middleware/auth.js";

const r = Router();
const stripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is missing from environment variables");
  }

  return new Stripe(process.env.STRIPE_SECRET_KEY);
};
const clientUrl = () => (process.env.CLIENT_URL || "http://localhost:3000").split(",")[0].trim();

// Idempotent: unique indexes on payments guarantee a payment is saved only once,
// even when the verify endpoint and the webhook both run.
async function savePayment(session) {
  if (session.payment_status !== "paid") return null;
  const bookingId = session.metadata?.bookingId;
  if (!ObjectId.isValid(bookingId)) return null;
  const db = getDB();
  const existing = await db.collection("payments").findOne({ stripeSessionId: session.id });
  if (existing) return existing;
  const b = await db.collection("bookings").findOne({ _id: new ObjectId(bookingId) });
  if (!b) return null;
  const doc = {
    bookingId,
    serviceTitle: b.serviceTitle,
    customerName: b.customerName,
    customerEmail: b.customerEmail,
    technicianName: b.technicianName,
    technicianEmail: b.technicianEmail,
    amount: session.amount_total / 100,
    currency: "usd",
    transactionId: String(session.payment_intent),
    stripeSessionId: session.id,
    paymentStatus: "paid",
    paidAt: new Date(),
  };
  try {
    await db.collection("payments").insertOne(doc);
  } catch (e) {
    if (e.code === 11000) return await db.collection("payments").findOne({ bookingId });
    throw e;
  }
  await db.collection("bookings").updateOne({ _id: b._id }, { $set: { paymentStatus: "paid" } });
  return doc;
}

// Payment gate: only completed + unpaid + owned by the logged-in customer
r.post("/create-checkout-session", verifyToken, verifyCustomer, async (req, res) => {
  const { bookingId } = req.body || {};
  if (!ObjectId.isValid(bookingId)) return res.status(400).json({ message: "Invalid booking" });
  const b = await getDB().collection("bookings").findOne({ _id: new ObjectId(bookingId), customerEmail: req.user.email });
  if (!b) return res.status(404).json({ message: "Booking not found" });
  if (b.status !== "completed" || b.paymentStatus !== "unpaid")
    return res.status(409).json({ message: "Only completed and unpaid jobs can be paid" });
  if (!Number.isFinite(b.finalAmount) || b.finalAmount <= 0) {
  return res.status(400).json({
    message: "Invalid payment amount",
  });
}
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    customer_email: req.user.email,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: Math.round(b.finalAmount * 100), // the amount always comes from the DB
          product_data: { name: b.serviceTitle, description: `Technician: ${b.technicianName}` },
        },
      },
    ],
    metadata: { bookingId: String(b._id), customerEmail: req.user.email },
    success_url: `${clientUrl()}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientUrl()}/payment/cancel`,
  });
  res.json({ url: session.url });
});

r.get("/verify", verifyToken, verifyCustomer, async (req, res) => {
  const id = String(req.query.session_id || "");
  if (!id) return res.status(400).json({ message: "session_id is required" });
  const session = await stripe().checkout.sessions.retrieve(id);
  if (session.metadata?.customerEmail !== req.user.email) return res.status(403).json({ message: "Forbidden" });
  if (session.payment_status !== "paid") return res.status(400).json({ message: "Payment not completed" });
  const p = await savePayment(session);
  if (!p) return res.status(404).json({ message: "Booking not found" });
  res.json({ message: "Payment verified", amount: p.amount, transactionId: p.transactionId });
});

r.get("/my", verifyToken, verifyCustomer, async (req, res) => {
  res.json(await getDB().collection("payments").find({ customerEmail: req.user.email }).sort({ paidAt: -1 }).toArray());
});

// Stripe webhook (raw body, signature checked)
r.post("/webhook", async (req, res) => {
  if (!process.env.STRIPE_WEBHOOK_SECRET) return res.status(503).send("Webhook secret not configured");
  let event;
  try {
    event = stripe().webhooks.constructEvent(req.body, req.headers["stripe-signature"], process.env.STRIPE_WEBHOOK_SECRET);
  } catch (e) {
    return res.status(400).send(`Webhook Error: ${e.message}`);
  }
  if (event.type === "checkout.session.completed") await savePayment(event.data.object);
  res.json({ received: true });
});

export default r;
