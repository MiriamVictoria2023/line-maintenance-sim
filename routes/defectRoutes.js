import express from "express";
import { body, param, query, validationResult } from "express-validator";

const router = express.Router();

function requireAny(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    if (!roles.includes(req.user.role) && req.user.role !== "Admin") return res.status(403).json({ error: "Forbidden" });
    next();
  };
}

router.get("/",
  query("status").optional().isIn(["OPEN","IN_ANALYSIS","PLANNED","IN_PROGRESS","CLOSED","DEFERRED"]),
  query("severity").optional().isIn(["LOW","MEDIUM","HIGH","AOG"]),
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { status, severity } = req.query;
    res.json(req.ctx.models.defectsModel.list({ status, severity }));
  }
);

router.get("/metrics", (req, res) => {
  res.json(req.ctx.models.defectsModel.metrics());
});

router.post("/",
  requireAny("Engineer","Supervisor"),
  body("aircraft_id").isInt(),
  body("title").trim().isLength({ min: 3 }),
  body("description").optional().isString(),
  body("severity").isIn(["LOW","MEDIUM","HIGH","AOG"]),
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const payload = { ...req.body, created_by: req.user.id };
    const info = req.ctx.models.defectsModel.create(payload);
    res.status(201).json({ id: info.lastInsertRowid });
  }
);

router.patch("/:id/status",
  requireAny("Engineer","Supervisor"),
  param("id").isInt(),
  body("status").isIn(["OPEN","IN_ANALYSIS","PLANNED","IN_PROGRESS","CLOSED","DEFERRED"]),
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { id } = req.params;
    const { status } = req.body;
    const info = req.ctx.models.defectsModel.updateStatus(+id, status);
    res.json({ changes: info.changes });
  }
);

router.post("/:id/approve-close",
  requireAny("Supervisor"),
  param("id").isInt(),
  (req, res) => {
    const { id } = req.params;
    const info = req.ctx.models.defectsModel.updateStatus(+id, "CLOSED", req.user.id);
    res.json({ changes: info.changes });
  }
);

export default router;
