// MomentLens Version 1.0 API.
// Covers V1-01 to V1-10 of the Phase 1 requirements. No AI / face features (those are V2).
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { data, save, id } = require('./db');

const PORT = Number(process.env.PORT) || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-change-me';
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads'));

// Phase 1 refers to "approved" event, sub-event and reference-photo limits without giving numbers.
// These values are placeholders and must be confirmed by the team.
const LIMITS = {
  eventsPerAdmin: 5,
  subEventsPerEvent: 10,
  referencePhotosPerEvent: 5,
  maxVenueRadiusM: 5000,
};
const INVITE_ROLES = ['guest', 'photographer']; // an invitation can never grant Admin

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => cb(null, id() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, file.mimetype.startsWith('image/')),
});

// ---------- helpers ----------
const now = () => new Date().toISOString();
const find = (list, key, value) => list.find((item) => item[key] === value);
const fail = (res, status, message) => res.status(status).json({ error: message });
const discard = (file) => file && fs.unlink(file.path, () => {});
const removeStored = (filename) => filename && fs.unlink(path.join(UPLOAD_DIR, filename), () => {});
const sign = (user) => jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: '30d' });
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, hasProfilePhoto: !!u.profilePhoto });
const membership = (eventId, userId) =>
  data.memberships.find((m) => m.eventId === eventId && m.userId === userId);
const subEventsOf = (eventId) => data.subEvents.filter((s) => s.eventId === eventId);

function eventView(e, role) {
  const view = { id: e.id, name: e.name, approval: e.approval, albumOpen: e.albumOpen, hasVenue: !!e.venue };
  if (role === 'admin') {
    view.venue = e.venue;
    view.checkinCode = e.checkinCode; // shown by Admin as the venue check-in QR
  }
  return view;
}

function distanceM(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Venue verification controls Guest UPLOADS only (not camera access).
// Accepted proof: the venue check-in QR code, or GPS inside the venue radius.
function checkVenue(event, body = {}) {
  const code = String(body.checkinCode || '').trim().toUpperCase();
  if (code && code === event.checkinCode) return { ok: true, method: 'qr' };
  if (event.venue && body.lat != null && body.lng != null) {
    const point = { lat: Number(body.lat), lng: Number(body.lng) };
    if (Number.isFinite(point.lat) && Number.isFinite(point.lng) &&
        distanceM(event.venue, point) <= event.venue.radiusM) {
      return { ok: true, method: 'gps' };
    }
  }
  return { ok: false };
}

function parseVenue(venue) {
  if (venue == null) return { venue: null };
  const lat = Number(venue.lat);
  const lng = Number(venue.lng);
  const radiusM = Number(venue.radiusM ?? 150);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return { error: 'The venue location is not valid.' };
  }
  if (!Number.isFinite(radiusM) || radiusM < 20 || radiusM > LIMITS.maxVenueRadiusM) {
    return { error: `The venue radius must be between 20 m and ${LIMITS.maxVenueRadiusM} m.` };
  }
  return { venue: { lat, lng, radiusM } };
}

// Authenticates the caller from the Bearer token. Role is always read from the server, never the client.
function auth(req, res, next) {
  try {
    const payload = jwt.verify((req.headers.authorization || '').replace(/^Bearer /, ''), JWT_SECRET);
    const user = find(data.users, 'id', payload.sub);
    if (!user) return fail(res, 401, 'Please log in again.');
    req.user = user;
    next();
  } catch {
    fail(res, 401, 'Please log in to continue.');
  }
}

// Returns the caller's approved membership for an event, or sends the error and returns null.
function getMembership(req, res, eventId, roles = null) {
  const m = membership(eventId, req.user.id);
  if (!m) { fail(res, 404, 'Event not found.'); return null; }
  if (m.status !== 'approved') {
    fail(res, 403, 'Your request to join is still waiting for Admin approval.');
    return null;
  }
  if (roles && !roles.includes(m.role)) {
    fail(res, 403, 'Your role does not allow this action.');
    return null;
  }
  return m;
}

