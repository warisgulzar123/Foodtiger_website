/**
 * Karachi Location Constants for Frontend
 * FoodTiger is limited to Karachi, Pakistan only
 */

// Karachi Boundaries
export const KARACHI_BOUNDARIES = {
    north: 25.1,
    south: 24.7,
    east: 67.3,
    west: 66.8,
};

// Karachi Center (for map defaults)
export const KARACHI_CENTER = {
    lat: 24.8607,
    lng: 67.0011,
};

// Karachi Areas grouped by zone for dropdown
export const KARACHI_AREAS_BY_ZONE = {
    'South Karachi': [
        'DHA Phase 1',
        'DHA Phase 2',
        'DHA Phase 3',
        'DHA Phase 4',
        'DHA Phase 5',
        'DHA Phase 6',
        'DHA Phase 7',
        'DHA Phase 8',
        'Clifton',
        'Clifton Cantonment',
        'Defence Housing Authority',
        'Dolmen Mall Clifton',
        'Ocean Mall Clifton',
    ],
    'Central Karachi': [
        'Saddar',
        'Saddar Town',
        'PECHS Block 1-6',
        'PECHS Block 7-12',
        'Tariq Road',
        'Bahadurabad',
        'Garden',
        'Atrium Mall',
        'Jamshed Town',
    ],
    'East Karachi': [
        'Gulshan-e-Iqbal Block 1-5',
        'Gulshan-e-Iqbal Block 6-13',
        'Gulistan-e-Jauhar Block 1-10',
        'Gulistan-e-Jauhar Block 11-20',
        'Korangi Industrial Area',
        'Korangi Town',
        'Landhi',
        'Malir',
        'Malir Cantonment',
        'Shah Faisal Colony',
        'Airport Area',
        'Karsaz',
        'University Road',
        'Lucky One Mall Area',
    ],
    'North Karachi': [
        'North Nazimabad Block A-F',
        'North Nazimabad Block G-L',
        'Nazimabad Block 1-5',
        'FB Area Block 1-10',
        'FB Area Block 11-20',
        'Liaquatabad',
        'North Karachi',
        'New Karachi',
        'Gulberg',
    ],
    'West Karachi': [
        'Sindh Industrial Trading Estate (SITE)',
        'Baldia Town',
        'Orangi Town',
    ],
};

// Flat list of all areas
export const KARACHI_AREAS = Object.values(KARACHI_AREAS_BY_ZONE).flat().sort();

