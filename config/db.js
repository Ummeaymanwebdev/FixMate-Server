
import { MongoClient } from "mongodb";

let db;

export async function connectDB() {
  if (db) return db;

  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is missing from environment variables");
  }

  const client = new MongoClient(uri);

  await client.connect();

  db = client.db(process.env.DB_NAME || "fixmate");

  await Promise.all([
    db.collection("services").createIndex({
      approvalStatus: 1,
      isAvailable: 1,
      createdAt: -1,
    }),
    db.collection("bookings").createIndex({ customerEmail: 1 }),
    db.collection("bookings").createIndex({ technicianEmail: 1 }),
    db.collection("payments").createIndex(
      { bookingId: 1 },
      { unique: true }
    ),
    db.collection("payments").createIndex(
      { stripeSessionId: 1 },
      { unique: true }
    ),
  ]);

  console.log("MongoDB connected");

  return db;
}

export function getDB() {
  if (!db) {
    throw new Error("DB not connected. Call connectDB() first.");
  }

  return db;
}