// ---------- auth and profile (V1-01, V1-10) ----------
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name?.trim() || !email?.trim() || typeof password !== 'string' || password.length < 8) {
    return fail(res, 400, 'Enter your name, email and a password of at least 8 characters.');
  }
  const normalized = email.trim().toLowerCase();
  if (data.users.some((u) => u.email === normalized)) {
    return fail(res, 409, 'An account with this email already exists.');
  }
  const user = {
    id: id(), name: name.trim(), email: normalized,
    passwordHash: await bcrypt.hash(password, 10), profilePhoto: null, createdAt: now(),
  };
  data.users.push(user);
  save();
  res.status(201).json({ token: sign(user), user: publicUser(user) });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  const user = find(data.users, 'email', String(email || '').trim().toLowerCase());
  if (!user || !(await bcrypt.compare(String(password || ''), user.passwordHash))) {
    return fail(res, 401, 'Incorrect email or password.');
  }
  res.json({ token: sign(user), user: publicUser(user) });
});

app.get('/api/me', auth, (req, res) => res.json(publicUser(req.user)));

app.patch('/api/me', auth, (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) return fail(res, 400, 'Enter your name.');
  req.user.name = name;
  save();
  res.json(publicUser(req.user));
});

app.post('/api/me/photo', auth, upload.single('photo'), (req, res) => {
  if (!req.file) return fail(res, 400, 'Please choose an image.');
  removeStored(req.user.profilePhoto);
  req.user.profilePhoto = req.file.filename;
  save();
  res.json(publicUser(req.user));
});

app.get('/api/me/photo', auth, (req, res) => {
  if (!req.user.profilePhoto) return fail(res, 404, 'No profile photo yet.');
  res.sendFile(path.join(UPLOAD_DIR, req.user.profilePhoto));
});

// ---------- events and sub-events (V1-03) ----------
app.post('/api/events', auth, (req, res) => {
  const { name, venue, approval = 'manual' } = req.body || {};
  if (!String(name || '').trim()) return fail(res, 400, 'Enter an event name.');
  if (!['auto', 'manual'].includes(approval)) return fail(res, 400, 'Choose how new members are approved.');
  const adminCount = data.memberships.filter((m) => m.userId === req.user.id && m.role === 'admin').length;
  if (adminCount >= LIMITS.eventsPerAdmin) {
    return fail(res, 400, `You can manage up to ${LIMITS.eventsPerAdmin} events.`);
  }
  const parsed = parseVenue(venue);
  if (parsed.error) return fail(res, 400, parsed.error);

  const event = {
    id: id(), name: String(name).trim(), venue: parsed.venue, approval, albumOpen: false,
    checkinCode: crypto.randomBytes(4).toString('hex').toUpperCase(),
    createdBy: req.user.id, createdAt: now(),
  };
  data.events.push(event);
  data.memberships.push({ id: id(), eventId: event.id, userId: req.user.id, role: 'admin', status: 'approved', joinedAt: now() });
  save();
  res.status(201).json(eventView(event, 'admin'));
});

app.get('/api/events', auth, (req, res) => {
  const list = data.memberships
    .filter((m) => m.userId === req.user.id)
    .map((m) => {
      const e = find(data.events, 'id', m.eventId);
      return e && { ...eventView(e, m.role), myRole: m.role, myStatus: m.status };
    })
    .filter(Boolean);
  res.json(list);
});

app.get('/api/events/:eventId', auth, (req, res) => {
  const m = getMembership(req, res, req.params.eventId);
  if (!m) return;
  const e = find(data.events, 'id', m.eventId);
  const body = { ...eventView(e, m.role), myRole: m.role, subEvents: subEventsOf(e.id) };
  if (m.role === 'admin') {
    body.attendeeCount = data.memberships.filter((x) => x.eventId === e.id && x.status === 'approved').length;
    body.pendingCount = data.memberships.filter((x) => x.eventId === e.id && x.status === 'pending').length;
  }
  res.json(body);
});