// Area coordinates mapping
export const AREA_COORDINATES = {
    // DHA Phases
    'DHA Phase 1': { lat: 24.8070, lng: 67.0500 },
    'DHA Phase 2': { lat: 24.8000, lng: 67.0600 },
    'DHA Phase 3': { lat: 24.7930, lng: 67.0700 },
    'DHA Phase 4': { lat: 24.7860, lng: 67.0800 },
    'DHA Phase 5': { lat: 24.7790, lng: 67.0900 },
    'DHA Phase 6': { lat: 24.7720, lng: 67.1000 },
    'DHA Phase 7': { lat: 24.7650, lng: 67.1100 },
    'DHA Phase 8': { lat: 24.7580, lng: 67.1200 },
    
    // Clifton & Saddar
    'Clifton': { lat: 24.8050, lng: 67.0300 },
    'Saddar': { lat: 24.8600, lng: 67.0100 },
    'Saddar Town': { lat: 24.8550, lng: 67.0050 },
    
    // Gulshan & Gulistan
    'Gulshan-e-Iqbal Block 1-5': { lat: 24.9150, lng: 67.0700 },
    'Gulshan-e-Iqbal Block 6-13': { lat: 24.9200, lng: 67.0900 },
    'Gulistan-e-Jauhar Block 1-10': { lat: 24.9300, lng: 67.1200 },
    'Gulistan-e-Jauhar Block 11-20': { lat: 24.9400, lng: 67.1400 },
    
    // Nazimabad Areas
    'North Nazimabad Block A-F': { lat: 24.9400, lng: 67.0500 },
    'North Nazimabad Block G-L': { lat: 24.9500, lng: 67.0600 },
    'Nazimabad Block 1-5': { lat: 24.9200, lng: 67.0300 },
    
    // Korangi & Landhi
    'Korangi Industrial Area': { lat: 24.8200, lng: 67.1300 },
    'Korangi Town': { lat: 24.8100, lng: 67.1400 },
    'Landhi': { lat: 24.8400, lng: 67.1900 },
    
    // Malir & Shah Faisal
    'Malir': { lat: 24.9500, lng: 67.2000 },
    'Malir Cantonment': { lat: 24.9400, lng: 67.1800 },
    'Shah Faisal Colony': { lat: 24.8700, lng: 67.1700 },
    
    // Airport & PECHS
    'Airport Area': { lat: 24.9000, lng: 67.1600 },
    'PECHS Block 1-6': { lat: 24.8700, lng: 67.0500 },
    'PECHS Block 7-12': { lat: 24.8800, lng: 67.0600 },
    
    // Tariq Road & Bahadurabad
    'Tariq Road': { lat: 24.8750, lng: 67.0400 },
    'Bahadurabad': { lat: 24.8900, lng: 67.0600 },
    
    // Karsaz & University Road
    'Karsaz': { lat: 24.8800, lng: 67.1000 },
    'University Road': { lat: 24.9200, lng: 67.1000 },
    
    // FB Area & Liaquatabad
    'FB Area Block 1-10': { lat: 24.9200, lng: 67.0100 },
    'FB Area Block 11-20': { lat: 24.9300, lng: 67.0200 },
    'Liaquatabad': { lat: 24.9100, lng: 67.0200 },
    
    // Additional Areas
    'Defence Housing Authority': { lat: 24.7950, lng: 67.0850 },
    'Clifton Cantonment': { lat: 24.8100, lng: 67.0250 },
    'Sindh Industrial Trading Estate (SITE)': { lat: 24.8600, lng: 66.9800 },
    'Baldia Town': { lat: 24.8800, lng: 66.9500 },
    'Orangi Town': { lat: 24.9200, lng: 66.9500 },
    'North Karachi': { lat: 24.9700, lng: 67.0500 },
    'New Karachi': { lat: 24.9800, lng: 67.0600 },
    'Garden': { lat: 24.8700, lng: 67.0000 },
    'Jamshed Town': { lat: 24.8900, lng: 67.0700 },
    'Gulberg': { lat: 24.9100, lng: 67.0500 },
    'Lucky One Mall Area': { lat: 24.9130, lng: 67.0890 },
    'Dolmen Mall Clifton': { lat: 24.8010, lng: 67.0300 },
    'Ocean Mall Clifton': { lat: 24.8030, lng: 67.0320 },
    'Atrium Mall': { lat: 24.8650, lng: 67.0200 },
};

/**
 * Check if coordinates are within Karachi boundaries
 */
export const isWithinKarachi = (lat, lng) => {
    return (
        lat >= KARACHI_BOUNDARIES.south &&
        lat <= KARACHI_BOUNDARIES.north &&
        lng >= KARACHI_BOUNDARIES.west &&
        lng <= KARACHI_BOUNDARIES.east
    );
};

/**
 * Get area name from coordinates (nearest match)
 */
export const getAreaFromCoords = (lat, lng) => {
    if (!isWithinKarachi(lat, lng)) return null;
    
    let closestArea = null;
    let minDistance = Infinity;
    
    for (const [areaName, coords] of Object.entries(AREA_COORDINATES)) {
        const distance = Math.sqrt(
            Math.pow(lat - coords.lat, 2) + Math.pow(lng - coords.lng, 2)
        );
        
        if (distance < minDistance) {
            minDistance = distance;
            closestArea = areaName;
        }
    }
    
    // Only return if within reasonable distance
    if (minDistance < 0.05) {
        return closestArea;
    }
    
    return 'Karachi';
};

/**
 * Get coordinates for an area name
 */
export const getAreaCoords = (areaName) => {
    return AREA_COORDINATES[areaName] || null;
};

/**
 * Calculate distance between two points (in km)
 */
export const calculateDistance = (point1, point2) => {
    const R = 6371;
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
 * Format address for display
 */
export const formatKarachiAddress = (address) => {
    if (!address) return '';
    
    const parts = [];
    if (address.label) parts.push(address.label);
    if (address.address) parts.push(address.address);
    parts.push('Karachi, Pakistan');
    
    return parts.join(', ');
};

/**
 * Default location for new users (Karachi center)
 */
export const DEFAULT_LOCATION = {
    label: 'Select your area',
    address: 'Karachi, Pakistan',
    lat: KARACHI_CENTER.lat,
    lng: KARACHI_CENTER.lng,
    city: 'Karachi',
};

export default {
    KARACHI_BOUNDARIES,
    KARACHI_CENTER,
    KARACHI_AREAS,
    KARACHI_AREAS_BY_ZONE,
    AREA_COORDINATES,
    isWithinKarachi,
    getAreaFromCoords,
    getAreaCoords,
    calculateDistance,
    formatKarachiAddress,
    DEFAULT_LOCATION,
};
