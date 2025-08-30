const token = localStorage.getItem('token');
if (!token) location.href = '/login.html';

const role = localStorage.getItem('role') || 'Intern';
const username = localStorage.getItem('username') || '';
document.getElementById('userInfo').textContent = `${username} (${role})`;
document.getElementById('logoutBtn').onclick = () => { localStorage.clear(); location.href = '/login.html'; };

const headers = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` };

async function loadMetrics() {
  const res = await fetch('/api/defects/metrics', { headers });
  const m = await res.json();
  document.getElementById('closedCount').textContent = m.closed;
  document.getElementById('openCount').textContent = m.open;
  document.getElementById('criticalCount').textContent = m.critical;
}

async function loadAircraft() {
  const res = await fetch('/api/aircraft', { headers });
  const rows = await res.json();
  const tb = document.querySelector('#aircraftTable tbody');
  tb.innerHTML = '';
  const acSelect = document.getElementById('defectAircraft');
  acSelect.innerHTML = '';
  rows.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.tail_number}</td><td>${r.type}</td><td>${r.airline}</td><td>${r.status}</td>`;
    tb.appendChild(tr);
    const opt = document.createElement('option');
    opt.value = r.id; opt.textContent = `${r.tail_number} (${r.type})`;
    acSelect.appendChild(opt);
  });
}

function sevBadge(s) {
  const map = { LOW: 'badge-low', MEDIUM: 'badge-medium', HIGH: 'badge-high', AOG: 'badge-aog' };
  return `<span class="status-badge ${map[s]||''}">${s}</span>`;
}

let currentDefectId = null;

async function loadDefects() {
  const status = document.getElementById('filterStatus').value;
  const severity = document.getElementById('filterSeverity').value;
  const q = new URLSearchParams();
  if (status) q.set('status', status);
  if (severity) q.set('severity', severity);
  const res = await fetch(`/api/defects?${q.toString()}`, { headers });
  const rows = await res.json();
  const tb = document.querySelector('#defectsTable tbody');
  tb.innerHTML = '';
  rows.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.id}</td><td>${r.tail_number}</td><td>${r.title}</td><td>${sevBadge(r.severity)}</td><td>${r.status}</td>
      <td>
        <button class="action-btn" onclick="selectDefect(${r.id}, '${r.title.replace(/'/g,"&#39;")}')">Tasks</button>
        ${role==='Supervisor'||role==='Admin'?`<button class="action-btn" onclick="approveClose(${r.id})">Approve Close</button>`:''}
      </td>`;
    tb.appendChild(tr);
  });
}

async function selectDefect(id, title) {
  currentDefectId = id;
  document.getElementById('selectedDefect').textContent = `Defect #${id}: ${title}`;
  const res = await fetch(`/api/maintenance/tasks/${id}`, { headers });
  const rows = await res.json();
  const tb = document.querySelector('#tasksTable tbody');
  tb.innerHTML = '';
  rows.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.id}</td><td>${r.title}</td><td>${r.assigned_to_name||'-'}</td><td>${r.status}</td>
      <td>
        ${role==='Engineer'||role==='Supervisor'||role==='Admin'
          ? `<button class="action-btn" onclick="markInProgress(${r.id})">Start</button>
             <button class="action-btn" onclick="markDone(${r.id})">Done</button>`
          : ''}
      </td>`;
    tb.appendChild(tr);
  });
}

async function approveClose(id) {
  const res = await fetch(`/api/defects/${id}/approve-close`, { method:'POST', headers });
  if (res.ok) { await loadDefects(); await loadAircraft(); await loadMetrics(); }
  else alert('Approval failed');
}

async function markInProgress(id) {
  const res = await fetch(`/api/maintenance/tasks/${id}`, { method:'PATCH', headers, body: JSON.stringify({ status:'IN_PROGRESS' }) });
  if (res.ok) selectDefect(currentDefectId, document.getElementById('selectedDefect').textContent);
}

async function markDone(id) {
  const action_taken = prompt('Action taken (e.g. Replaced hydraulic pump)') || '';
  const res = await fetch(`/api/maintenance/tasks/${id}`, { method:'PATCH', headers, body: JSON.stringify({ status:'DONE', action_taken }) });
  if (res.ok) { await selectDefect(currentDefectId, document.getElementById('selectedDefect').textContent); await loadDefects(); await loadAircraft(); await loadMetrics(); }
}

document.getElementById('refreshDefects').onclick = loadDefects;
document.getElementById('filterStatus').onchange = loadDefects;
document.getElementById('filterSeverity').onchange = loadDefects;

document.getElementById('defectForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!(role==='Engineer'||role==='Supervisor'||role==='Admin')) { alert('Only Engineers/Supervisors can create defects'); return; }
  const payload = {
    aircraft_id: +document.getElementById('defectAircraft').value,
    title: document.getElementById('defectTitle').value,
    description: document.getElementById('defectDesc').value,
    severity: document.getElementById('defectSeverity').value
  };
  const res = await fetch('/api/defects', { method:'POST', headers, body: JSON.stringify(payload) });
  if (res.ok) { document.getElementById('defectForm').reset(); await loadDefects(); await loadAircraft(); await loadMetrics(); }
  else alert('Failed to create defect');
});

document.getElementById('taskForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentDefectId) { alert('Select a defect'); return; }
  if (!(role==='Engineer'||role==='Supervisor'||role==='Admin')) { alert('Only Engineers/Supervisors can add tasks'); return; }
  const payload = {
    defect_id: currentDefectId,
    title: document.getElementById('taskTitle').value,
    assigned_to: document.getElementById('taskAssignee').value ? +document.getElementById('taskAssignee').value : undefined,
    notes: document.getElementById('taskNotes').value
  };
  const res = await fetch('/api/maintenance/tasks', { method:'POST', headers, body: JSON.stringify(payload) });
  if (res.ok) { document.getElementById('taskForm').reset(); await selectDefect(currentDefectId, document.getElementById('selectedDefect').textContent); }
  else alert('Failed to add task');
});

loadMetrics(); loadAircraft(); loadDefects();
