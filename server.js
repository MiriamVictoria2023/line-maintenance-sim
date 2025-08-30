import express from "express";
import path from "path";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import cors from "cors";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import jwt from "jsonwebtoken";

import db from "./models/db.js";
import userModel from "./models/userModel.js";
import aircraftModel from "./models/aircraft.js";
import defectsModel from "./models/defects.js";
import maintenanceModel from "./models/maintenance.js";

import authRoutes from "./routes/auth.js";
import aircraftRoutes from "./routes/aircraftRoutes.js";
import defectRoutes from "./routes/defectRoutes.js";
import maintenanceRoutes from "./routes/maintenanceRoutes.js";



dotenv.config();

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Security & Hardening
app.use(helmet());
app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));
app.use(morgan("combined"));

// CORS
const corsOrigin = process.env.CORS_ORIGIN || undefined;
app.use(cors(corsOrigin ? { origin: corsOrigin } : {}));

// Rate limit
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false
});
app.use(limiter);

// Static
app.use(express.static(path.join(__dirname, "public")));

// DB schema
db.prepare(`PRAGMA foreign_keys = ON;`).run();
db.prepare(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('Intern','Engineer','Supervisor','Admin')),
    created_at TEXT DEFAULT (datetime('now'))
  );
`).run();

db.prepare(`
  CREATE TABLE IF NOT EXISTS aircraft (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tail_number TEXT UNIQUE NOT NULL,
    type TEXT NOT NULL,
    airline TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('AVAILABLE','ARRIVED','UNDER_MAINTENANCE','RELEASED','AOG')) DEFAULT 'AVAILABLE',
    created_at TEXT DEFAULT (datetime('now'))
  );
`).run();

db.prepare(`
  CREATE TABLE IF NOT EXISTS defects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    aircraft_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    severity TEXT NOT NULL CHECK(severity IN ('LOW','MEDIUM','HIGH','AOG')),
    severity_class TEXT GENERATED ALWAYS AS (
      CASE severity 
        WHEN 'LOW' THEN 'Minor' 
        WHEN 'MEDIUM' THEN 'Major' 
        WHEN 'HIGH' THEN 'Critical' 
        WHEN 'AOG' THEN 'Critical' 
      END
    ) VIRTUAL,
    status TEXT NOT NULL CHECK(status IN ('OPEN','IN_ANALYSIS','PLANNED','IN_PROGRESS','CLOSED','DEFERRED')) DEFAULT 'OPEN',
    created_by INTEGER NOT NULL,
    approved_by INTEGER,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (aircraft_id) REFERENCES aircraft(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL
  );
`).run();

db.prepare(`
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    defect_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    assigned_to INTEGER,
    notes TEXT,
    status TEXT NOT NULL CHECK(status IN ('PLANNED','IN_PROGRESS','DONE')) DEFAULT 'PLANNED',
    action_taken TEXT,
    performed_by INTEGER,
    performed_at TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (defect_id) REFERENCES defects(id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (performed_by) REFERENCES users(id) ON DELETE SET NULL
  );
`).run();

// Seed users & aircraft
import bcrypt from "bcryptjs";
const ucount = db.prepare("SELECT COUNT(*) as c FROM users").get().c;
if (ucount === 0) {
  const hash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || "Admin@123", 12);
  db.prepare("INSERT INTO users (username, password_hash, role) VALUES (?,?,?)").run("admin", hash, "Admin");
  db.prepare("INSERT INTO users (username, password_hash, role) VALUES (?,?,?)").run("eng1", bcrypt.hashSync("Engineer@123", 12), "Engineer");
  db.prepare("INSERT INTO users (username, password_hash, role) VALUES (?,?,?)").run("sup1", bcrypt.hashSync("Supervisor@123", 12), "Supervisor");
  db.prepare("INSERT INTO users (username, password_hash, role) VALUES (?,?,?)").run("intern1", bcrypt.hashSync("Intern@123", 12), "Intern");
}
const acount = db.prepare("SELECT COUNT(*) as c FROM aircraft").get().c;
if (acount === 0) {
  const stmt = db.prepare("INSERT INTO aircraft (tail_number, type, airline, status) VALUES (?,?,?,?)");
  stmt.run("VT-ABC", "A320", "Indigo", "AVAILABLE");
  stmt.run("VT-XYZ", "B737", "SpiceJet", "AVAILABLE");
}

// JWT middleware
function requireAuth(req, res, next) {
  const hdr = req.headers.authorization || "";
  const token = hdr.startsWith("Bearer ") ? hdr.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing token" });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || "dev-secret");
    req.user = payload;
    next();
  } catch (e) {
    return res.status(401).json({ error: "Invalid token" });
  }
}

app.use((req, res, next) => {
  req.ctx = { db, models: { userModel, aircraftModel, defectsModel, maintenanceModel } };
  next();
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/aircraft", requireAuth, aircraftRoutes);
app.use("/api/defects", requireAuth, defectRoutes);
app.use("/api/maintenance", requireAuth, maintenanceRoutes);


// Health
app.get("/api/health", (_req, res) => res.json({ ok: true }));

// SPA fallback
app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Line Maintenance Simulation running at http://localhost:${PORT}`);
});
