const express = require('express');
const request = require('supertest');
const rejectOperators = require('../middleware/rejectOperators');

const app = express();
app.use(express.json());
app.use(rejectOperators);
app.all('/', (req, res) => res.json({ ok: true }));

describe('rejectOperators', () => {
    it('rejects MongoDB operators in the body, at any depth', async () => {
        expect((await request(app).post('/').send({ token: { $ne: null } })).status).toBe(400);
        expect((await request(app).post('/').send({ a: [{ b: { $gt: '' } }] })).status).toBe(400);
    });

    it('rejects MongoDB operators in the query string', async () => {
        expect((await request(app).get('/?status[$ne]=x')).status).toBe(400);
    });

    it('allows normal values, including ones with a dollar sign', async () => {
        const body = { amount: '$5', list: [1, null], nested: { ok: true } };
        expect((await request(app).post('/').send(body)).status).toBe(200);
        expect((await request(app).get('/?search=$5')).status).toBe(200);
    });
});
