const path = require('node:path');
const express = require('express');
const cors = require('cors');
const { db, resetIncidents } = require('./db');

const app = express();
const validSeverities = ['P1', 'P2', 'P3', 'P4'];
const validStatuses = ['Open', 'Investigating', 'Resolved'];
const incidentFields = [
  'title',
  'service',
  'severity',
  'status',
  'resolution_note',
  'created_at',
  'updated_at',
];

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

function authenticate(req, res, next) {
  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer mock-token-(responder|viewer)$/);

  if (!match) {
    return res.status(401).json({ error: 'Authorization token is missing or invalid' });
  }

  req.role = match[1];
  if (req.role !== 'responder') {
    return res.status(403).json({ error: 'Responder role is required' });
  }

  next();
}

function incidentById(id) {
  return db.prepare('SELECT * FROM incidents WHERE id = ?').get(id);
}

function validateIncident(body, requiredFields) {
  const errors = [];
  for (const field of requiredFields) {
    if (typeof body[field] !== 'string' || body[field].trim() === '') {
      errors.push(`${field} is required and must be a non-empty string`);
    }
  }
  if (body.severity !== undefined && !validSeverities.includes(body.severity)) {
    errors.push(`severity must be one of: ${validSeverities.join(', ')}`);
  }
  if (body.status !== undefined && !validStatuses.includes(body.status)) {
    errors.push(`status must be one of: ${validStatuses.join(', ')}`);
  }
  return errors;
}

app.post('/api/auth/login', (req, res) => {
  const { username, role } = req.body || {};
  if (typeof username !== 'string' || username.trim() === '') {
    return res.status(400).json({ error: 'username is required' });
  }
  if (role !== 'responder' && role !== 'viewer') {
    return res.status(400).json({ error: 'role must be responder or viewer' });
  }
  return res.json({
    token: `mock-token-${role}`,
    role,
    username: username.trim(),
  });
});

app.get('/api/health', (req, res) => {
  const simulation = req.query.simulate || req.get('x-simulate');
  if (simulation === 'degraded') {
    return res.status(503).json({ status: 'degraded', timestamp: new Date().toISOString() });
  }
  if (simulation === 'ratelimit') {
    res.set('Retry-After', '5');
    return res.status(429).json({ error: 'Rate limit simulated' });
  }
  return res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

app.get('/api/incidents', (req, res) => {
  const filters = [];
  const values = [];
  for (const field of ['severity', 'status', 'service']) {
    if (req.query[field] !== undefined) {
      filters.push(`${field} = ?`);
      values.push(req.query[field]);
    }
  }
  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const incidents = db
    .prepare(`SELECT * FROM incidents ${where} ORDER BY created_at DESC`)
    .all(...values);
  return res.json(incidents);
});

app.get('/api/incidents/:id', (req, res) => {
  const incident = incidentById(req.params.id);
  if (!incident) {
    return res.status(404).json({ error: 'Incident not found' });
  }
  return res.json(incident);
});

app.post('/api/incidents', authenticate, (req, res) => {
  const body = req.body || {};
  const errors = validateIncident(body, ['title', 'service', 'severity']);
  if (errors.length) {
    return res.status(400).json({ error: 'Validation failed', details: errors });
  }

  const timestamp = new Date().toISOString();
  const result = db
    .prepare(
      `
    INSERT INTO incidents (title, service, severity, status, resolution_note, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `,
    )
    .run(
      body.title.trim(),
      body.service.trim(),
      body.severity,
      body.status || 'Open',
      typeof body.resolution_note === 'string' && body.resolution_note.trim()
        ? body.resolution_note.trim()
        : null,
      timestamp,
      timestamp,
    );
  return res.status(201).json(incidentById(result.lastInsertRowid));
});

app.patch('/api/incidents/:id', authenticate, (req, res) => {
  const incident = incidentById(req.params.id);
  if (!incident) {
    return res.status(404).json({ error: 'Incident not found' });
  }

  const body = req.body || {};
  const keys = Object.keys(body);
  if (keys.some((key) => !['status', 'severity', 'resolution_note'].includes(key))) {
    return res
      .status(400)
      .json({ error: 'Only status, severity, and resolution_note can be updated' });
  }
  if (keys.length === 0) {
    return res.status(400).json({ error: 'At least one field must be provided' });
  }
  const errors = validateIncident(body, []);
  if (errors.length) {
    return res.status(400).json({ error: 'Validation failed', details: errors });
  }
  if (
    body.resolution_note !== undefined &&
    body.resolution_note !== null &&
    typeof body.resolution_note !== 'string'
  ) {
    return res.status(400).json({ error: 'resolution_note must be a string or null' });
  }
  if (
    body.status === 'Resolved' &&
    (typeof body.resolution_note !== 'string' || body.resolution_note.trim() === '')
  ) {
    return res.status(422).json({ error: 'Resolution note is required to resolve an incident' });
  }

  const updates = { ...body, updated_at: new Date().toISOString() };
  const assignments = Object.keys(updates)
    .map((field) => `${field} = ?`)
    .join(', ');
  const values = Object.keys(updates).map((field) =>
    typeof updates[field] === 'string' ? updates[field].trim() : updates[field],
  );
  db.prepare(`UPDATE incidents SET ${assignments} WHERE id = ?`).run(...values, req.params.id);
  return res.json(incidentById(req.params.id));
});

app.delete('/api/incidents/:id', authenticate, (req, res) => {
  const result = db.prepare('DELETE FROM incidents WHERE id = ?').run(req.params.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Incident not found' });
  }
  return res.status(204).end();
});

app.post('/api/test/reset', authenticate, (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ error: 'Not found' });
  }
  resetIncidents();
  return res.json({
    message: 'Incidents reset',
    count: db.prepare('SELECT COUNT(*) AS count FROM incidents').get().count,
  });
});

app.use((error, req, res, next) => {
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  return next(error);
});

module.exports = app;
