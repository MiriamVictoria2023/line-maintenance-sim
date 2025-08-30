import db from "./db.js";

const maintenanceModel = {
  addTask({ defect_id, title, assigned_to, notes }) {
    return db.prepare(`
      INSERT INTO tasks (defect_id, title, assigned_to, notes, status)
      VALUES (?,?,?,?, 'PLANNED')
    `).run(defect_id, title, assigned_to || null, notes || null);
  },
  listTasks(defect_id) {
    return db.prepare(`SELECT t.*, u.username as assigned_to_name
                       FROM tasks t LEFT JOIN users u ON u.id = t.assigned_to
                       WHERE defect_id = ? ORDER BY t.id`).all(defect_id);
  },
  updateTask({ id, status, action_taken, performed_by }) {
    const info = db.prepare(`
      UPDATE tasks SET 
        status = COALESCE(?, status),
        action_taken = COALESCE(?, action_taken),
        performed_by = COALESCE(?, performed_by),
        performed_at = CASE WHEN ? IS NOT NULL THEN datetime('now') ELSE performed_at END,
        updated_at = datetime('now')
      WHERE id = ?
    `).run(status || null, action_taken || null, performed_by || null, performed_by || null, id);

    const defect = db.prepare("SELECT defect_id FROM tasks WHERE id = ?").get(id);
    if (defect) {
      const counts = db.prepare("SELECT SUM(CASE WHEN status='DONE' THEN 1 ELSE 0 END) as done, COUNT(*) as total FROM tasks WHERE defect_id = ?").get(defect.defect_id);
      if (counts.total > 0 && counts.done === counts.total) {
        db.prepare("UPDATE defects SET status = 'CLOSED', updated_at = datetime('now') WHERE id = ?").run(defect.defect_id);
        const ac = db.prepare("SELECT aircraft_id FROM defects WHERE id = ?").get(defect.defect_id);
        const openCount = db.prepare("SELECT COUNT(*) as c FROM defects WHERE aircraft_id = ? AND status != 'CLOSED' AND status != 'DEFERRED'").get(ac.aircraft_id).c;
        if (openCount === 0) {
          db.prepare("UPDATE aircraft SET status = 'RELEASED' WHERE id = ?").run(ac.aircraft_id);
        }
      }
    }
    return info;
  }
};

export default maintenanceModel;
