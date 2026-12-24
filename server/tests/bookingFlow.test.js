// Runs the real booking code against an in-memory MongoDB. Only Stripe, auth and email are faked.
const mockCharges = [];
const mockRefunds = [];
let mockDecline = false;
jest.mock('stripe', () => () => ({
    paymentIntents: {
        create: async (options) => {
            if (mockDecline) throw new Error('Your card was declined.');
            const intent = { id: `pi_${mockCharges.length + 1}`, status: 'succeeded', amount: options.amount };
            mockCharges.push(intent);
            return intent;
        },
        cancel: async () => ({})
    },
    refunds: {
        create: async ({ payment_intent, amount }) => {
            const charge = mockCharges.find(item => item.id === payment_intent);
            const refund = { id: `re_${payment_intent}`, status: 'succeeded', amount: amount ?? charge.amount };
            mockRefunds.push({ payment_intent, amount: refund.amount });
            return refund;
        }
    }
}));
jest.mock('../middleware/auth', () => ({
    verifyToken: (req, res, next) => {
        req.user = { userId: req.headers['x-user'] };
        next();
    }
}));
jest.mock('../services/emailService', () => ({
    sendReservationConfirmation: async () => ({ success: true })
}));

const request = require('supertest');
const express = require('express');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../models/users');
const Lot = require('../models/lot');
const Permit = require('../models/permits');
const Reservation = require('../models/reservation');
const { updateExpiredReservations } = require('../utils/reservationUtils');

const app = express();
app.use(express.json());
app.use('/api/reservations', require('../routes/reservations'));

const card = { paymentMethodId: 'pm_test' };
const vehicleInfo = {
    plateNumber: 'ABC123', state: 'NY', make: 'Toyota', model: 'Camry', color: 'Blue', bodyType: 'Sedan', year: '2020'
};
// 7 January 2030 is a Monday
const monday = (hour) => new Date(2030, 0, 7, hour);

let mongoServer;
let userCount = 0;
const createUser = () => {
    userCount += 1;
    return User.create({
        firstName: 'Test', lastName: 'User', email: `user${userCount}@example.com`, password: 'password123',
        sbuId: String(100000000 + userCount), userType: 'student', isApproved: true
    });
};
const createLot = (fields = {}) => Lot.create({
    lotId: `LOT-${new mongoose.Types.ObjectId()}`, name: 'Test Lot', address: '1 Test Rd',
    location: { latitude: 40.9, longitude: -73.1 }, totalSpaces: 5, availableSpaces: 5,
    permitTypes: ['Visitor'], rateType: 'Hourly', hourlyRate: 2.5, features: { isMetered: true }, ...fields
});
const post = (user, path, body) => request(app).post(`/api/reservations${path}`).set('x-user', user.id).send(body);
const book = (user, lot, body = {}) => post(user, '', {
    lotId: lot.id, startTime: monday(10), endTime: monday(12), permitType: lot.permitTypes[0], vehicleInfo, ...body
});
const spacesLeft = async (lot) => (await Lot.findById(lot.id)).availableSpaces;

beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
});

beforeEach(async () => {
    jest.spyOn(console, 'log').mockImplementation(() => { });
    jest.spyOn(console, 'error').mockImplementation(() => { });
    mockCharges.length = 0;
    mockRefunds.length = 0;
    mockDecline = false;
    await mongoose.connection.dropDatabase();
});

test('simultaneous bookings never exceed the spaces in a lot', async () => {
    const lot = await createLot();
    const users = await Promise.all(Array.from({ length: 20 }, createUser));

    const responses = await Promise.all(users.map(user => book(user, lot, { paymentInfo: card })));

    expect(responses.filter(res => res.status === 201)).toHaveLength(5);
    expect(await Reservation.countDocuments()).toBe(5);
    expect(await spacesLeft(lot)).toBe(0);
    expect(mockCharges).toHaveLength(5); // nobody is charged for a space they didn't get
});

