const Restaurant = require('../models/Restaurant');
const ErrorResponse = require('../utils/ErrorResponse');
const asyncHandler = require('../middleware/asyncHandler');

// @desc    Get restaurant settings
// @route   GET /api/restaurant/settings
// @access  Private (Restaurant)
exports.getSettings = asyncHandler(async (req, res, next) => {
    const restaurant = req.restaurant;

    res.status(200).json({
        success: true,
        data: {
            openingHours: restaurant.openingHours || [],
            specialHours: restaurant.specialHours || [],
            deliverySettings: restaurant.deliverySettings || {},
            notificationSettings: restaurant.notificationSettings || {}
        }
    });
});

// @desc    Update opening hours
// @route   PUT /api/restaurant/settings/opening-hours
// @access  Private (Restaurant)
exports.updateOpeningHours = asyncHandler(async (req, res, next) => {
    const { openingHours } = req.body;
    const restaurant = req.restaurant;

    // Validate opening hours format
    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    
    for (const day of days) {
        if (openingHours[day]) {
            const dayHours = openingHours[day];
            
            // Validate time slots
            if (!Array.isArray(dayHours.slots)) {
                return next(new ErrorResponse(`Invalid slots format for ${day}`, 400));
            }
            
            for (const slot of dayHours.slots) {
                if (!slot.open || !slot.close) {
                    return next(new ErrorResponse(`Missing open/close time for ${day}`, 400));
                }
                
                // Validate time format (HH:MM)
                const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
                if (!timeRegex.test(slot.open) || !timeRegex.test(slot.close)) {
                    return next(new ErrorResponse(`Invalid time format for ${day}. Use HH:MM format`, 400));
                }
            }
        }
    }

    restaurant.openingHours = openingHours;
    await restaurant.save();

    res.status(200).json({
        success: true,
        data: restaurant.openingHours,
        message: 'Opening hours updated successfully'
    });
});

// @desc    Add special hours (for holidays/events)
// @route   POST /api/restaurant/settings/special-hours
// @access  Private (Restaurant)
exports.addSpecialHours = asyncHandler(async (req, res, next) => {
    const { date, isOpen, slots, reason } = req.body;
    const restaurant = req.restaurant;

    // Validate date
    if (!date) {
        return next(new ErrorResponse('Date is required', 400));
    }

    // Check if special hours already exist for this date
    const existingIndex = restaurant.specialHours?.findIndex(
        sh => new Date(sh.date).toDateString() === new Date(date).toDateString()
    );

    const specialHourEntry = {
        date: new Date(date),
        isOpen: isOpen !== undefined ? isOpen : true,
        slots: slots || [],
        reason: reason || ''
    };

    if (!restaurant.specialHours) {
        restaurant.specialHours = [];
    }

    if (existingIndex >= 0) {
        restaurant.specialHours[existingIndex] = specialHourEntry;
    } else {
        restaurant.specialHours.push(specialHourEntry);
    }

    // Sort by date
    restaurant.specialHours.sort((a, b) => new Date(a.date) - new Date(b.date));

    await restaurant.save();

    res.status(200).json({
        success: true,
        data: restaurant.specialHours,
        message: 'Special hours added successfully'
    });
});

// @desc    Remove special hours
// @route   DELETE /api/restaurant/settings/special-hours/:id
// @access  Private (Restaurant)
exports.removeSpecialHours = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const restaurant = req.restaurant;

    restaurant.specialHours = restaurant.specialHours.filter(
        sh => sh._id.toString() !== id
    );

    await restaurant.save();

    res.status(200).json({
        success: true,
        message: 'Special hours removed'
    });
});

// @desc    Update delivery settings
// @route   PUT /api/restaurant/settings/delivery
// @access  Private (Restaurant)
exports.updateDeliverySettings = asyncHandler(async (req, res, next) => {
    const { deliveryFee, minOrderAmount, maxDeliveryDistance, estimatedDeliveryTime, freeDeliveryThreshold } = req.body;
    const restaurant = req.restaurant;

    restaurant.deliverySettings = {
        deliveryFee: deliveryFee !== undefined ? deliveryFee : restaurant.deliverySettings?.deliveryFee,
        minOrderAmount: minOrderAmount !== undefined ? minOrderAmount : restaurant.deliverySettings?.minOrderAmount,
        maxDeliveryDistance: maxDeliveryDistance !== undefined ? maxDeliveryDistance : restaurant.deliverySettings?.maxDeliveryDistance,
        estimatedDeliveryTime: estimatedDeliveryTime !== undefined ? estimatedDeliveryTime : restaurant.deliverySettings?.estimatedDeliveryTime,
        freeDeliveryThreshold: freeDeliveryThreshold !== undefined ? freeDeliveryThreshold : restaurant.deliverySettings?.freeDeliveryThreshold
    };

    await restaurant.save();

    res.status(200).json({
        success: true,
        data: restaurant.deliverySettings,
        message: 'Delivery settings updated'
    });
});

