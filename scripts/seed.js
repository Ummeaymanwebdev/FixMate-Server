import "dotenv/config";
import { connectDB } from "../config/db.js";

// Creates the demo logins through BetterAuth (so passwords are hashed properly),
// promotes the admin, and inserts approved demo services.
// The CLIENT must be running (npm run dev in fixmate-client) before you run this.
const CLIENT = (process.env.SEED_CLIENT_URL || process.env.CLIENT_URL || "http://localhost:3000").split(",")[0].trim();

const USERS = [
  { name: "Admin", email: "admin@fixmate.com", password: "Admin123", role: "customer", makeAdmin: true },
  { name: "Rafiq Ahmed", email: "rafiq@fixmate.com", password: "Tech1234", role: "technician", area: "Dhanmondi, Dhaka" },
  { name: "Imran Hossain", email: "imran@fixmate.com", password: "Tech1234", role: "technician", area: "Uttara, Dhaka" },
  { name: "Nusrat Jahan", email: "nusrat@fixmate.com", password: "Cust1234", role: "customer" },
  { name: "Tanvir Rahman", email: "tanvir@fixmate.com", password: "Cust1234", role: "customer" },
];

const db = await connectDB();

for (const u of USERS) {
  const exists = await db.collection("user").findOne({ email: u.email });
  if (!exists) {
    let res;
    try {
      res = await fetch(`${CLIENT}/api/auth/sign-up/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: CLIENT },
        body: JSON.stringify({ name: u.name, email: u.email, password: u.password, role: u.role }),
      });
    } catch {
      console.error(`Cannot reach the client at ${CLIENT}. Start the client first (npm run dev), then run the seed again.`);
      process.exit(1);
    }
    if (!res.ok) {
      console.error(`Could not create ${u.email}:`, await res.text());
      process.exit(1);
    }
    console.log("created", u.email);
  } else console.log("exists ", u.email);
  const set = { role: u.makeAdmin ? "admin" : u.role };
  if (u.area) {
    set.area = u.area;
    set.bio = "Experienced repair technician with 5+ years of hands-on work.";
  }
  await db.collection("user").updateOne({ email: u.email }, { $set: set });
}

const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;
const R = ["rafiq@fixmate.com", "Rafiq Ahmed", "Dhanmondi, Dhaka"];
const I = ["imran@fixmate.com", "Imran Hossain", "Uttara, Dhaka"];
const items = [
  ["Smartphone Screen Replacement", "Smartphone", 45, "Shop Drop-off", R, "photo-1511707171634-5f897ff02aa9", "1-2 hours"],
  ["Phone Battery Replacement", "Smartphone", 25, "Shop Drop-off", R, "photo-1592750475338-74b7b21085ab", "1 hour"],
  ["Laptop Servicing & Cleaning", "Laptop & PC", 30, "Shop Drop-off", R, "photo-1496181133206-80ce9b88a853", "2-3 hours"],
  ["Desktop PC Repair", "Laptop & PC", 35, "Home Visit", R, "photo-1587202372775-e229f172b9d7", "2-4 hours"],
  ["TV Repair", "TV", 40, "Shop Drop-off", R, "photo-1593359677879-a4bb92f829d1", "1-3 days"],
  ["Electrical Wiring Check", "Electrical", 20, "Home Visit", R, "photo-1621905251189-08b45d6a269e", "1-2 hours"],
  ["AC Service & Maintenance", "AC", 35, "Home Visit", I, "photo-1631545806609-7c7b7c9b4c14", "2-3 hours"],
  ["AC Installation", "AC", 60, "Home Visit", I, "photo-1631545806609-7c7b7c9b4c14", "3-4 hours"],
  ["Refrigerator Repair", "Refrigerator", 40, "Home Visit", I, "photo-1571175443880-49e1d25b2bc5", "2-3 hours"],
  ["Washing Machine Repair", "Washing Machine", 38, "Home Visit", I, "photo-1626806787461-102c1bfaaea1", "2-3 hours"],
  ["Microwave Oven Repair", "Electrical", 22, "Shop Drop-off", I, "photo-1585659722983-3a675dabf23d", "1-2 days"],
  ["Smart TV Setup", "TV", 18, "Home Visit", I, "photo-1593359677879-a4bb92f829d1", "1 hour"],
];
const now = new Date();
for (const [title, category, basePrice, serviceMode, [technicianEmail, technicianName, serviceArea], image, estimatedDuration] of items) {
  await db.collection("services").updateOne(
    { title, technicianEmail },
    {
      $set: {
        title, category, basePrice, serviceMode, technicianEmail, technicianName, serviceArea, estimatedDuration,
        image: img(image),
        description: `Professional ${title.toLowerCase()} by an experienced technician with clear pricing and a quality guarantee.`,
        approvalStatus: "approved",
        isAvailable: true,
      },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true }
  );
}

// ---- demo bookings in every status (+ one paid job with its payment) ----
const svcByTitle = async (title) => db.collection("services").findOne({ title });
const usr = async (email) => db.collection("user").findOne({ email });
const day = (n) => new Date(Date.now() + n * 864e5);
const jobs = [
  // [service title, customer email, status, paymentStatus, finalAmount, preferred day offset, problem]
  ["Smartphone Screen Replacement", "nusrat@fixmate.com", "requested", "unpaid", null, 2, "The screen is cracked after a fall and the touch is not responding in the lower half."],
  ["Laptop Servicing & Cleaning", "tanvir@fixmate.com", "accepted", "unpaid", null, 3, "Laptop gets very hot and the fan is making a loud noise after 10 minutes of use."],
  ["AC Service & Maintenance", "nusrat@fixmate.com", "in-progress", "unpaid", null, 1, "Split AC is not cooling properly and there is water dripping from the indoor unit."],
  ["Refrigerator Repair", "tanvir@fixmate.com", "completed", "unpaid", 45, -2, "Fridge compartment is not cooling and the freezer makes a clicking sound every few minutes."],
  ["Washing Machine Repair", "nusrat@fixmate.com", "completed", "paid", 40, -6, "Washing machine stops in the middle of the cycle and shows an error code on the display."],
  ["TV Repair", "tanvir@fixmate.com", "rejected", "unpaid", null, -4, "TV screen shows vertical lines and then goes black after a few minutes of watching."],
  ["Desktop PC Repair", "nusrat@fixmate.com", "cancelled", "unpaid", null, -1, "Desktop does not boot and the power light turns on but there is no display at all."],
];
for (const [title, email, status, paymentStatus, finalAmount, off, problem] of jobs) {
  const sv = await svcByTitle(title);
  const cu = await usr(email);
  if (!sv || !cu) continue;
  const doc = {
    serviceId: String(sv._id), serviceTitle: sv.title, serviceImage: sv.image, category: sv.category, basePrice: sv.basePrice,
    technicianName: sv.technicianName, technicianEmail: sv.technicianEmail,
    customerName: cu.name, customerEmail: email, customerPhone: "01711000000", address: "House 12, Road 5, Dhaka",
    preferredDate: day(off), problemDescription: problem, status, finalAmount: finalAmount ?? sv.basePrice, paymentStatus,
  };
  await db.collection("bookings").updateOne(
    { serviceId: doc.serviceId, customerEmail: email, status },
    { $set: doc, $setOnInsert: { createdAt: day(off - 2) } },
    { upsert: true }
  );
  if (paymentStatus === "paid") {
    const b = await db.collection("bookings").findOne({ serviceId: doc.serviceId, customerEmail: email, status });
    await db.collection("payments").updateOne(
      { bookingId: String(b._id) },
      {
        $setOnInsert: {
          bookingId: String(b._id), serviceTitle: doc.serviceTitle, customerName: doc.customerName, customerEmail: email,
          technicianName: doc.technicianName, technicianEmail: doc.technicianEmail, amount: doc.finalAmount, currency: "usd",
          transactionId: "pi_seed_demo_001", stripeSessionId: "cs_test_seed_demo_001", paymentStatus: "paid", paidAt: day(-5),
        },
      },
      { upsert: true }
    );
  }
}
console.log(`Seed complete: ${USERS.length} users and ${items.length} approved services, ${jobs.length} demo bookings`);
process.exit(0);
