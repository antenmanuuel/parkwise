/**
 * Sync the official SBU parking lots (data/sbuParkingLots.json) into the database.
 *
 * - Upserts every lot by lotId, keeping the current availableSpaces of existing lots
 *   (capped at the new totalSpaces) so live occupancy isn't reset.
 * - Removes the old placeholder seed lots (LOT001-LOT010) unless a reservation
 *   still references them.
 *
 * Usage: npm run sync:lots
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Lot = require('../models/lot');
const Reservation = require('../models/reservation');
const lots = require('../data/sbuParkingLots.json');

const PLACEHOLDER_LOT_ID = /^LOT\d{3}$/;

async function syncLots() {
    await mongoose.connect(process.env.MONGODB_URI);

    let created = 0;
    let updated = 0;
    for (const lotData of lots) {
        const existing = await Lot.findOne({ lotId: lotData.lotId });
        if (existing) {
            const { availableSpaces, ...rest } = lotData;
            existing.set(rest);
            existing.availableSpaces = Math.min(existing.availableSpaces, lotData.totalSpaces);
            await existing.save();
            updated++;
        } else {
            await Lot.create(lotData);
            created++;
        }
    }
    console.log(`Lots created: ${created}, updated: ${updated}`);

    const placeholders = await Lot.find({ lotId: PLACEHOLDER_LOT_ID });
    for (const lot of placeholders) {
        const inUse = await Reservation.exists({ lotId: lot._id });
        if (inUse) {
            console.log(`Kept placeholder ${lot.lotId} (${lot.name}): it has reservations`);
        } else {
            await lot.deleteOne();
            console.log(`Removed placeholder ${lot.lotId} (${lot.name})`);
        }
    }

    await mongoose.disconnect();
}

syncLots().catch(async (error) => {
    console.error('Lot sync failed:', error);
    await mongoose.disconnect();
    process.exit(1);
});
