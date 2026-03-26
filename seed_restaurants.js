const mongoose = require('mongoose');
require('dotenv').config({ path: './backend/.env' });
const Restaurant = require('./backend/models/Restaurant');
const User = require('./backend/models/User');

const seedRestaurants = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB Atlas...');

        // Find an admin user to own the restaurants (or current user)
        let owner = await User.findOne({ role: 'admin' });
        if (!owner) {
            owner = await User.findOne();
        }

        if (!owner) {
            console.error('No users found to assign as restaurant owners. Create a user first.');
            process.exit(1);
        }

        const restaurants = [
            {
                owner: owner._id,
                name: "The Pizza Company - Blue Area",
                description: "Authentic Italian pizzas and artisanal pasta.",
                cuisine: ["Italian", "Pizza", "Pasta"],
                phoneNumber: "051-111-222-333",
                businessEmail: "pizzaco@example.com",
                address: "Ground Floor, Plot 14, Blue Area, Sector G-7/2",
                city: "Islamabad",
                location: { type: "Point", coordinates: [73.0652, 33.7077] },
                status: "approved",
                isApproved: true,
                isOpen: true,
                averageRating: 4.5,
                totalReviews: 120,
                priceRange: 2,
                deliveryTime: "25-40 min",
                deliveryFee: 0,
                tags: ["Offers", "Free Delivery"]
            },
            {
                owner: owner._id,
                name: "Savour Foods",
                description: "Famous Pulao and Kabab in Islamabad.",
                cuisine: ["Pakistani", "Rice", "BBQ"],
                phoneNumber: "051-222-333-444",
                businessEmail: "savour@example.com",
                address: "8, Blue Area, Sector G-6/2",
                city: "Islamabad",
                location: { type: "Point", coordinates: [73.0784, 33.7297] },
                status: "approved",
                isApproved: true,
                isOpen: true,
                averageRating: 4.8,
                totalReviews: 5000,
                priceRange: 1,
                deliveryTime: "30-45 min",
                deliveryFee: 50,
                tags: ["Best Seller", "Popular"]
            },
            {
                owner: owner._id,
                name: "Hardee's - G-11",
                description: "Thickburger experts from the USA.",
                cuisine: ["American", "Burgers", "Fast Food"],
                phoneNumber: "051-333-444-555",
                businessEmail: "hardees@example.com",
                address: "G-11 Markaz, Service Road W",
                city: "Islamabad",
                location: { type: "Point", coordinates: [72.9984, 33.6821] },
                status: "approved",
                isApproved: true,
                isOpen: true,
                averageRating: 4.3,
                totalReviews: 850,
                priceRange: 2,
                deliveryTime: "20-35 min",
                deliveryFee: 80,
                tags: ["Up to 15% OFF", "Top Rated"]
            }
        ];

        // Only insert if they don't exist by name
        for (let r of restaurants) {
            const exists = await Restaurant.findOne({ name: r.name });
            if (!exists) {
                await Restaurant.create(r);
                console.log(`Seeded: ${r.name}`);
            } else {
                console.log(`Exists: ${r.name}`);
                // Ensure approved status
                exists.status = 'approved';
                exists.isApproved = true;
                await exists.save();
            }
        }

        console.log('Seeding complete.');
        process.exit(0);
    } catch (err) {
        console.error('SEED_ERROR:', err);
        process.exit(1);
    }
}

seedRestaurants();
