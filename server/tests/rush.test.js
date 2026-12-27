/**
 * What must hold when hundreds of people register at the same moment.
 * Uses a temporary in-memory database.
 */
process.env.EMAIL_INTERVAL_MS = '5';
process.env.JWT_SECRET = 'test-only';
jest.mock('../services/emailService', () => ({ sendCredentialsEmail: jest.fn() }));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../models/User');
const { sendCredentialsEmail } = require('../services/emailService');
const { saveWithRegistrationId } = require('../services/registrationId');
const { queueCredentialsEmail, markUnsentAsFailed } = require('../services/emailQueue');
const { loginLimiter, apiLimiter } = require('../middleware/limits');
const { createSlots } = require('../utils/slots');

let mongo;
const student = (n, extra = {}) => new User({ name: `S${n}`, email: `s${n}@test.local`, role: 'participant', ...extra });
const until = async (check) => {
    for (let i = 0; i < 200; i++) { if (await check()) return; await new Promise((r) => setTimeout(r, 25)); }
    throw new Error('Timed out');
};

beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    // Jest can't run the database driver's own import('os'), so hand it the module
    await mongoose.connect(mongo.getUri('rush'), { runtimeAdapters: { os: require('os') } });
    await User.init();
}, 60000);
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });
beforeEach(async () => { await User.deleteMany({}); sendCredentialsEmail.mockReset(); });

test('200 people saved at once get 200 different IDs, continuing after the highest one', async () => {
    await student(0, { registrationId: 'SS26-1041' }).save();
    await Promise.all(Array.from({ length: 200 }, (_, i) => saveWithRegistrationId(student(i + 1))));
    const ids = (await User.find({ name: { $ne: 'S0' } })).map((u) => Number(u.registrationId.slice(5)));
    expect(new Set(ids).size).toBe(200);
    expect(Math.min(...ids)).toBe(1042);
    expect(Math.max(...ids)).toBe(1241);
});

test('welcome emails are sent in the background; failures are marked for faculty', async () => {
    sendCredentialsEmail.mockImplementation(async (u) => u.name !== 'S2');
    for (const n of [1, 2]) {
        const u = await student(n, { password: 'Password1', credentialsEmailQueuedAt: new Date() }).save();
        queueCredentialsEmail(u, 'Password1');
    }
    await until(async () => await User.countDocuments({ credentialsEmailSent: { $exists: true } }) === 2);
    expect((await User.findOne({ name: 'S1' })).credentialsEmailSent).toBe(true);
    const failed = await User.findOne({ name: 'S2' });
    expect(failed.credentialsEmailSent).toBe(false);
    expect(failed.credentialsEmailFailedAt).toBeTruthy();
});

test('an old password is never emailed after it was changed', async () => {
    const u = await student(1, { password: 'Password1', credentialsEmailQueuedAt: new Date() }).save();
    const asRegistered = { _id: u._id, password: u.password };
    u.password = 'NewPassword2';
    await u.save();
    queueCredentialsEmail(asRegistered, 'Password1');
    await until(async () => !(await User.findOne({ name: 'S1' })).credentialsEmailQueuedAt);
    expect(sendCredentialsEmail).not.toHaveBeenCalled();
});

test('emails lost in a restart are marked as failed', async () => {
    await student(1, { credentialsEmailQueuedAt: new Date() }).save();
    await markUnsentAsFailed();
    expect((await User.findOne({ name: 'S1' })).credentialsEmailSent).toBe(false);
});

test('one person’s wrong passwords do not lock out others on the same Wi-Fi', async () => {
    const app = express().use(express.json());
    app.post('/login', loginLimiter, (_req, res) => res.status(401).json({}));
    app.get('/data', apiLimiter, (_req, res) => res.json({}));
    const login = (email) => request(app).post('/login').send({ email });
    for (let i = 0; i < 20; i++) await login('a@test.local').expect(401);
    await login('A@test.local').expect(429);
    await login('b@test.local').expect(401);
    for (let i = 0; i < 150; i++) await request(app).get('/data').expect(200);
});

test('slots never run more jobs at once than allowed, and finish them all', async () => {
    const run = createSlots(3);
    let now = 0, peak = 0;
    const jobs = Array.from({ length: 20 }, (_, i) => run(async () => {
        peak = Math.max(peak, ++now);
        await new Promise((r) => setTimeout(r, 2));
        now--;
        if (i === 5) throw new Error('one fails');
    }));
    const results = await Promise.allSettled(jobs);
    expect(peak).toBe(3);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(19);
});
