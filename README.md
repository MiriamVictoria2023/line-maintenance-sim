# Line Maintenance Workflow Simulation

Secure, end-to-end simulation with Node.js/Express + SQLite.

## Quick Start
```bash
npm install
# Optional secrets
echo "JWT_SECRET=change-me
ADMIN_PASSWORD=Admin@123
CORS_ORIGIN=http://localhost:3000" > .env
npm start
# Open http://localhost:3000
```

### Demo users
- admin / Admin@123
- eng1 / Engineer@123
- sup1 / Supervisor@123
- intern1 / Intern@123
```
Workflow:
Aircraft: AVAILABLE → ARRIVED → UNDER_MAINTENANCE → RELEASED (+ AOG)
Defects: LOW/MEDIUM/HIGH/AOG; AOG/HIGH set aircraft to AOG
Defect status: OPEN → IN_ANALYSIS → PLANNED → IN_PROGRESS → CLOSED/DEFERRED
Tasks: when all DONE → defect CLOSED; aircraft RELEASED if no open defects
```
