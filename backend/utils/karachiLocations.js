/**
 * Karachi Location Constants and Utilities
 * FoodTiger is limited to Karachi, Pakistan only
 */

// Karachi Boundaries
const KARACHI_BOUNDARIES = {
    north: 25.1,    // 25.1° N
    south: 24.7,    // 24.7° N
    east: 67.3,     // 67.3° E
    west: 66.8,     // 66.8° E
};

// Karachi Center (for map defaults)
const KARACHI_CENTER = {
    lat: 24.8607,
    lng: 67.0011,
};

// Karachi Areas with approximate coordinates
const KARACHI_AREAS = [
    // DHA Phases
    { name: 'DHA Phase 1', lat: 24.8070, lng: 67.0500, zone: 'south' },
    { name: 'DHA Phase 2', lat: 24.8000, lng: 67.0600, zone: 'south' },
    { name: 'DHA Phase 3', lat: 24.7930, lng: 67.0700, zone: 'south' },
    { name: 'DHA Phase 4', lat: 24.7860, lng: 67.0800, zone: 'south' },
    { name: 'DHA Phase 5', lat: 24.7790, lng: 67.0900, zone: 'south' },
    { name: 'DHA Phase 6', lat: 24.7720, lng: 67.1000, zone: 'south' },
    { name: 'DHA Phase 7', lat: 24.7650, lng: 67.1100, zone: 'south' },
    { name: 'DHA Phase 8', lat: 24.7580, lng: 67.1200, zone: 'south' },
    
    // Clifton & Saddar
    { name: 'Clifton', lat: 24.8050, lng: 67.0300, zone: 'south' },
    { name: 'Saddar', lat: 24.8600, lng: 67.0100, zone: 'central' },
    { name: 'Saddar Town', lat: 24.8550, lng: 67.0050, zone: 'central' },
    
    // Gulshan & Gulistan
    { name: 'Gulshan-e-Iqbal Block 1-5', lat: 24.9150, lng: 67.0700, zone: 'east' },
    { name: 'Gulshan-e-Iqbal Block 6-13', lat: 24.9200, lng: 67.0900, zone: 'east' },
    { name: 'Gulistan-e-Jauhar Block 1-10', lat: 24.9300, lng: 67.1200, zone: 'east' },
    { name: 'Gulistan-e-Jauhar Block 11-20', lat: 24.9400, lng: 67.1400, zone: 'east' },
    
    // Nazimabad Areas
    { name: 'North Nazimabad Block A-F', lat: 24.9400, lng: 67.0500, zone: 'north' },
    { name: 'North Nazimabad Block G-L', lat: 24.9500, lng: 67.0600, zone: 'north' },
    { name: 'Nazimabad Block 1-5', lat: 24.9200, lng: 67.0300, zone: 'north' },
    
    // Korangi & Landhi
    { name: 'Korangi Industrial Area', lat: 24.8200, lng: 67.1300, zone: 'east' },
    { name: 'Korangi Town', lat: 24.8100, lng: 67.1400, zone: 'east' },
    { name: 'Landhi', lat: 24.8400, lng: 67.1900, zone: 'east' },
    
    // Malir & Shah Faisal
    { name: 'Malir', lat: 24.9500, lng: 67.2000, zone: 'east' },
    { name: 'Malir Cantonment', lat: 24.9400, lng: 67.1800, zone: 'east' },
    { name: 'Shah Faisal Colony', lat: 24.8700, lng: 67.1700, zone: 'east' },
    
    // Airport & PECHS
    { name: 'Airport Area', lat: 24.9000, lng: 67.1600, zone: 'east' },
    { name: 'PECHS Block 1-6', lat: 24.8700, lng: 67.0500, zone: 'central' },
    { name: 'PECHS Block 7-12', lat: 24.8800, lng: 67.0600, zone: 'central' },
    
    // Tariq Road & Bahadurabad
    { name: 'Tariq Road', lat: 24.8750, lng: 67.0400, zone: 'central' },
    { name: 'Bahadurabad', lat: 24.8900, lng: 67.0600, zone: 'central' },
    
    // Karsaz & University Road
    { name: 'Karsaz', lat: 24.8800, lng: 67.1000, zone: 'east' },
    { name: 'University Road', lat: 24.9200, lng: 67.1000, zone: 'east' },
    
    // FB Area & Liaquatabad
    { name: 'FB Area Block 1-10', lat: 24.9200, lng: 67.0100, zone: 'north' },
    { name: 'FB Area Block 11-20', lat: 24.9300, lng: 67.0200, zone: 'north' },
    { name: 'Liaquatabad', lat: 24.9100, lng: 67.0200, zone: 'north' },
    
    // Additional Areas
    { name: 'Defence Housing Authority', lat: 24.7950, lng: 67.0850, zone: 'south' },
    { name: 'Clifton Cantonment', lat: 24.8100, lng: 67.0250, zone: 'south' },
    { name: 'Sindh Industrial Trading Estate (SITE)', lat: 24.8600, lng: 66.9800, zone: 'west' },
    { name: 'Baldia Town', lat: 24.8800, lng: 66.9500, zone: 'west' },
    { name: 'Orangi Town', lat: 24.9200, lng: 66.9500, zone: 'west' },
    { name: 'North Karachi', lat: 24.9700, lng: 67.0500, zone: 'north' },
    { name: 'New Karachi', lat: 24.9800, lng: 67.0600, zone: 'north' },
    { name: 'Garden', lat: 24.8700, lng: 67.0000, zone: 'central' },
    { name: 'Jamshed Town', lat: 24.8900, lng: 67.0700, zone: 'east' },
    { name: 'Gulberg', lat: 24.9100, lng: 67.0500, zone: 'north' },
    { name: 'Lucky One Mall Area', lat: 24.9130, lng: 67.0890, zone: 'east' },
    { name: 'Dolmen Mall Clifton', lat: 24.8010, lng: 67.0300, zone: 'south' },
    { name: 'Ocean Mall Clifton', lat: 24.8030, lng: 67.0320, zone: 'south' },
    { name: 'Atrium Mall', lat: 24.8650, lng: 67.0200, zone: 'central' },
];

