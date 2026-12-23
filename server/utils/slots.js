/**
 * Runs at most `max` jobs at the same time; the rest wait their turn.
 * Keeps a rush of registrations from overloading Razorpay or the server's memory.
 *   const run = createSlots(5);  await run(() => work());
 */
const createSlots = (max) => {
    let running = 0;
    const waiting = [];
    return async (job) => {
        if (running >= max) await new Promise((resolve) => waiting.push(resolve));
        else running++;
        try {
            return await job();
        } finally {
            const next = waiting.shift();
            if (next) next();   // hands this slot straight to the next in line
            else running--;
        }
    };
};

module.exports = { createSlots };
