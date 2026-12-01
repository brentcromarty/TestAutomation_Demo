const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const databasePath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'incidents.db');

if (databasePath !== ':memory:') {
  fs.mkdirSync(path.dirname(path.resolve(databasePath)), { recursive: true });
}

const db = new Database(databasePath);

db.exec(`
  CREATE TABLE IF NOT EXISTS incidents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    service TEXT NOT NULL,
    severity TEXT CHECK(severity IN ('P1', 'P2', 'P3', 'P4')) NOT NULL,
    status TEXT CHECK(status IN ('Open', 'Investigating', 'Resolved')) NOT NULL DEFAULT 'Open',
    resolution_note TEXT,
    created_at TEXT,
    updated_at TEXT
  )
`);

//Ensure seed data has at least one incident for every status and severity
const defaultIncidents = [
  {
    title: 'Authentication requests failing for some users',
    service: 'auth-api',
    severity: 'P1',
    status: 'Investigating',
  },
  {
    title: 'Elevated checkout latency in us-east',
    service: 'checkout',
    severity: 'P2',
    status: 'Open',
  },
  {
    title: 'Delayed email notifications',
    service: 'notification-worker',
    severity: 'P3',
    status: 'Open',
  },
  {
    title: 'Intermittent dashboard loading errors',
    service: 'web-dashboard',
    severity: 'P4',
    status: 'Resolved',
    resolution_note: 'Rolled back the recent frontend deployment.',
  },
];

function seedIncidents() {
  const now = Date.now();
  const insert = db.prepare(`
    INSERT INTO incidents (title, service, severity, status, resolution_note, created_at, updated_at)
    VALUES (@title, @service, @severity, @status, @resolution_note, @created_at, @updated_at)
  `);
  const seed = db.transaction(() => {
    defaultIncidents.forEach((incident, index) => {
      const timestamp = new Date(now - (defaultIncidents.length - index) * 60_000).toISOString();
      insert.run({
        ...incident,
        resolution_note: incident.resolution_note || null,
        created_at: timestamp,
        updated_at: timestamp,
      });
    });
  });
  seed();
}

if (db.prepare('SELECT COUNT(*) AS count FROM incidents').get().count === 0) {
  seedIncidents();
}

function resetIncidents() {
  const reset = db.transaction(() => {
    db.prepare('DELETE FROM incidents').run();
    seedIncidents();
  });
  reset();
}

module.exports = { db, resetIncidents };
