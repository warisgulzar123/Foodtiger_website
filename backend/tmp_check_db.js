const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

const checkDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('MongoDB Connected');

        const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));
        const users = await User.find({}).limit(10);

        console.log('--- USERS ---');
        users.forEach(u => {
            console.log(`ID: ${u._id}, Name: ${u.name}, Email: ${u.email}, Role: ${u.role}`);
        });

        const Restaurant = mongoose.model('Restaurant', new mongoose.Schema({}, { strict: false }));
        const count = await Restaurant.countDocuments();
        console.log(`\nTotal Restaurants: ${count}`);

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

checkDB();
