import express from "express";
import { body, param, validationResult } from "express-validator";

const router = express.Router();

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || (req.user.role !== role && req.user.role !== "Admin")) return res.status(403).json({ error: "Forbidden" });
    next();
  };
}

router.get("/", (req, res) => {
  res.json(req.ctx.models.aircraftModel.list());
});

router.post(
  "/",
  requireRole("Supervisor"),
  body("tail_number").trim().notEmpty(),
  body("type").trim().notEmpty(),
  body("airline").trim().notEmpty(),
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const info = req.ctx.models.aircraftModel.create(req.body);
    res.status(201).json({ id: info.lastInsertRowid });
  }
);

router.patch(
  "/:id/status",
  requireRole("Supervisor"),
  param("id").isInt(),
  body("status").isIn(["AVAILABLE","ARRIVED","UNDER_MAINTENANCE","RELEASED","AOG"]),
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const info = req.ctx.models.aircraftModel.updateStatus(+req.params.id, req.body.status);
    res.json({ changes: info.changes });
  }
);

export default router;