test('a paid booking without a card is refused', async () => {
    const lot = await createLot();
    const user = await createUser();

    expect((await book(user, lot)).status).toBe(402);
    expect((await book(user, lot, { paymentInfo: { paymentMethod: 'solar' } })).status).toBe(402);
    expect((await book(user, lot, { isFreeReservation: true })).status).toBe(402);
    expect(await Reservation.countDocuments()).toBe(0);
    expect(await spacesLeft(lot)).toBe(5);
});

test('a booking must end after it starts', async () => {
    const res = await book(await createUser(), await createLot(), { endTime: monday(9) });
    expect(res.status).toBe(400);
});

test('a weekend booking is free', async () => {
    const res = await book(await createUser(), await createLot(), {
        startTime: new Date(2030, 0, 5, 10), endTime: new Date(2030, 0, 5, 12)
    });
    expect(res.status).toBe(201);
    expect(res.body.data.reservation.totalPrice).toBe(0);
});

test('a declined card releases the space', async () => {
    const lot = await createLot();
    mockDecline = true;
    expect((await book(await createUser(), lot, { paymentInfo: card })).status).toBe(400);
    expect(await spacesLeft(lot)).toBe(5);
});

test('a failure after payment refunds the card and releases the space', async () => {
    const lot = await createLot();
    jest.spyOn(Reservation.prototype, 'save').mockRejectedValue(new Error('database error'));
    expect((await book(await createUser(), lot, { paymentInfo: card })).status).toBe(500);
    expect(mockRefunds).toEqual([{ payment_intent: 'pi_1', amount: 500 }]);
    expect(await spacesLeft(lot)).toBe(5);
});

test('booking a permit lot creates the permit, whatever its type is called', async () => {
    const lot = await createLot({ rateType: 'Permit-based', semesterRate: 90, permitTypes: ['Resident Zone 3'], features: {} });
    const user = await createUser();

    const res = await book(user, lot, { paymentInfo: card });

    expect(res.status).toBe(201);
    expect(mockCharges[0].amount).toBe(9000);
    expect(await Permit.findOne({ userId: user.id })).toMatchObject({ permitType: 'Resident Zone 3', status: 'active' });
});

test('extending costs money during metered hours, and cancelling refunds every payment', async () => {
    const lot = await createLot();
    const user = await createUser();
    const { reservationId } = (await book(user, lot, { paymentInfo: card })).body.data.reservation;

    expect((await post(user, `/${reservationId}/extend`, { additionalHours: 2 })).status).toBe(402);
    expect((await post(user, `/${reservationId}/extend`, { additionalHours: 2, ...card })).status).toBe(200);

    const cancelled = await post(user, `/${reservationId}/cancel`, {});
    expect(cancelled.body.data.refund.amount).toBe(10);
    expect(mockRefunds).toEqual([{ payment_intent: 'pi_1', amount: 500 }, { payment_intent: 'pi_2', amount: 500 }]);
    expect(await spacesLeft(lot)).toBe(5);
});

test('extending past 7pm is free', async () => {
    const user = await createUser();
    const booked = await book(user, await createLot(), { startTime: monday(18), endTime: monday(19), paymentInfo: card });
    const res = await post(user, `/${booked.body.data.reservation.reservationId}/extend`, { additionalHours: 2 });
    expect(res.status).toBe(200);
    expect(res.body.data.extension.additionalPrice).toBe(0);
});

test('expired reservations give their space back once', async () => {
    const lot = await createLot();
    const user = await createUser();
    await book(user, lot, { paymentInfo: card });
    await Reservation.updateMany({}, { startTime: new Date(2020, 0, 6, 10), endTime: new Date(2020, 0, 6, 12) });
    expect(await spacesLeft(lot)).toBe(4);

    await Promise.all([updateExpiredReservations(), updateExpiredReservations()]);

    expect((await Reservation.findOne()).status).toBe('completed');
    expect(await spacesLeft(lot)).toBe(5);
});

test('a permit lot only sells the permits it accepts', async () => {
    const lot = await createLot({ rateType: 'Permit-based', semesterRate: 90, permitTypes: ['Resident Zone 3'], features: {} });
    const res = await book(await createUser(), lot, { permitType: 'Faculty/Staff Red Zone', paymentInfo: card });
    expect(res.status).toBe(400);
    expect(mockCharges).toHaveLength(0);
});

