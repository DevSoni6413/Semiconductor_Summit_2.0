/** Only faculty may manage accounts: anything less would let a coordinator become faculty. */
process.env.JWT_SECRET = 'test-secret-for-access-tests-only';
process.env.EMAIL_DRY_RUN = 'true';
process.env.EMAIL_OUTBOX_DIR = require('path').join(require('os').tmpdir(), 'summit-access-test');
process.env.REGISTRATION_OPEN = 'true';
process.env.GOOGLE_CLIENT_ID = 'local-test-client';
const express = require('express');
const User = require('../models/User');
const { generateToken } = require('../middleware/auth');
const fakeGoogle = require('../dev/fake-google');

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
    app.use('/faculty-signup', require('../routes/facultySignupRoutes'));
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

describe('faculty sign-up with Google', () => {
    const { faculty, student, gmail } = fakeGoogle.PEOPLE;
    const sign = fakeGoogle.signToken;
    const strangerKey = require('crypto').generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } }).privateKey;
    const past = Math.floor(Date.now() / 1000) - 3600;
    let create;
    beforeAll(() => {
        fakeGoogle.useFakeGoogle();
        jest.spyOn(User, 'exists').mockResolvedValue(null);
        create = jest.spyOn(User, 'create').mockImplementation(async (data) => data);
    });
    beforeEach(() => create.mockClear());
    const signUp = async (body) => (await fetch(`${base}/faculty-signup`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    })).status;

    test.each([
        ['no Google sign-in, only an email', { email: faculty.email }, 401],
        ['a made-up token', { credential: 'a.b.c' }, 401],
        ['a token not signed by Google', { credential: sign(faculty, { key: strangerKey }) }, 401],
        ['a token for another website', { credential: sign(faculty, { aud: 'other-site' }) }, 401],
        ['an expired token', { credential: sign(faculty, { iat: past - 60, exp: past }) }, 401],
        ['a token from another issuer', { credential: sign(faculty, { iss: 'https://evil.test' }) }, 401],
        ['a student account', { credential: sign(student) }, 403],
        ['a personal Gmail', { credential: sign(gmail) }, 403],
        ['a personal Google account using a college address', { credential: sign({ ...faculty, hd: undefined }) }, 403],
        ['an unconfirmed address', { credential: sign(faculty, { email_verified: false }) }, 403],
        ['another college', { credential: sign({ name: 'X', email: 'x@other.ac.in', hd: 'other.ac.in' }) }, 403],
        ['a look-alike domain', { credential: sign({ name: 'X', email: 'x@charusat.ac.in.evil.com', hd: 'evil.com' }) }, 403],
        ['the shared summit mailbox', { credential: sign({ ...faculty, email: 'semisummit.ec@charusat.ac.in' }) }, 403],
    ])('refuses %s', async (_, body, status) => {
        expect(await signUp({ ...body, password: 'long-enough-1' })).toBe(status);
        expect(create).not.toHaveBeenCalled();
    });

    test('a real faculty account is created with the name and email from Google', async () => {
        const credential = sign(faculty);
        expect(await signUp({ credential })).toBe(200);            // only checks who it is
        expect(await signUp({ credential, password: 'short' })).toBe(400);
        expect(create).not.toHaveBeenCalled();
        expect(await signUp({ credential, password: 'long-enough-1', name: 'Fake', email: 'x@y.z' })).toBe(201);
        expect(create).toHaveBeenCalledWith(expect.objectContaining({ name: faculty.name, email: faculty.email, role: 'faculty' }));
    });
});