// Zone-based delivery fees (in PKR)
const ZONE_DELIVERY_FEES = {
    same_zone: 50,
    adjacent_zone: 75,
    cross_zone: 100,
};

// Zone adjacency map
const ZONE_ADJACENCY = {
    'north': ['central', 'east'],
    'central': ['north', 'south', 'east', 'west'],
    'south': ['central', 'east'],
    'east': ['north', 'central', 'south'],
    'west': ['central'],
};

/**
 * Check if coordinates are within Karachi boundaries
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @returns {boolean}
 */
const isWithinKarachi = (lat, lng) => {
    return (
        lat >= KARACHI_BOUNDARIES.south &&
        lat <= KARACHI_BOUNDARIES.north &&
        lng >= KARACHI_BOUNDARIES.west &&
        lng <= KARACHI_BOUNDARIES.east
    );
};

/**
 * Get area name from coordinates
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @returns {string|null} - Area name or null if not found
 */
const getAreaFromCoords = (lat, lng) => {
    if (!isWithinKarachi(lat, lng)) return null;
    
    let closestArea = null;
    let minDistance = Infinity;
    
    for (const area of KARACHI_AREAS) {
        const distance = Math.sqrt(
            Math.pow(lat - area.lat, 2) + Math.pow(lng - area.lng, 2)
        );
        
        if (distance < minDistance) {
            minDistance = distance;
            closestArea = area.name;
        }
    }
    
    // Only return if within reasonable distance (approximately 5km)
    if (minDistance < 0.05) {
        return closestArea;
    }
    
    return 'Karachi'; // Generic fallback
};

/**
 * Get zone from coordinates
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @returns {string|null} - Zone name or null
 */
const getZoneFromCoords = (lat, lng) => {
    const area = KARACHI_AREAS.find(a => {
        const distance = Math.sqrt(
            Math.pow(lat - a.lat, 2) + Math.pow(lng - a.lng, 2)
        );
        return distance < 0.03;
    });
    
    return area?.zone || null;
};

