const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const User = require('../src/models/User');
const Incident = require('../src/models/Incident');

jest.setTimeout(600000);

let mongoServer;
let reporter;
let otherUser;
let reporterToken;
let otherUserToken;

const incidentBody = (overrides = {}) => ({
  title: 'Forklift near miss',
  description: 'A forklift nearly struck a pallet',
  type: 'near-miss',
  severity: 'high',
  location: 'Warehouse A',
  ...overrides,
});

const tokenFor = (id) => jwt.sign({ id: id.toString() }, process.env.JWT_SECRET);

beforeAll(async () => {
  process.env.JWT_SECRET = 'incident-test-secret';
  mongoServer = await MongoMemoryServer.create({
    binary: { version: '7.0.14' },
  });
  await mongoose.connect(mongoServer.getUri());
  reporter = await User.create({
    name: 'Reporter User',
    email: 'reporter@example.com',
    password: 'secret1',
  });
  otherUser = await User.create({
    name: 'Other User',
    email: 'other@example.com',
    password: 'secret1',
  });
  reporterToken = tokenFor(reporter._id);
  otherUserToken = tokenFor(otherUser._id);
});

beforeEach(async () => {
  await Incident.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('incident CRUD routes', () => {
  test('requires a Bearer token for every route', async () => {
    const response = await request(app).get('/api/incidents');

    expect(response.status).toBe(401);
  });

  test('creates an incident under the authenticated reporter', async () => {
    const response = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${reporterToken}`)
      .send(incidentBody({ reportedBy: otherUser._id.toString() }));

    expect(response.status).toBe(400);

    const created = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${reporterToken}`)
      .send(incidentBody());

    expect(created.status).toBe(201);
    expect(created.body.reportedBy).toEqual({
      _id: reporter._id.toString(),
      name: 'Reporter User',
    });
    expect(created.body.title).toBe('Forklift near miss');
  });

  test('returns validation errors for invalid incident enum values', async () => {
    const response = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${reporterToken}`)
      .send(incidentBody({ severity: 'extreme' }));

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Validation failed');
    expect(response.body.errors).toContainEqual({
      field: 'severity',
      message: 'Invalid severity',
    });
  });

  test('filters, searches literally, paginates, and returns newest first', async () => {
    const older = await Incident.create(
      incidentBody({
        title: 'Literal a.* match',
        type: 'incident',
        severity: 'low',
        status: 'Closed',
        reportedBy: reporter._id,
        createdAt: new Date('2024-01-01T00:00:00Z'),
      })
    );
    const newer = await Incident.create(
      incidentBody({
        title: 'Literal a.* match newest',
        type: 'incident',
        severity: 'low',
        status: 'Closed',
        reportedBy: reporter._id,
        createdAt: new Date('2024-01-02T00:00:00Z'),
      })
    );
    await Incident.create(
      incidentBody({
        title: 'Other title',
        type: 'incident',
        severity: 'low',
        status: 'Closed',
        reportedBy: reporter._id,
        createdAt: new Date('2024-01-03T00:00:00Z'),
      })
    );

    const pageOne = await request(app)
      .get('/api/incidents')
      .query({
        type: 'incident',
        severity: 'low',
        status: 'Closed',
        q: 'a.*',
        page: 1,
        limit: 1,
      })
      .set('Authorization', `Bearer ${reporterToken}`);

    expect(pageOne.status).toBe(200);
    expect(pageOne.body).toMatchObject({ page: 1, limit: 1, total: 2, pages: 2 });
    expect(pageOne.body.data).toHaveLength(1);
    expect(pageOne.body.data[0]._id).toBe(newer._id.toString());

    const pageTwo = await request(app)
      .get('/api/incidents')
      .query({ q: 'a.*', page: 2, limit: 1 })
      .set('Authorization', `Bearer ${reporterToken}`);
    expect(pageTwo.body.data[0]._id).toBe(older._id.toString());
  });

  test('updates allowed fields but ignores reportedBy', async () => {
    const incident = await Incident.create({
      ...incidentBody(),
      reportedBy: reporter._id,
    });

    const response = await request(app)
      .put(`/api/incidents/${incident._id}`)
      .set('Authorization', `Bearer ${reporterToken}`)
      .send({ title: 'Updated title', reportedBy: otherUser._id.toString() });

    expect(response.status).toBe(400);
    const update = await request(app)
      .put(`/api/incidents/${incident._id}`)
      .set('Authorization', `Bearer ${reporterToken}`)
      .send({ title: 'Updated title', severity: 'critical' });

    expect(update.status).toBe(200);
    expect(update.body.title).toBe('Updated title');
    expect(update.body.severity).toBe('critical');
    expect(update.body.reportedBy._id).toBe(reporter._id.toString());
  });

  test('deletes only when the authenticated user is the reporter', async () => {
    const incident = await Incident.create({
      ...incidentBody(),
      reportedBy: reporter._id,
    });

    const forbidden = await request(app)
      .delete(`/api/incidents/${incident._id}`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(forbidden.status).toBe(403);

    const deleted = await request(app)
      .delete(`/api/incidents/${incident._id}`)
      .set('Authorization', `Bearer ${reporterToken}`);
    expect(deleted.status).toBe(200);
    expect(await Incident.findById(incident._id)).toBeNull();
  });

  test('returns 400 for invalid ids and 404 for missing incidents', async () => {
    const invalid = await request(app)
      .get('/api/incidents/not-an-id')
      .set('Authorization', `Bearer ${reporterToken}`);
    expect(invalid.status).toBe(400);

    const missing = await request(app)
      .get(`/api/incidents/${new mongoose.Types.ObjectId()}`)
      .set('Authorization', `Bearer ${reporterToken}`);
    expect(missing.status).toBe(404);
  });

  test('rejects invalid filters and pagination parameters', async () => {
    const response = await request(app)
      .get('/api/incidents')
      .query({ status: 'invalid', page: 0, limit: 51 })
      .set('Authorization', `Bearer ${reporterToken}`);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Validation failed');
    expect(response.body.errors.length).toBeGreaterThanOrEqual(3);
  });
});
