const dotenv = require('dotenv');
dotenv.config();

const mongoose = require('mongoose');
const User = require('./models/User');
const Restaurant = require('./models/Restaurant');
const MenuCategory = require('./models/MenuCategory');

const users = [
    {
        name: 'Test Customer',
        email: 'customer@foodtiger.com',
        password: 'password123',
        phone: '+923001234567',
        role: 'customer',
        isVerified: true,
        isApproved: true,
        isActive: true,
        addresses: [
            {
                label: 'Home',
                address: '123 Main Street, Gulberg III',
                city: 'Lahore',
                area: 'Gulberg',
                lat: 31.5204,
                lng: 74.3587,
                isDefault: true,
            },
        ],
    },
    {
        name: 'Test Restaurant Owner',
        email: 'restaurant@foodtiger.com',
        password: 'password123',
        phone: '+923009876543',
        role: 'restaurant',
        isVerified: true,
        isApproved: true,
        isActive: true,
    },
    {
        name: 'Admin User',
        email: 'admin@foodtiger.com',
        password: 'admin123',
        phone: '+923001111111',
        role: 'admin',
        isVerified: true,
        isApproved: true,
        isActive: true,
    },
];

const restaurants = [
    {
        name: "Hardee's - Blue Area",
        description: "Thickburger experts from the USA.",
        cuisine: ["American", "Burgers", "Fast Food"],
        phoneNumber: "051-111-222-333",
        businessEmail: "hardees@example.com",
        address: "Ground Floor, Plot 14, Blue Area",
        city: "Islamabad",
        location: { type: "Point", coordinates: [73.0652, 33.7077] },
        status: "approved",
        isApproved: true,
        isOpen: true,
        averageRating: 4.5,
        totalReviews: 120,
        priceRange: 2,
        deliveryTime: "25-30 min",
        deliveryFee: 50,
        minimumOrder: 200,
        tags: ["Offers", "Top Rated"],
        coverImage: { url: "https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&q=80&w=800" }
    },
    {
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
        deliveryTime: "30-40 min",
        deliveryFee: 0,
        minimumOrder: 150,
        tags: ["Best Seller", "Free Delivery"],
        coverImage: { url: "https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&q=80&w=800" }
    }
];

const menuData = [
    {
        name: "Burgers",
        items: [
            { name: "Famous Star With Cheese", description: "Our charbroiled beef patty with melted American cheese.", price: 750, isPopular: true },
            { name: "Super Star", description: "Two charbroiled beef patties with melted American cheese.", price: 1150, isPopular: true }
        ]
    },
    {
        name: "Deals",
        items: [
            { name: "Savour Pulao Deal", description: "Single Pulao with 2 Shami Kabab.", price: 450, isPopular: true },
            { name: "Family Pack", description: "Double Pulao with 4 Shami Kabab.", price: 850, isPopular: false }
        ]
    }
];

const seedDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('MongoDB connected for seeding...');

        // Clear existing data
        await User.deleteMany({});
        await Restaurant.deleteMany({});
        await MenuCategory.deleteMany({});
        console.log('Cleared existing data');

        // Create users
        const createdUsers = [];
        for (const userData of users) {
            const user = await User.create(userData);
            createdUsers.push(user);
            console.log(`Created ${user.role}: ${user.email}`);
        }

        const owner = createdUsers.find(u => u.role === 'restaurant');

        // Create restaurants and their menus
        for (let i = 0; i < restaurants.length; i++) {
            const resData = { ...restaurants[i], owner: owner._id };
            const restaurant = await Restaurant.create(resData);
            console.log(`Created restaurant: ${restaurant.name}`);

            // Create some menu categories for this restaurant
            const cat = menuData[i % menuData.length];
            await MenuCategory.create({
                restaurant: restaurant._id,
                name: cat.name,
                order: 1,
                items: cat.items
            });
            console.log(`Created category: ${cat.name} for ${restaurant.name}`);
        }

        console.log('\n✅ Database seeded successfully!\n');
        process.exit(0);
    } catch (err) {
        console.error('Seeding error:', err.message);
        process.exit(1);
    }
};

seedDB();