test('a reservation can be at most 7 days long', async () => {
    const lot = await createLot();
    const user = await createUser();
    expect((await book(user, lot, { endTime: new Date(9999, 0, 1), paymentInfo: card })).status).toBe(400);

    const { reservationId } = (await book(user, lot, { paymentInfo: card })).body.data.reservation;
    expect((await post(user, `/${reservationId}/extend`, { additionalHours: 1e6, ...card })).status).toBe(400);
});

test('weekdays are charged even if the booking starts on a weekend', async () => {
    const user = await createUser();
    const sunday = { startTime: new Date(2030, 0, 6, 10), endTime: new Date(2030, 0, 6, 12) };
    const booked = await book(user, await createLot(), sunday);
    const { reservationId } = booked.body.data.reservation;
    expect((await post(user, `/${reservationId}/extend`, { additionalHours: 24 })).status).toBe(402);

    const res = await book(await createUser(), await createLot(), { ...sunday, endTime: monday(12) });
    expect(res.status).toBe(402);
});

test('a free weekend in a permit lot cannot be extended into the week without a permit', async () => {
    const lot = await createLot({ rateType: 'Permit-based', semesterRate: 90, features: {} });
    const user = await createUser();
    const booked = await book(user, lot, { startTime: new Date(2030, 0, 6, 10), endTime: new Date(2030, 0, 6, 12) });
    const res = await post(user, `/${booked.body.data.reservation.reservationId}/extend`, { additionalHours: 24 });
    expect(res.status).toBe(400);
});

test('cancelling twice at once refunds and frees the space only once', async () => {
    const lot = await createLot({ availableSpaces: 3 });
    const user = await createUser();
    const { reservationId } = (await book(user, lot, { paymentInfo: card })).body.data.reservation;

    const responses = await Promise.all([1, 2, 3].map(() => post(user, `/${reservationId}/cancel`, {})));

    expect(responses.filter(res => res.status === 200)).toHaveLength(1);
    expect(mockRefunds).toHaveLength(1);
    expect(await spacesLeft(lot)).toBe(3);
});

test("a booking can't use another user's car", async () => {
    const lot = await createLot();
    const owner = await createUser();
    await book(owner, lot, { paymentInfo: card });
    const { vehicleInfo: carId } = await Reservation.findOne({ user: owner.id });

    const res = await book(await createUser(), lot, { vehicleInfo: { carId: String(carId) }, paymentInfo: card });
    expect(res.status).toBe(400);
});

test('extending a weekend into the week needs a permit for that lot, not just any permit', async () => {
    const lot = await createLot({ rateType: 'Permit-based', semesterRate: 90, permitTypes: ['Resident Zone 3'], features: {} });
    const lotFor = (type) => createLot({ rateType: 'Permit-based', semesterRate: 90, permitTypes: [type], features: {} });
    const extendWithPermit = async (type) => {
        const user = await createUser();
        // Buying a space in a permit lot also creates that permit, which outlives the reservation
        const bought = await book(user, await lotFor(type), { paymentInfo: card });
        await post(user, `/${bought.body.data.reservation.reservationId}/cancel`, {});
        expect(await Permit.countDocuments({ userId: user.id, status: 'active', permitType: type })).toBe(1);
        const booked = await book(user, lot, { startTime: new Date(2030, 0, 12, 17), endTime: new Date(2030, 0, 12, 19) });
        expect(booked.status).toBe(201);
        return post(user, `/${booked.body.data.reservation.reservationId}/extend`, { additionalHours: 48 });
    };

    expect((await extendWithPermit('Commuter Core')).status).toBe(400);
    expect((await extendWithPermit('Resident Zone 3')).status).toBe(200);
});

test('a malformed cancel reason still frees the space', async () => {
    const lot = await createLot({ availableSpaces: 3 });
    const user = await createUser();
    const { reservationId } = (await book(user, lot, { paymentInfo: card })).body.data.reservation;

    const res = await post(user, `/${reservationId}/cancel`, { reason: { bad: true } });

    expect(res.status).toBe(200);
    expect(await spacesLeft(lot)).toBe(3);
    expect((await Reservation.findOne({ reservationId })).cancelReason).toBe('User cancelled');
});
