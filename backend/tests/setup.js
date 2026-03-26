const mongoose = require('mongoose');

// Increase timeout for db ops
jest.setTimeout(30000);

// Mongoose connection mock for all tests if needed
beforeAll(async () => {
    // If we want a separate test DB:
    // const uri = process.env.MONGO_URI_TEST || 'mongodb://localhost:27017/foodtiger_test';
    // await mongoose.connect(uri);
});

afterAll(async () => {
    await mongoose.connection.close();
});

afterEach(async () => {
    // Clear mock DB collections between tests if not using real
    // const collections = mongoose.connection.collections;
    // for (const key in collections) {
    //     await collections[key].deleteMany();
    // }
    jest.clearAllMocks();
});
