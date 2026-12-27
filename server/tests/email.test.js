/** Emails must reach only the intended person, whatever someone types in a form. */
process.env.EMAIL_USER = 'summit@test.local';
process.env.GMAIL_CLIENT_ID = process.env.GMAIL_CLIENT_SECRET = process.env.GMAIL_REFRESH_TOKEN = 'test';
delete process.env.EMAIL_DRY_RUN;

const mockSend = jest.fn().mockResolvedValue({});
jest.mock('googleapis', () => ({
    google: {
        auth: { OAuth2: class { setCredentials() {} } },
        gmail: () => ({ users: { messages: { send: (...args) => mockSend(...args) } } }),
    },
}));
const { sendContactEmail, sendCredentialsEmail } = require('../services/emailService');

/** The headers and the readable HTML of the last email handed to Gmail. */
const lastEmail = () => {
    const raw = Buffer.from(mockSend.mock.lastCall[0].requestBody.raw, 'base64url').toString();
    const [headers, , body] = raw.split('\r\n\r\n');
    return { headers: headers.split('\r\n'), html: Buffer.from(raw.split('\r\n\r\n')[2] || body, 'base64').toString() };
};
beforeEach(() => mockSend.mockClear());

const contact = { name: 'Asha', email: 'asha@test.local', subject: 'Question', message: 'Hello' };

test('a normal contact message goes to the summit', async () => {
    expect(await sendContactEmail(contact)).toBe(true);
    const { headers, html } = lastEmail();
    expect(headers).toContain('To: summit@test.local');
    expect(headers).toContain('Subject: [Semicon Summit] Contact: Question');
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
