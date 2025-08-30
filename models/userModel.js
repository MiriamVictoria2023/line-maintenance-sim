import db from "./db.js";

const userModel = {
  findByUsername(username) {
    return db.prepare("SELECT * FROM users WHERE username = ?").get(username);
  },
  create({ username, password_hash, role }) {
    return db.prepare("INSERT INTO users (username, password_hash, role) VALUES (?,?,?)").run(username, password_hash, role);
  },
  list() {
    return db.prepare("SELECT id, username, role, created_at FROM users ORDER BY id").all();
  },
  updateRole(id, role) {
    return db.prepare("UPDATE users SET role = ? WHERE id = ?").run(role, id);
  },
  remove(id) {
    return db.prepare("DELETE FROM users WHERE id = ?").run(id);
  }
};

export default userModel;
