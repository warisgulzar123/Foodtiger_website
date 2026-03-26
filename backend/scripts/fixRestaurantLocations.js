/**
 * Migration Script: Fix Restaurant Locations
 * Updates restaurants with missing/invalid coordinates
 * Run with: node backend/scripts/fixRestaurantLocations.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const Restaurant = require('../models/Restaurant');
const { getAreaCoords, KARACHI_CENTER } = require('../utils/karachiLocations');

const fixRestaurantLocations = async () => {
    try {
        // Connect to MongoDB
        console.log('🔌 Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 30000,
        });
        console.log('✅ Connected to MongoDB');

        // Find restaurants with missing or invalid coordinates
        const restaurants = await Restaurant.find({
            $or: [
                { 'location.coordinates': { $exists: false } },
                { 'location.coordinates': [0, 0] },
                { 'location.coordinates': [null, null] },
                { 'location.coordinates.0': 0, 'location.coordinates.1': 0 },
            ]
        });

        console.log(`\n📊 Found ${restaurants.length} restaurants with missing/invalid coordinates\n`);

        if (restaurants.length === 0) {
            console.log('✅ All restaurants have valid coordinates!');
            process.exit(0);
        }

        let updated = 0;
        let skipped = 0;

        for (const restaurant of restaurants) {
            console.log(`\n🍽️ Processing: ${restaurant.name}`);
            console.log(`   Address: ${restaurant.address}`);
            console.log(`   City: ${restaurant.city}`);
            console.log(`   Current coords: ${JSON.stringify(restaurant.location?.coordinates)}`);

            // Try to find coordinates from address or city
            let coordinates = [KARACHI_CENTER.lng, KARACHI_CENTER.lat];
            
            // Try matching address to area name
            const fullAddress = `${restaurant.address || ''} ${restaurant.city || ''}`.trim();
            const areaCoords = getAreaCoords(fullAddress) || getAreaCoords(restaurant.city);

            if (areaCoords) {
                coordinates = [areaCoords.lng, areaCoords.lat];
                console.log(`   📍 Found coordinates for: "${fullAddress}" → [${coordinates[0]}, ${coordinates[1]}]`);
            } else {
                console.log(`   ⚠️ No area match found, using Karachi center: [${coordinates[0]}, ${coordinates[1]}]`);
            }

            // Update the restaurant
            restaurant.location = {
                type: 'Point',
                coordinates: coordinates
            };

            await restaurant.save();
            console.log(`   ✅ Updated!`);
            updated++;
        }

        console.log(`\n========================================`);
        console.log(`✅ Migration Complete!`);
        console.log(`   Updated: ${updated}`);
        console.log(`   Skipped: ${skipped}`);
        console.log(`========================================\n`);

        process.exit(0);
    } catch (error) {
        console.error('❌ Migration Error:', error);
        process.exit(1);
    }
};

// Run the migration
fixRestaurantLocations();
