/**
 * Atomic changes to Lot.availableSpaces. Each one is a single conditional
 * update, so simultaneous requests can't overbook a lot.
 */

const Lot = require('../models/lot');

/** Take one space. Returns the updated lot, or null if the lot is full. */
const claimSpace = (lotId) => Lot.findOneAndUpdate(
    { _id: lotId, availableSpaces: { $gt: 0 } },
    { $inc: { availableSpaces: -1 } },
    { new: true }
);

/** Give one space back, never going above the lot's total. */
const releaseSpace = (lotId) => Lot.findOneAndUpdate(
    { _id: lotId, $expr: { $lt: ['$availableSpaces', '$totalSpaces'] } },
    { $inc: { availableSpaces: 1 } },
    { new: true }
);

module.exports = { claimSpace, releaseSpace };