app.patch('/api/events/:eventId', auth, (req, res) => {
  const m = getMembership(req, res, req.params.eventId, ['admin']);
  if (!m) return;
  const e = find(data.events, 'id', m.eventId);
  const { name, approval, venue } = req.body || {};
  if (name !== undefined) {
    if (!String(name).trim()) return fail(res, 400, 'Enter an event name.');
    e.name = String(name).trim();
  }
  if (approval !== undefined) {
    if (!['auto', 'manual'].includes(approval)) return fail(res, 400, 'Choose how new members are approved.');
    e.approval = approval;
  }
  if (venue !== undefined) {
    const parsed = parseVenue(venue);
    if (parsed.error) return fail(res, 400, parsed.error);
    e.venue = parsed.venue;
  }
  save();
  res.json(eventView(e, 'admin'));
});

app.post('/api/events/:eventId/sub-events', auth, (req, res) => {
  const m = getMembership(req, res, req.params.eventId, ['admin']);
  if (!m) return;
  const name = String(req.body?.name || '').trim();
  if (!name) return fail(res, 400, 'Enter a sub-event name, for example Mehndi.');
  if (subEventsOf(m.eventId).length >= LIMITS.subEventsPerEvent) {
    return fail(res, 400, `An event can have up to ${LIMITS.subEventsPerEvent} sub-events.`);
  }
  const sub = { id: id(), eventId: m.eventId, name };
  data.subEvents.push(sub);
  save();
  res.status(201).json(sub);
});

app.patch('/api/events/:eventId/sub-events/:subId', auth, (req, res) => {
  const m = getMembership(req, res, req.params.eventId, ['admin']);
  if (!m) return;
  const sub = data.subEvents.find((s) => s.id === req.params.subId && s.eventId === m.eventId);
  if (!sub) return fail(res, 404, 'Sub-event not found.');
  const name = String(req.body?.name || '').trim();
  if (!name) return fail(res, 400, 'Enter a sub-event name.');
  sub.name = name;
  save();
  res.json(sub);
});

// ---------- invitations and joining (V1-04, V1-05) ----------
app.post('/api/events/:eventId/invitations', auth, (req, res) => {
  const m = getMembership(req, res, req.params.eventId, ['admin']);
  if (!m) return;
  const role = req.body?.role;
  if (!INVITE_ROLES.includes(role)) return fail(res, 400, 'Invitations can be created for Guest or Photographer only.');
  const invitation = {
    code: crypto.randomBytes(4).toString('hex').toUpperCase(),
    eventId: m.eventId, role, createdBy: req.user.id, createdAt: now(), revokedAt: null,
  };
  data.invitations.push(invitation);
  save();
  res.status(201).json(invitation);
});

app.get('/api/events/:eventId/invitations', auth, (req, res) => {
  const m = getMembership(req, res, req.params.eventId, ['admin']);
  if (!m) return;
  res.json(data.invitations.filter((i) => i.eventId === m.eventId));
});

app.post('/api/events/:eventId/invitations/:code/revoke', auth, (req, res) => {
  const m = getMembership(req, res, req.params.eventId, ['admin']);
  if (!m) return;
  const inv = data.invitations.find((i) => i.code === req.params.code && i.eventId === m.eventId);
  if (!inv) return fail(res, 404, 'Invitation not found.');
  inv.revokedAt = inv.revokedAt || now();
  save();
  res.json(inv);
});

app.post('/api/join', auth, (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const inv = find(data.invitations, 'code', code);
  if (!inv || inv.revokedAt) {
    return fail(res, 400, 'This invitation is not valid. Check the code or ask the Admin for a new one.');
  }
  const event = find(data.events, 'id', inv.eventId);
  const existing = membership(inv.eventId, req.user.id);
  if (existing) {
    if (existing.role !== inv.role) {
      return fail(res, 409, 'You already belong to this event with a different role. An invitation cannot change your role.');
    }
    return fail(res, 409, 'You have already joined this event.');
  }
  const m = {
    id: id(), eventId: event.id, userId: req.user.id, role: inv.role,
    status: event.approval === 'auto' ? 'approved' : 'pending', joinedAt: now(),
  };
  data.memberships.push(m);
  save();
  res.status(201).json({ eventId: event.id, myRole: m.role, myStatus: m.status });
});

