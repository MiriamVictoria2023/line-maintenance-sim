import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { body, validationResult } from "express-validator";

const router = express.Router();

router.post(
  "/api/login", (req, res) => {
  console.log("Login request received:", req.body);
  body("username").trim().isLength({ min: 3 }),
  body("password").isLength({ min: 6 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { username, password } = req.body;
    const user = req.ctx.models.userModel.findByUsername(username);
    if (!user) return res.status(401).json({ error: "Invalid credentials" });
    const ok = bcrypt.compareSync(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });

    const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, process.env.JWT_SECRET || "dev-secret", { expiresIn: "8h" });
    res.json({ token, role: user.role, username: user.username });
  }
});



router.post(
  "/register",
  body("username").trim().isLength({ min: 3 }),
  body("password").isLength({ min: 8 }),
  body("role").isIn(["Intern","Engineer","Supervisor","Admin"]),
  (req, res) => {
    const hdr = req.headers.authorization || "";
    const token = hdr.startsWith("Bearer ") ? hdr.slice(7) : null;
    let role = null;
    if (token) {
      try {
        const payload = jwt.verify(token, process.env.JWT_SECRET || "dev-secret");
        role = payload.role;
      } catch {}
    }
    if (role !== "Admin") return res.status(403).json({ error: "Admin only" });

    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { username, password, role: newRole } = req.body;
    const exists = req.ctx.models.userModel.findByUsername(username);
    if (exists) return res.status(409).json({ error: "Username exists" });
    const hash = bcrypt.hashSync(password, 12);
    const info = req.ctx.models.userModel.create({ username, password_hash: hash, role: newRole });
    res.status(201).json({ id: info.lastInsertRowid, username, role: newRole });
  }
);

export default router;
