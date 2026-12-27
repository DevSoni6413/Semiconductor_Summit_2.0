/** Emails must reach only the intended person, whatever someone types in a form. */
process.env.EMAIL_USER = 'summit@test.local';
process.env.FRONTEND_URL = 'https://site.test';
process.env.GMAIL_CLIENT_ID = process.env.GMAIL_CLIENT_SECRET = process.env.GMAIL_REFRESH_TOKEN = 'test';
delete process.env.EMAIL_DRY_RUN;

const mockSend = jest.fn().mockResolvedValue({});
jest.mock('googleapis', () => ({
    google: {
        auth: { OAuth2: class { setCredentials() {} } },
        gmail: () => ({ users: { messages: { send: (...args) => mockSend(...args) } } }),
    },
}));
const { sendContactEmail, sendCredentialsEmail, sendPasswordResetEmail } = require('../services/emailService');

/** The headers, plain text and HTML of the last email handed to Gmail. */
const lastEmail = () => {
    const raw = Buffer.from(mockSend.mock.lastCall[0].requestBody.raw, 'base64url').toString();
    const headers = raw.split('\r\n\r\n')[0].split('\r\n');
    const boundary = raw.match(/boundary="([^"]+)"/)[1];
    const [text, html] = raw.split(`--${boundary}`).slice(1, 3)
        .map((part) => Buffer.from(part.split('\r\n\r\n')[1], 'base64').toString());
    return { headers, text, html };
};
beforeEach(() => mockSend.mockClear());

const contact = { name: 'Asha', email: 'asha@test.local', subject: 'Question', message: 'Hello' };

test('a normal contact message goes to the summit', async () => {
    expect(await sendContactEmail(contact)).toBe(true);
    const { headers, html } = lastEmail();
    expect(headers).toContain('To: summit@test.local');
    expect(headers).toContain('Subject: Website message: Question');
    expect(html).toContain('Asha');
});

test('a contact subject cannot add recipients', async () => {
    for (const subject of ['Hi\r\nBcc: stranger@test.local', 'Hi\nBcc: stranger@test.local', 'નમસ્તે\r\nBcc: stranger@test.local']) {
        await sendContactEmail({ ...contact, subject });
        expect(lastEmail().headers.filter((h) => /^(to|cc|bcc):/i.test(h))).toEqual(['To: summit@test.local']);
    }
});

test('HTML typed into the form is shown as text', async () => {
    const link = '<a href="https://bad.test">Click</a>';
    await sendContactEmail({ name: link, email: contact.email, subject: link, message: link });
    expect(lastEmail().html).not.toContain('https://bad.test">Click</a>');
    expect(lastEmail().html).not.toContain('<a href="https://bad.test');
});

test('nothing is sent to two addresses at once', async () => {
    const user = { name: 'Asha', email: 'asha@test.local,stranger@test.local', eventChoices: {} };
    expect(await sendCredentialsEmail(user, 'Abcd-1234-Efgh')).toBe(false);
    expect(mockSend).not.toHaveBeenCalled();
    expect(await sendCredentialsEmail({ ...user, email: 'asha.k+ss@test.local' }, 'Abcd-1234-Efgh')).toBe(true);
    expect(lastEmail().html).toContain('Abcd-1234-Efgh');
});

test('the welcome email has the registration ID, password and events, in both versions', async () => {
    await sendCredentialsEmail({ name: 'Asha Patel', email: 'asha@test.local', registrationId: 'SS26-042', eventChoices: { day1Workshop: 'fpga' } }, 'Abcd-1234-Efgh');
    const { headers, text, html } = lastEmail();
    expect(headers[0]).toBe('From: "Semiconductor Summit 3.0" <summit@test.local>');
    for (const body of [text, html]) {
        for (const part of ['SS26-042', 'Abcd-1234-Efgh', 'asha@test.local', 'FPGA Interfacing Workshop']) expect(body).toContain(part);
        expect(body).not.toMatch(/undefined|2\.0|2026/);
    }
});

test('a reset email says how long it works only when it expires', async () => {
    const user = { name: 'Asha', email: 'asha@test.local' };
    await sendPasswordResetEmail(user, 'Abcd-1234-Efgh', 30);
    expect(lastEmail().text).toContain('30 minutes');
    await sendPasswordResetEmail(user, 'Abcd-1234-Efgh');   // reset by faculty
    expect(lastEmail().text).not.toContain('minutes');
});
