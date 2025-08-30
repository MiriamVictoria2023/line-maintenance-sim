import db from "./db.js";

const aircraftModel = {
  list() {
    return db.prepare("SELECT * FROM aircraft ORDER BY tail_number").all();
  },
  create({ tail_number, type, airline }) {
    return db.prepare("INSERT INTO aircraft (tail_number, type, airline, status) VALUES (?,?,?, 'AVAILABLE')").run(tail_number, type, airline);
  },
  updateStatus(id, status) {
    return db.prepare("UPDATE aircraft SET status = ? WHERE id = ?").run(status, id);
  },
  setAOG(id) {
    return db.prepare("UPDATE aircraft SET status = 'AOG' WHERE id = ?").run(id);
  },
  findById(id) {
    return db.prepare("SELECT * FROM aircraft WHERE id = ?").get(id);
  }
};

export default aircraftModel;
