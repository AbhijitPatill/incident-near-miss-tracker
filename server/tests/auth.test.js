const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const User = require('../src/models/User');
const auth = require('../src/middlewares/auth');

beforeEach(() => {
  process.env.JWT_SECRET = 'test-secret';
  jest.restoreAllMocks();
});

describe('User model', () => {
  test('hashes modified passwords and compares credentials', async () => {
    const user = new User({
      name: ' Test User ',
      email: ' TEST@EXAMPLE.COM ',
      password: 'secret1',
    });

    await User.schema.s.hooks.execPre('save', user, []);

    expect(user.name).toBe('Test User');
    expect(user.email).toBe('test@example.com');
    expect(user.password).not.toBe('secret1');
    await expect(user.comparePassword('secret1')).resolves.toBe(true);
    await expect(user.comparePassword('incorrect')).resolves.toBe(false);
  });

  test('rejects passwords longer than bcrypt can safely process', async () => {
    const user = new User({
      name: 'Test User',
      email: 'test@example.com',
      password: 'a'.repeat(73),
    });
    const error = await user.validate().catch((validationError) => validationError);

    expect(error.errors.password.message).toBe(
      'Password must not exceed 72 UTF-8 bytes'
    );
  });
});

describe('auth routes', () => {
  test('registers a user and returns a seven-day token without a password', async () => {
    const id = new mongoose.Types.ObjectId();
    jest.spyOn(User, 'create').mockResolvedValue({
      _id: id,
      name: 'Test User',
      email: 'test@example.com',
    });

    const response = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'TEST@example.com',
      password: 'secret1',
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toEqual({
      id: id.toString(),
      name: 'Test User',
      email: 'test@example.com',
    });
    expect(response.body).not.toHaveProperty('password');
    const payload = jwt.verify(response.body.token, process.env.JWT_SECRET);
    expect(payload.exp - payload.iat).toBe(7 * 24 * 60 * 60);
  });

  test('returns structured validation errors', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: 'secre',
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Validation failed');
    expect(response.body.errors.length).toBeGreaterThan(0);
    expect(JSON.stringify(response.body)).not.toContain('secret');
  });

  test('rejects passwords exceeding bcrypt byte limit', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: 'a'.repeat(73),
    });

    expect(response.status).toBe(400);
    expect(response.body.errors).toContainEqual({
      field: 'password',
      message: 'Password must not exceed 72 UTF-8 bytes',
    });
  });

  test('rejects duplicate emails with 409', async () => {
    const duplicateError = Object.assign(new Error('duplicate'), {
      code: 11000,
      keyPattern: { email: 1 },
    });
    jest.spyOn(User, 'create').mockRejectedValue(duplicateError);

    const response = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: 'secret1',
    });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe('Email already registered');
  });

  test('logs in with valid credentials and rejects bad credentials', async () => {
    const user = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Test User',
      email: 'test@example.com',
      comparePassword: jest.fn().mockResolvedValue(true),
    };
    const select = jest.fn().mockResolvedValue(user);
    jest.spyOn(User, 'findOne').mockReturnValue({ select });

    const success = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'secret1',
    });
    expect(success.status).toBe(200);
    expect(success.body.user).not.toHaveProperty('password');
    expect(success.body).not.toHaveProperty('password');

    user.comparePassword.mockResolvedValue(false);
    const failure = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'wrong-password',
    });
    expect(failure.status).toBe(401);
  });
});

describe('auth middleware', () => {
  test('sets the authenticated user from a Bearer token', () => {
    const token = jwt.sign({ id: 'user-id' }, process.env.JWT_SECRET);
    const req = {
      get: () => `Bearer ${token}`,
    };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const next = jest.fn();

    auth(req, res, next);

    expect(req.user).toEqual({ id: 'user-id' });
    expect(next).toHaveBeenCalledTimes(1);
  });

  test('rejects invalid tokens', () => {
    const req = { get: () => 'Bearer invalid' };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    auth(req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(401);
  });
});
