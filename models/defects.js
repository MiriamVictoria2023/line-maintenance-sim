import db from "./db.js";

const defectsModel = {
  create({ aircraft_id, title, description, severity, created_by }) {
    const info = db.prepare(`
      INSERT INTO defects (aircraft_id, title, description, severity, status, created_by, updated_at) 
      VALUES (?, ?, ?, ?, 'OPEN', ?, datetime('now'))
    `).run(aircraft_id, title, description, severity, created_by);
    if (severity === 'AOG' || severity === 'HIGH') {
      db.prepare("UPDATE aircraft SET status = 'AOG' WHERE id = ?").run(aircraft_id);
    } else {
      db.prepare("UPDATE aircraft SET status = 'UNDER_MAINTENANCE' WHERE id = ?").run(aircraft_id);
    }
    return info;
  },
  list({ status, severity }) {
    let sql = `SELECT d.*, a.tail_number, a.type, a.airline 
               FROM defects d JOIN aircraft a ON a.id = d.aircraft_id`;
    const where = [];
    const params = [];
    if (status) { where.push("d.status = ?"); params.push(status); }
    if (severity) { where.push("d.severity = ?"); params.push(severity); }
    if (where.length) sql += " WHERE " + where.join(" AND ");
    sql += " ORDER BY d.created_at DESC";
    return db.prepare(sql).all(...params);
  },
  findById(id) {
    return db.prepare(`SELECT d.*, a.tail_number FROM defects d JOIN aircraft a ON a.id = d.aircraft_id WHERE d.id = ?`).get(id);
  },
  updateStatus(id, status, approved_by=null) {
    const info = db.prepare("UPDATE defects SET status = ?, approved_by = COALESCE(?, approved_by), updated_at = datetime('now') WHERE id = ?")
      .run(status, approved_by, id);

    if (status === 'CLOSED') {
      const def = db.prepare("SELECT aircraft_id FROM defects WHERE id = ?").get(id);
      const openCount = db.prepare("SELECT COUNT(*) as c FROM defects WHERE aircraft_id = ? AND status != 'CLOSED' AND status != 'DEFERRED'").get(def.aircraft_id).c;
      if (openCount === 0) {
        db.prepare("UPDATE aircraft SET status = 'RELEASED' WHERE id = ?").run(def.aircraft_id);
      }
    }
    return info;
  },
  metrics() {
    const closed = db.prepare("SELECT COUNT(*) as c FROM defects WHERE status = 'CLOSED'").get().c;
    const open = db.prepare("SELECT COUNT(*) as c FROM defects WHERE status != 'CLOSED' AND status != 'DEFERRED'").get().c;
    const critical = db.prepare("SELECT COUNT(*) as c FROM defects WHERE severity IN ('HIGH','AOG') AND (status != 'CLOSED' AND status != 'DEFERRED')").get().c;
    return { closed, open, critical };
  }
};

export default defectsModel;
