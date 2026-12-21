import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB } from "./config/db.js";
import services from "./routes/services.js";
import bookings from "./routes/bookings.js";
import admin from "./routes/admin.js";
import payments from "./routes/payments.js";
import users from "./routes/users.js";
import uploads from "./routes/uploads.js";
import stats from "./routes/stats.js";

const app = express();
// FixMate API application configuration
const allowed = (process.env.CLIENT_URL || "http://localhost:3000").split(",").map((s) => s.trim());

app.use(
  cors({
    origin: (origin, cb) => (!origin || allowed.includes(origin) ? cb(null, true) : cb(new Error("Not allowed by CORS"))),
  })
);
// Stripe webhook needs the RAW body, so this must come before express.json()
app.use("/api/payments/webhook", express.raw({ type: "application/json" }));
app.use(express.json({ limit: "8mb" }));

// make sure DB is connected (cached, works on serverless too)
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (e) {
    next(e);
  }
});

app.get("/", (req, res) => res.json({ ok: true, service: "FixMate API" }));
app.get("/api/health", (req, res) => res.json({ ok: true, service: "FixMate API" }));
app.use("/api/services", services);
app.use("/api/bookings", bookings);
app.use("/api/admin", admin);
app.use("/api/payments", payments);
app.use("/api/users", users);
app.use("/api/uploads", uploads);
app.use("/api/stats", stats);

app.use((req, res) => res.status(404).json({ message: "API route not found" }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.status ? err.message : "Internal server error" });
});

if (!process.env.VERCEL) {
  const port = process.env.PORT || 5000;
  const server = app.listen(port, () => console.log(`FixMate API running on http://localhost:${port}`));
  server.on("error", (e) => {
    console.error(e.code === "EADDRINUSE" ? `Port ${port} is already in use. Change PORT in .env` : e);
    process.exit(1);
  });
}
export default app;