// ---------- member management (Admin only, V1-05) ----------
app.get('/api/events/:eventId/members', auth, (req, res) => {
  const m = getMembership(req, res, req.params.eventId, ['admin']);
  if (!m) return;
  res.json(
    data.memberships
      .filter((x) => x.eventId === m.eventId)
      .map((x) => {
        const u = find(data.users, 'id', x.userId);
        return { userId: x.userId, name: u?.name, email: u?.email, role: x.role, status: x.status };
      })
  );
});

app.post('/api/events/:eventId/members/:userId/approve', auth, (req, res) => {
  const m = getMembership(req, res, req.params.eventId, ['admin']);
  if (!m) return;
  const target = membership(m.eventId, req.params.userId);
  if (!target) return fail(res, 404, 'Member not found.');
  target.status = 'approved';
  save();
  res.json({ userId: target.userId, role: target.role, status: target.status });
});

app.delete('/api/events/:eventId/members/:userId', auth, (req, res) => {
  const m = getMembership(req, res, req.params.eventId, ['admin']);
  if (!m) return;
  const target = membership(m.eventId, req.params.userId);
  if (!target) return fail(res, 404, 'Member not found.');
  if (target.role === 'admin') return fail(res, 400, 'An Admin cannot be removed this way.');
  data.memberships = data.memberships.filter((x) => x !== target);
  save();
  res.json({ ok: true });
});

// ---------- album control (V1-06) ----------
app.post('/api/events/:eventId/album', auth, (req, res) => {
  const m = getMembership(req, res, req.params.eventId, ['admin']);
  if (!m) return;
  const e = find(data.events, 'id', m.eventId);
  e.albumOpen = req.body?.open === true; // only an explicit Admin action changes this
  save();
  res.json({ albumOpen: e.albumOpen });
});

// ---------- venue verification (V1-07) ----------
app.post('/api/events/:eventId/verify-venue', auth, (req, res) => {
  const m = getMembership(req, res, req.params.eventId, ['guest']);
  if (!m) return;
  const check = checkVenue(find(data.events, 'id', m.eventId), req.body);
  if (!check.ok) {
    return fail(res, 403, 'You could not be verified at the venue. Scan the venue check-in QR code or allow location and try again.');
  }
  res.json({ verified: true, method: check.method });
});

// ---------- photo upload (V1-07, V1-08) ----------
app.post('/api/events/:eventId/photos', auth, upload.single('photo'), (req, res) => {
  const m = getMembership(req, res, req.params.eventId, ['guest', 'photographer']);
  if (!m) return discard(req.file);
  if (!req.file) return fail(res, 400, 'Please choose an image to upload.');
  const event = find(data.events, 'id', m.eventId);

  let verifiedBy = null;
  if (m.role === 'guest') {
    const check = checkVenue(event, req.body);
    if (!check.ok) {
      discard(req.file);
      return fail(res, 403, 'Venue verification is required before guests can upload.');
    }
    verifiedBy = check.method;
  } // Photographer uploads are exempt from Guest venue verification.

  const subEventId = req.body.subEventId || null;
  if (subEventId && !subEventsOf(event.id).some((s) => s.id === subEventId)) {
    discard(req.file);
    return fail(res, 400, 'That sub-event does not belong to this event.');
  }

  const photo = {
    id: id(), eventId: event.id, subEventId, uploaderId: req.user.id, uploaderRole: m.role,
    verifiedBy, filename: req.file.filename, mimetype: req.file.mimetype, doNotPublish: false, createdAt: now(),
  };
  data.photos.push(photo);
  save();
  res.status(201).json({ id: photo.id, status: 'done', subEventId });
});

// ---------- album browsing (V1-09) ----------
// Photographers are write-only: they get 403 here and cannot see the album.
app.get('/api/events/:eventId/photos', auth, (req, res) => {
  const m = getMembership(req, res, req.params.eventId);
  if (!m) return;
  if (m.role === 'photographer') {
    return fail(res, 403, 'Photographers can upload photos but cannot browse the shared album.');
  }
  const event = find(data.events, 'id', m.eventId);
  let photos = data.photos.filter((p) => p.eventId === event.id);
  if (m.role === 'guest') {
    if (!event.albumOpen) return fail(res, 403, 'The album is currently closed.');
    photos = photos.filter((p) => !p.doNotPublish); // Do Not Publish is always respected
  }
  res.json(photos.map((p) => ({
    id: p.id,
    subEventId: p.subEventId,
    createdAt: p.createdAt,
    ...(m.role === 'admin' ? { doNotPublish: p.doNotPublish } : {}),
  })));
});

