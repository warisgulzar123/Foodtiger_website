const Restaurant = require('../models/Restaurant');
const MenuCategory = require('../models/MenuCategory');
const redis = require('../config/redis');

// @desc    Search restaurants and menu items
// @route   GET /api/search
// @access  Public
exports.search = async (req, res, next) => {
    try {
        const { q, lat, lng, radius = 5, cuisine, minRating, sort } = req.query;

        if (!q || q.length < 2) {
            return res.status(400).json({
                success: false,
                error: 'Search query must be at least 2 characters'
            });
        }

        // Check cache
        const cacheKey = `search:${q}:${lat}:${lng}:${cuisine}:${minRating}:${sort}`;
        const cached = await redis.get(cacheKey);
        if (cached) {
            return res.status(200).json({
                success: true,
                cached: true,
                data: JSON.parse(cached)
            });
        }

        // Build restaurant search query
        const restaurantQuery = {
            $or: [
                { name: { $regex: q, $options: 'i' } },
                { cuisine: { $regex: q, $options: 'i' } },
                { description: { $regex: q, $options: 'i' } },
                { tags: { $regex: q, $options: 'i' } }
            ],
            isApproved: true,
            isOpen: true
        };

        if (cuisine) {
            restaurantQuery.cuisine = { $in: [new RegExp(cuisine, 'i')] };
        }

        if (minRating) {
            restaurantQuery.averageRating = { $gte: parseFloat(minRating) };
        }

        // Sort options
        let sortOption = {};
        switch (sort) {
            case 'rating':
                sortOption = { averageRating: -1 };
                break;
            case 'delivery_time':
                sortOption = { deliveryTime: 1 };
                break;
            case 'delivery_fee':
                sortOption = { deliveryFee: 1 };
                break;
            default:
                sortOption = { averageRating: -1 };
        }

        // Find restaurants
        let restaurants = await Restaurant.find(restaurantQuery)
            .select('name description cuisine logo coverImage averageRating totalReviews deliveryTime deliveryFee minimumOrder isOpen location')
            .sort(sortOption)
            .limit(20);

        // Filter by location if coordinates provided
        if (lat && lng) {
            restaurants = restaurants.filter(r => {
                if (!r.location?.coordinates) return true;
                const distance = getDistance(
                    parseFloat(lat), parseFloat(lng),
                    r.location.coordinates[1], r.location.coordinates[0]
                );
                return distance <= radius * 1000; // Convert km to meters
            });
        }

        // Search menu items
        const menuItems = await MenuCategory.aggregate([
            { $unwind: '$items' },
            {
                $match: {
                    'items.name': { $regex: q, $options: 'i' },
                    'items.isAvailable': true
                }
            },
            {
                $lookup: {
                    from: 'restaurants',
                    localField: 'restaurant',
                    foreignField: '_id',
                    as: 'restaurantInfo'
                }
            },
            { $unwind: '$restaurantInfo' },
            {
                $match: {
                    'restaurantInfo.isApproved': true,
                    'restaurantInfo.isOpen': true
                }
            },
            {
                $project: {
                    _id: 0,
                    itemId: '$items._id',
                    name: '$items.name',
                    description: '$items.description',
                    price: '$items.price',
                    image: '$items.image',
                    restaurantId: '$restaurant',
                    restaurantName: '$restaurantInfo.name',
                    restaurantLogo: '$restaurantInfo.logo'
                }
            },
            { $limit: 15 }
        ]);

        const result = {
            restaurants,
            menuItems,
            query: q,
            total: restaurants.length + menuItems.length
        };

        // Cache for 2 minutes
        await redis.setex(cacheKey, 120, JSON.stringify(result));

        res.status(200).json({
            success: true,
            data: result
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Get search suggestions (autocomplete)
// @route   GET /api/search/suggestions
// @access  Public
exports.getSuggestions = async (req, res, next) => {
    try {
        const { q } = req.query;

        if (!q || q.length < 2) {
            return res.status(200).json({
                success: true,
                data: { restaurants: [], cuisines: [], dishes: [] }
            });
        }

        // Check cache
        const cacheKey = `suggestions:${q}`;
        const cached = await redis.get(cacheKey);
        if (cached) {
            return res.status(200).json({
                success: true,
                cached: true,
                data: JSON.parse(cached)
            });
        }

        // Get restaurant name suggestions
        const restaurants = await Restaurant.find({
            name: { $regex: q, $options: 'i' },
            isApproved: true
        })
        .select('name cuisine')
        .limit(5);

        // Get unique cuisines
        const cuisineResults = await Restaurant.aggregate([
            { $unwind: '$cuisine' },
            { $match: { cuisine: { $regex: q, $options: 'i' }, isApproved: true } },
            { $group: { _id: '$cuisine' } },
            { $limit: 5 }
        ]);

        // Get dish suggestions from menu items
        const dishResults = await MenuCategory.aggregate([
            { $unwind: '$items' },
            {
                $match: {
                    'items.name': { $regex: q, $options: 'i' },
                    'items.isAvailable': true
                }
            },
            {
                $group: { _id: '$items.name' }
            },
            { $limit: 5 }
        ]);

        const suggestions = {
            restaurants: restaurants.map(r => ({ name: r.name, cuisine: r.cuisine })),
            cuisines: cuisineResults.map(c => c._id),
            dishes: dishResults.map(d => d._id)
        };

        // Cache for 5 minutes
        await redis.setex(cacheKey, 300, JSON.stringify(suggestions));

        res.status(200).json({
            success: true,
            data: suggestions
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Get popular searches
// @route   GET /api/search/popular
// @access  Public
exports.getPopularSearches = async (req, res, next) => {
    try {
        // Check cache
        const cached = await redis.get('search:popular');
        if (cached) {
            return res.status(200).json({
                success: true,
                data: JSON.parse(cached)
            });
        }

        // Get popular cuisines
        const popularCuisines = await Restaurant.aggregate([
            { $unwind: '$cuisine' },
            { $match: { isApproved: true, isOpen: true } },
            { $group: { _id: '$cuisine', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 10 }
        ]);

        // Get top rated restaurants
        const topRestaurants = await Restaurant.find({
            isApproved: true,
            averageRating: { $gte: 4 }
        })
        .select('name logo averageRating cuisine')
        .sort('-averageRating -totalReviews')
        .limit(8);

        const popular = {
            cuisines: popularCuisines.map(c => ({ name: c._id, count: c.count })),
            restaurants: topRestaurants
        };

        // Cache for 1 hour
        await redis.setex('search:popular', 3600, JSON.stringify(popular));

        res.status(200).json({
            success: true,
            data: popular
        });
    } catch (err) {
        next(err);
    }
};

// Helper function to calculate distance between two points
function getDistance(lat1, lon1, lat2, lon2) {
    const R = 6371000; // Earth's radius in meters
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function toRad(deg) {
    return deg * (Math.PI / 180);
}
