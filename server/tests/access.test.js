/** Only faculty may manage accounts: anything less would let a coordinator become faculty. */
process.env.JWT_SECRET = 'test-secret-for-access-tests-only';
process.env.EMAIL_DRY_RUN = 'true';
const express = require('express');
const User = require('../models/User');
const { generateToken } = require('../middleware/auth');

const IDS = { faculty: '64b000000000000000000001', coordinator: '64b000000000000000000002', participant: '64b000000000000000000003' };
const accounts = Object.entries(IDS).map(([role, _id]) => new User({ _id, role, name: role, email: `${role}@test.local` }));
let server, base;

beforeAll(async () => {
    const found = (id) => {
        const user = accounts.find((a) => String(a._id) === String(id)) || null;
        return Object.assign(Promise.resolve(user), { select: async () => user, populate: async () => user });
    };
    jest.spyOn(User, 'findById').mockImplementation(found);
    const app = express();
    app.use(express.json());
    app.use('/users', require('../routes/userRoutes'));
    app.use('/participants', require('../routes/participantRoutes'));
    await new Promise((done) => { server = app.listen(0, done); });
    base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => new Promise((done) => { server.close(done); server.closeAllConnections(); }));

const call = async (role, method, path) => (await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${generateToken(IDS[role])}` },
    body: method === 'GET' ? undefined : JSON.stringify({ role: 'faculty' }),
})).status;

const FACULTY_ONLY = [
    ['GET', '/users'],
    ['POST', '/users/staff'],
    ['PUT', `/users/${IDS.coordinator}`],
    ['DELETE', `/users/${IDS.participant}`],
    ['POST', `/users/${IDS.faculty}/reset-password`],
    ['PATCH', `/users/${IDS.coordinator}/role`],
    ['PATCH', `/users/${IDS.faculty}/password-rotation`],
    ['GET', `/users/${IDS.faculty}`],
    ['POST', `/participants/${IDS.faculty}/resend-credentials`],
];

test.each(FACULTY_ONLY)('coordinators and participants cannot %s %s', async (method, path) => {
    expect(await call('coordinator', method, path)).toBe(403);
    expect(await call('participant', method, path)).toBe(403);
});

test('people can open their own account, and faculty can open any', async () => {
    expect(await call('participant', 'GET', `/users/${IDS.participant}`)).toBe(200);
    expect(await call('faculty', 'GET', `/users/${IDS.participant}`)).toBe(200);
});

test('resending sign-in details does not work on staff accounts', async () => {
    expect(await call('faculty', 'POST', `/participants/${IDS.coordinator}/resend-credentials`)).toBe(400);
});
