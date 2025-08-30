import express from "express";
import { body, param, validationResult } from "express-validator";

const router = express.Router();

function requireAny(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    if (!roles.includes(req.user.role) && req.user.role !== "Admin") return res.status(403).json({ error: "Forbidden" });
    next();
  };
}

router.post("/tasks",
  requireAny("Engineer","Supervisor"),
  body("defect_id").isInt(),
  body("title").trim().isLength({ min: 3 }),
  body("assigned_to").optional().isInt(),
  body("notes").optional().isString(),
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const info = req.ctx.models.maintenanceModel.addTask(req.body);
    res.status(201).json({ id: info.lastInsertRowid });
  }
);

router.get("/tasks/:defect_id",
  param("defect_id").isInt(),
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    res.json(req.ctx.models.maintenanceModel.listTasks(+req.params.defect_id));
  }
);

router.patch("/tasks/:id",
  requireAny("Engineer","Supervisor"),
  param("id").isInt(),
  body("status").optional().isIn(["PLANNED","IN_PROGRESS","DONE"]),
  body("action_taken").optional().isString(),
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const payload = {
      id: +req.params.id,
      status: req.body.status,
      action_taken: req.body.action_taken,
      performed_by: req.body.status === "DONE" ? req.user.id : null
    };
    const info = req.ctx.models.maintenanceModel.updateTask(payload);
    res.json({ changes: info.changes });
  }
);

export default router;
