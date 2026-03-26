const request = require('supertest');
const mongoose = require('mongoose');
const User = require('../models/User');
const { app } = require('../server');

describe('Auth API Endpoints', () => {
    // Generate random email to avoid collisions if running against local dev db
    const testEmail = `test_${Date.now()}@example.com`;
    const testPassword = 'password123';

    it('should register a new customer', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Test Customer',
                email: testEmail,
                password: testPassword,
                role: 'customer',
                phone: '1234567890'
            });

        expect(res.statusCode).toEqual(201);
        expect(res.body).toHaveProperty('success', true);
        expect(res.body).toHaveProperty('token');
        expect(res.body.user).toHaveProperty('email', testEmail);
        expect(res.body.user).toHaveProperty('role', 'customer');
    });

    it('should fail to register user with same email', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Test Customer 2',
                email: testEmail,
                password: testPassword,
                role: 'customer'
            });

        expect(res.statusCode).toEqual(400); // Or 500 depending on generic error handler catching Mongo duplicate key
        expect(res.body).toHaveProperty('success', false);
    });

    it('should login the registered user', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({
                email: testEmail,
                password: testPassword
            });

        expect(res.statusCode).toEqual(200);
        expect(res.body).toHaveProperty('success', true);
        expect(res.body).toHaveProperty('token');
    });

    it('should reject login with wrong password', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({
                email: testEmail,
                password: 'wrongpassword'
            });

        expect(res.statusCode).toEqual(401);
        expect(res.body).toHaveProperty('success', false);
    });

    // Cleanup generated user
    afterAll(async () => {
        await User.deleteOne({ email: testEmail });
    });
});