// @desc    Update notification settings
// @route   PUT /api/restaurant/settings/notifications
// @access  Private (Restaurant)
exports.updateNotificationSettings = asyncHandler(async (req, res, next) => {
    const { newOrderSound, newOrderBrowser, orderUpdateEmail, dailyReportEmail, marketingEmails } = req.body;
    const restaurant = req.restaurant;

    restaurant.notificationSettings = {
        newOrderSound: newOrderSound !== undefined ? newOrderSound : true,
        newOrderBrowser: newOrderBrowser !== undefined ? newOrderBrowser : true,
        orderUpdateEmail: orderUpdateEmail !== undefined ? orderUpdateEmail : true,
        dailyReportEmail: dailyReportEmail !== undefined ? dailyReportEmail : false,
        marketingEmails: marketingEmails !== undefined ? marketingEmails : false
    };

    await restaurant.save();

    res.status(200).json({
        success: true,
        data: restaurant.notificationSettings
    });
});

// @desc    Check if restaurant is currently open
// @route   GET /api/restaurant/settings/is-open
// @access  Private (Restaurant)
exports.checkIsOpen = asyncHandler(async (req, res, next) => {
    const restaurant = req.restaurant;
    const now = new Date();
    const dayOfWeek = now.toLocaleDateString('en-US', { weekday: 'lowercase' });
    const currentTime = now.toTimeString().slice(0, 5); // HH:MM

    // Check special hours first
    const todaySpecial = restaurant.specialHours?.find(
        sh => new Date(sh.date).toDateString() === now.toDateString()
    );

    if (todaySpecial) {
        if (!todaySpecial.isOpen) {
            return res.status(200).json({
                success: true,
                data: { isOpen: false, reason: todaySpecial.reason || 'Closed today' }
            });
        }

        // Check if current time is within special hours slots
        if (todaySpecial.slots?.length > 0) {
            const isOpenNow = todaySpecial.slots.some(slot => 
                currentTime >= slot.open && currentTime <= slot.close
            );
            return res.status(200).json({
                success: true,
                data: { isOpen: isOpenNow, nextChange: getNextChangeTime(todaySpecial.slots, currentTime) }
            });
        }
    }

    // Check regular opening hours
    const dayHours = restaurant.openingHours?.[dayOfWeek];
    
    if (!dayHours || !dayHours.isOpen) {
        return res.status(200).json({
            success: true,
            data: { isOpen: false, reason: 'Closed today' }
        });
    }

    const isOpenNow = dayHours.slots?.some(slot => 
        currentTime >= slot.open && currentTime <= slot.close
    );

    res.status(200).json({
        success: true,
        data: {
            isOpen: isOpenNow,
            nextChange: getNextChangeTime(dayHours.slots, currentTime)
        }
    });
});

// Helper function to get next change time
function getNextChangeTime(slots, currentTime) {
    for (const slot of slots) {
        if (currentTime < slot.open) {
            return { action: 'open', time: slot.open };
        }
        if (currentTime >= slot.open && currentTime < slot.close) {
            return { action: 'close', time: slot.close };
        }
    }
    return null;
}

// @desc    Get upcoming holidays suggestion
// @route   GET /api/restaurant/settings/upcoming-holidays
// @access  Private (Restaurant)
exports.getUpcomingHolidays = asyncHandler(async (req, res, next) => {
    const holidays = [
        { date: '2024-03-23', name: 'Pakistan Day' },
        { date: '2024-05-01', name: 'Labour Day' },
        { date: '2024-08-14', name: 'Independence Day' },
        { date: '2024-09-11', name: 'Defense Day' },
        { date: '2024-12-25', name: 'Quaid-e-Azam Day / Christmas' },
        { date: '2024-04-10', name: 'Eid ul-Fitr (Estimated)' },
        { date: '2024-06-17', name: 'Eid ul-Adha (Estimated)' },
        { date: '2024-07-17', name: 'Ashura (Estimated)' },
        { date: '2024-09-16', name: 'Eid Milad un-Nabi (Estimated)' }
    ];

    const today = new Date();
    const upcoming = holidays
        .map(h => ({ ...h, date: new Date(h.date) }))
        .filter(h => h.date > today)
        .slice(0, 5);

    res.status(200).json({
        success: true,
        data: upcoming
    });
});

module.exports = exports;