/**
 * Calculate delivery fee between two points
 * @param {Object} pickup - { lat, lng }
 * @param {Object} dropoff - { lat, lng }
 * @returns {number} - Delivery fee in PKR
 */
const calculateDeliveryFee = (pickup, dropoff) => {
    const pickupZone = getZoneFromCoords(pickup.lat, pickup.lng);
    const dropoffZone = getZoneFromCoords(dropoff.lat, dropoff.lng);
    
    if (!pickupZone || !dropoffZone) {
        return 100; // Default fee if zones unknown
    }
    
    if (pickupZone === dropoffZone) {
        return ZONE_DELIVERY_FEES.same_zone;
    }
    
    if (ZONE_ADJACENCY[pickupZone]?.includes(dropoffZone)) {
        return ZONE_DELIVERY_FEES.adjacent_zone;
    }
    
    return ZONE_DELIVERY_FEES.cross_zone;
};

/**
 * Get all area names for dropdown
 * @returns {string[]}
 */
const getAllAreas = () => {
    return KARACHI_AREAS.map(a => a.name).sort();
};

/**
 * Get areas by zone
 * @param {string} zone - Zone name
 * @returns {string[]}
 */
const getAreasByZone = (zone) => {
    return KARACHI_AREAS
        .filter(a => a.zone === zone)
        .map(a => a.name)
        .sort();
};

/**
 * Get area coordinates by name (supports partial matching)
 * @param {string} areaName - Area name or address containing area name
 * @returns {Object|null} - { lat, lng, zone } or null
 */
const getAreaCoords = (areaName) => {
    if (!areaName) return null;
    
    const searchStr = areaName.toLowerCase().trim();
    
    // First try exact match
    let area = KARACHI_AREAS.find(a => 
        a.name.toLowerCase() === searchStr
    );
    
    // If no exact match, try partial match (area name contained in search string)
    if (!area) {
        area = KARACHI_AREAS.find(a => 
            searchStr.includes(a.name.toLowerCase()) || 
            a.name.toLowerCase().includes(searchStr)
        );
    }
    
    // Try matching individual words for common areas
    if (!area) {
        const words = searchStr.split(/[\s,]+/).filter(w => w.length > 3);
        for (const word of words) {
            area = KARACHI_AREAS.find(a => 
                a.name.toLowerCase().includes(word)
            );
            if (area) break;
        }
    }
    
    return area ? { lat: area.lat, lng: area.lng, zone: area.zone } : null;
};

/**
 * Calculate distance between two points (in km)
 * @param {Object} point1 - { lat, lng }
 * @param {Object} point2 - { lat, lng }
 * @returns {number} - Distance in km
 */
const calculateDistance = (point1, point2) => {
    const R = 6371; // Earth's radius in km
    const dLat = (point2.lat - point1.lat) * Math.PI / 180;
    const dLng = (point2.lng - point1.lng) * Math.PI / 180;
    const a = 
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(point1.lat * Math.PI / 180) * 
        Math.cos(point2.lat * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

/**
 * Validate address is within Karachi
 * @param {Object} address - Address object with coordinates
 * @returns {Object} - { valid: boolean, error?: string, area?: string }
 */
const validateKarachiAddress = (address) => {
    if (!address.lat || !address.lng) {
        return { valid: false, error: 'Location coordinates are required' };
    }
    
    if (!isWithinKarachi(address.lat, address.lng)) {
        return { 
            valid: false, 
            error: 'FoodTiger is currently available in Karachi only. Please select a location within Karachi.' 
        };
    }
    
    const area = getAreaFromCoords(address.lat, address.lng);
    
    return { valid: true, area };
};

module.exports = {
    KARACHI_BOUNDARIES,
    KARACHI_CENTER,
    KARACHI_AREAS,
    ZONE_DELIVERY_FEES,
    ZONE_ADJACENCY,
    isWithinKarachi,
    getAreaFromCoords,
    getZoneFromCoords,
    calculateDeliveryFee,
    getAllAreas,
    getAreasByZone,
    getAreaCoords,
    calculateDistance,
    validateKarachiAddress,
};
