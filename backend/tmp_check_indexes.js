const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

const checkIndexes = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB');

        const collections = await mongoose.connection.db.listCollections().toArray();
        const restaurantColl = collections.find(c => c.name === 'restaurants');

        if (restaurantColl) {
            const indexes = await mongoose.connection.db.collection('restaurants').indexes();
            console.log('--- RESTAURANT INDEXES ---');
            console.log(JSON.stringify(indexes, null, 2));
        } else {
            console.log('Restaurants collection not found');
        }

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

checkIndexes();
