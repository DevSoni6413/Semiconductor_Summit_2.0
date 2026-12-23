/**
 * Registration IDs (SS26-001, SS26-002, …) from a counter in the database.
 * The database adds one and returns the number in a single step, so hundreds of
 * people registering at the same moment each get their own ID.
 */
const mongoose = require('mongoose');
const User = require('../models/User');

const PREFIX = 'SS26-';
const counters = () => mongoose.connection.collection('counters');

/** Moves the counter up to the highest ID already in use (never down). */
const syncCounter = async () => {
    const [top] = await User.aggregate([
        { $match: { registrationId: { $regex: `^${PREFIX}\\d+$` } } },
        { $group: { _id: null, max: { $max: { $toInt: { $substrCP: ['$registrationId', PREFIX.length, 10] } } } } },
    ]);
    await counters().updateOne({ _id: 'registrationId' }, { $max: { seq: top?.max || 0 } }, { upsert: true });
};

let synced = null;
const nextRegistrationId = async () => {
    synced ??= syncCounter().catch((err) => { synced = null; throw err; });
    await synced;
    const counter = await counters().findOneAndUpdate(
        { _id: 'registrationId' }, { $inc: { seq: 1 } }, { returnDocument: 'after', upsert: true });
    return `${PREFIX}${String(counter.seq).padStart(3, '0')}`;
};

/** Gives the user a registration ID and saves them, in one write. */
const saveWithRegistrationId = async (user) => {
    for (let attempt = 1; ; attempt++) {
        user.registrationId = await nextRegistrationId();
        try {
            return await user.save();
        } catch (err) {
            // Only if IDs were edited by hand in the database: catch up and try again
            if (err.code !== 11000 || !err.keyPattern?.registrationId || attempt >= 3) throw err;
            synced = null;
        }
    }
};

module.exports = { nextRegistrationId, saveWithRegistrationId };