app.get('/api/photos/:photoId/file', auth, (req, res) => {
  const photo = find(data.photos, 'id', req.params.photoId);
  const m = photo && membership(photo.eventId, req.user.id);
  if (!m || m.status !== 'approved' || m.role === 'photographer') return fail(res, 404, 'Photo not found.');
  if (m.role === 'guest') {
    const event = find(data.events, 'id', photo.eventId);
    if (!event.albumOpen) return fail(res, 403, 'The album is currently closed.');
    if (photo.doNotPublish) return fail(res, 404, 'Photo not found.');
  }
  res.sendFile(path.join(UPLOAD_DIR, photo.filename));
});

app.patch('/api/photos/:photoId', auth, (req, res) => {
  const photo = find(data.photos, 'id', req.params.photoId);
  if (!photo) return fail(res, 404, 'Photo not found.');
  const m = getMembership(req, res, photo.eventId, ['admin']);
  if (!m) return;
  if (typeof req.body?.doNotPublish !== 'boolean') return fail(res, 400, 'Specify doNotPublish as true or false.');
  photo.doNotPublish = req.body.doNotPublish;
  save();
  res.json({ id: photo.id, doNotPublish: photo.doNotPublish });
});

// ---------- reference photos for Guests, event-scoped (V1-10) ----------
app.post('/api/events/:eventId/reference-photos', auth, upload.single('photo'), (req, res) => {
  const m = getMembership(req, res, req.params.eventId, ['guest']);
  if (!m) return discard(req.file);
  if (!req.file) return fail(res, 400, 'Please choose an image.');
  const count = data.referencePhotos.filter((r) => r.eventId === m.eventId && r.userId === req.user.id).length;
  if (count >= LIMITS.referencePhotosPerEvent) {
    discard(req.file);
    return fail(res, 400, `You can keep up to ${LIMITS.referencePhotosPerEvent} reference photos per event. Delete one to add another.`);
  }
  const ref = { id: id(), eventId: m.eventId, userId: req.user.id, filename: req.file.filename, createdAt: now() };
  data.referencePhotos.push(ref);
  save();
  res.status(201).json({ id: ref.id });
});

app.get('/api/events/:eventId/reference-photos', auth, (req, res) => {
  const m = getMembership(req, res, req.params.eventId, ['guest']);
  if (!m) return;
  res.json(data.referencePhotos
    .filter((r) => r.eventId === m.eventId && r.userId === req.user.id)
    .map((r) => ({ id: r.id, createdAt: r.createdAt })));
});

app.get('/api/reference-photos/:refId/file', auth, (req, res) => {
  const ref = find(data.referencePhotos, 'id', req.params.refId);
  if (!ref || ref.userId !== req.user.id) return fail(res, 404, 'Reference photo not found.');
  res.sendFile(path.join(UPLOAD_DIR, ref.filename));
});

app.delete('/api/reference-photos/:refId', auth, (req, res) => {
  const ref = find(data.referencePhotos, 'id', req.params.refId);
  if (!ref || ref.userId !== req.user.id) return fail(res, 404, 'Reference photo not found.');
  data.referencePhotos = data.referencePhotos.filter((r) => r !== ref);
  removeStored(ref.filename);
  save();
  res.json({ ok: true });
});

// ---------- errors ----------
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    return fail(res, 413, 'The image is too large. The limit is 15 MB.');
  }
  if (err.type === 'entity.parse.failed') {
    return fail(res, 400, 'The request could not be read. Please try again.');
  }
  console.error(err);
  fail(res, 500, 'Something went wrong. Please try again.');
});

app.listen(PORT, () => console.log(`MomentLens API listening on port ${PORT}`));
