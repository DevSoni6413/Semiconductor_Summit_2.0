/**
 * A pretend Google for tests on this computer only: signs its own tokens and makes the
 * Google library trust them instead of Google's. The live server never loads this file.
 */
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { google } = require('googleapis');

const CLIENT_ID = 'local-test-client';
const keys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });

const useFakeGoogle = () => {
    google.auth.OAuth2.prototype.getFederatedSignonCertsAsync = async () => ({ certs: { test: keys.publicKey }, format: 'PEM' });
};

const PEOPLE = {
    faculty: { name: 'Dr. Kavya Desai', email: 'kavyadesai.ec@charusat.ac.in', hd: 'charusat.ac.in' },
    student: { name: 'Student Patel', email: '22ec048@charusat.ac.in', hd: 'charusat.ac.in' },
    gmail: { name: 'Dr. Fake', email: 'dr.fake@gmail.com' },
};

const signToken = (person, { key = keys.privateKey, ...claims } = {}) => jwt.sign(
    { iss: 'https://accounts.google.com', aud: CLIENT_ID, sub: person.email, email_verified: true, ...person, ...claims },
    key, { algorithm: 'RS256', keyid: 'test', ...(claims.exp ? {} : { expiresIn: '1h' }) });

module.exports = { CLIENT_ID, PEOPLE, signToken, useFakeGoogle };
