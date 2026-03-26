/**
 * Script to fix missing Restaurant profiles for restaurant users
 * Run with: node backend/scripts/fixRestaurantProfile.js
 */

require('dotenv').config({ path: __dirname + '/../.env' });
const mongoose = require('mongoose');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');

const fixRestaurantProfiles = async () => {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGO_URI);
        console.log('📦 Connected to MongoDB');

        // Show all existing restaurants
        const allRestaurants = await Restaurant.find({}).populate('owner', 'name email role');
        console.log(`\n📊 Current Restaurants in DB: ${allRestaurants.length}`);
        allRestaurants.forEach((r, i) => {
            console.log(`  ${i + 1}. ${r.name} - Status: ${r.status} - Owner: ${r.owner?.email || 'N/A'}`);
        });

        // Find all restaurant users
        const restaurantUsers = await User.find({ role: 'restaurant' });
        console.log(`\n📊 Found ${restaurantUsers.length} restaurant users`);

        let created = 0;
        let skipped = 0;
        let errors = 0;

        for (const user of restaurantUsers) {
            // Check if Restaurant document exists
            const existingRestaurant = await Restaurant.findOne({ owner: user._id });

            if (existingRestaurant) {
                console.log(`  ✓ ${user.email} - Restaurant exists (status: ${existingRestaurant.status})`);
                skipped++;
                continue;
            }

            // Create missing Restaurant document
            console.log(`  ⚠️ ${user.email} - No Restaurant found, creating...`);
            
            try {
                // Generate unique businessEmail to avoid duplicate error
                const uniqueEmail = `restaurant_${Date.now()}_${user.email}`;
                
                const restaurant = await Restaurant.create({
                    owner: user._id,
                    name: user.name || 'My Restaurant',
                    description: 'Restaurant description pending update',
                    email: user.email,
                    businessEmail: uniqueEmail,  // Unique email to avoid constraint
                    phone: user.phone || '0000000000',
                    phoneNumber: user.phone || '0000000000',
                    cuisine: ['General'],
                    address: 'Address to be updated',
                    city: 'City to be updated',
                    location: {
                        type: 'Point',
                        coordinates: [0, 0]
                    },
                    status: 'pending',
                    averageRating: 0,
                    totalReviews: 0
                });

                console.log(`  ✅ Created Restaurant for ${user.email} (ID: ${restaurant._id})`);
                
                // Update user status to pending if not already
                if (user.status !== 'pending') {
                    user.status = 'pending';
                    await user.save();
                    console.log(`  📝 Updated user status to 'pending'`);
                }
                
                created++;
            } catch (createError) {
                console.error(`  ❌ Failed to create restaurant for ${user.email}:`, createError.message);
                errors++;
            }
        }

        console.log('\n========================================');
        console.log(`✅ Created: ${created} restaurant profiles`);
        console.log(`⏭️ Skipped: ${skipped} (already had profiles)`);
        console.log(`❌ Errors: ${errors}`);
        console.log('========================================\n');

        // Show all restaurants now
        const finalRestaurants = await Restaurant.find({}).populate('owner', 'name email');
        console.log('📋 Final Restaurant List:');
        finalRestaurants.forEach((r, i) => {
            console.log(`  ${i + 1}. ${r.name} - Status: ${r.status} - Owner: ${r.owner?.email}`);
        });

        // Count pending for admin
        const pendingCount = await Restaurant.countDocuments({ status: 'pending' });
        console.log(`\n🎯 Pending restaurants for admin approval: ${pendingCount}`);

        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
    }
};

fixRestaurantProfiles();
