/**
 * Pakistan Location Constants for Frontend
 * FoodTiger delivers across Pakistan
 */

// Pakistan Boundaries (approximate)
export const PAKISTAN_BOUNDARIES = {
    north: 37.0,
    south: 23.5,
    east: 77.0,
    west: 60.5,
};

// Pakistan Center (for map defaults)
export const PAKISTAN_CENTER = {
    lat: 30.3753,
    lng: 69.3451,
};

// Major Cities with coordinates
export const PAKISTAN_CITIES = {
    'Karachi': { lat: 24.8607, lng: 67.0011, province: 'Sindh' },
    'Lahore': { lat: 31.5204, lng: 74.3587, province: 'Punjab' },
    'Islamabad': { lat: 33.6844, lng: 73.0479, province: 'Federal' },
    'Rawalpindi': { lat: 33.5651, lng: 73.0169, province: 'Punjab' },
    'Faisalabad': { lat: 31.4504, lng: 73.1350, province: 'Punjab' },
    'Multan': { lat: 30.1575, lng: 71.5249, province: 'Punjab' },
    'Peshawar': { lat: 34.0151, lng: 71.5249, province: 'KPK' },
    'Quetta': { lat: 30.1792, lng: 66.9750, province: 'Balochistan' },
    'Sialkot': { lat: 32.5245, lng: 74.3529, province: 'Punjab' },
    'Gujranwala': { lat: 32.1617, lng: 74.1883, province: 'Punjab' },
    'Hyderabad': { lat: 25.3960, lng: 68.3578, province: 'Sindh' },
    'Sukkur': { lat: 27.7052, lng: 68.8461, province: 'Sindh' },
    'Bahawalpur': { lat: 29.3979, lng: 71.6750, province: 'Punjab' },
    'Sargodha': { lat: 32.0836, lng: 72.6667, province: 'Punjab' },
    'Sahiwal': { lat: 30.6586, lng: 73.1086, province: 'Punjab' },
    'Rahim Yar Khan': { lat: 28.4189, lng: 70.2997, province: 'Punjab' },
    'Okara': { lat: 30.8082, lng: 73.4458, province: 'Punjab' },
    'Wah Cantt': { lat: 33.7500, lng: 72.7833, province: 'Punjab' },
    'Dera Ghazi Khan': { lat: 30.0500, lng: 70.9000, province: 'Punjab' },
    'Abbottabad': { lat: 34.1460, lng: 73.2110, province: 'KPK' },
    'Mardan': { lat: 34.1980, lng: 72.0447, province: 'KPK' },
    'Mingora': { lat: 34.7450, lng: 72.3600, province: 'KPK' },
    'Larkana': { lat: 27.5600, lng: 68.2100, province: 'Sindh' },
    'Nawabshah': { lat: 26.2500, lng: 68.4167, province: 'Sindh' },
    'Mirpur Khas': { lat: 25.5333, lng: 69.0167, province: 'Sindh' },
    'Jhang': { lat: 31.3000, lng: 72.3000, province: 'Punjab' },
    'Kasur': { lat: 31.1167, lng: 74.4500, province: 'Punjab' },
    'Sheikhupura': { lat: 31.7167, lng: 73.9833, province: 'Punjab' },
    'Gujrat': { lat: 32.5667, lng: 74.0833, province: 'Punjab' },
    'Muzaffarabad': { lat: 34.3500, lng: 73.4667, province: 'AJK' },
    'Gilgit': { lat: 35.9200, lng: 74.3500, province: 'GB' },
};

// Areas by city
export const CITY_AREAS = {
    'Karachi': {
        'South Karachi': [
            'DHA Phase 1', 'DHA Phase 2', 'DHA Phase 3', 'DHA Phase 4', 'DHA Phase 5',
            'DHA Phase 6', 'DHA Phase 7', 'DHA Phase 8', 'Clifton', 'Clifton Cantonment',
            'Defence Housing Authority', 'Dolmen Mall Clifton', 'Ocean Mall Clifton',
        ],
        'Central Karachi': [
            'Saddar', 'Saddar Town', 'PECHS Block 1-6', 'PECHS Block 7-12', 'Tariq Road',
            'Bahadurabad', 'Garden', 'Atrium Mall', 'Jamshed Town',
        ],
        'East Karachi': [
            'Gulshan-e-Iqbal Block 1-5', 'Gulshan-e-Iqbal Block 6-13',
            'Gulistan-e-Jauhar Block 1-10', 'Gulistan-e-Jauhar Block 11-20',
            'Korangi Industrial Area', 'Korangi Town', 'Landhi', 'Malir',
            'Malir Cantonment', 'Shah Faisal Colony', 'Airport Area', 'Karsaz',
            'University Road', 'Lucky One Mall Area',
        ],
        'North Karachi': [
            'North Nazimabad Block A-F', 'North Nazimabad Block G-L',
            'Nazimabad Block 1-5', 'FB Area Block 1-10', 'FB Area Block 11-20',
            'Liaquatabad', 'North Karachi', 'New Karachi', 'Gulberg',
        ],
        'West Karachi': [
            'Sindh Industrial Trading Estate (SITE)', 'Baldia Town', 'Orangi Town',
        ],
    },
    'Lahore': {
        'Central Lahore': [
            'Gulberg', 'Model Town', 'Garden Town', 'Faisal Town', 'Muslim Town',
            'Johar Town', 'DHA Phase 1-5', 'DHA Phase 6-10', 'Cantt',
        ],
        'East Lahore': [
            'Defence Housing Authority', 'Bahria Town', 'Valencia Town',
            'Wapda Town', 'Pak Arab Society', 'State Life Housing Society',
        ],
        'North Lahore': [
            'Shadman', 'Samanabad', 'Gowalmandi', 'Bhati Gate', 'Mochi Gate',
        ],
        'South Lahore': [
            'Raiwind', 'LDA City', 'Lake City', 'Bahria Orchard',
        ],
    },
    'Islamabad': {
        'Islamabad Sectors': [
            'F-6', 'F-7', 'F-8', 'F-10', 'F-11', 'F-12', 'G-6', 'G-7', 'G-8', 'G-9', 'G-10', 'G-11',
            'I-8', 'I-9', 'I-10', 'E-11', 'D-12', 'C-12', 'B-17', 'Bahria Town', 'DHA Islamabad',
        ],
    },
    'Rawalpindi': {
        'Rawalpindi Areas': [
            'Saddar', 'Raja Bazaar', 'Commercial Market', 'Satellite Town',
            'Askari', 'Westridge', 'Chaklala', 'Gulraiz', 'Bahria Town',
        ],
    },
    'Faisalabad': {
        'Faisalabad Areas': [
            'Gulberg', 'People Colony', 'Madina Town', 'Jinnah Town',
            'Lyallpur Town', 'Iqbal Town', 'D-Type Colony', 'Samanabad',
        ],
    },
    'Multan': {
        'Multan Areas': [
            'Cantt', 'Gulgasht Colony', 'Bukhari Colony', 'Shah Rukn-e-Alam',
            'Mumtazabad', 'New Multan', 'Wapda Town',
        ],
    },
    'Peshawar': {
        'Peshawar Areas': [
            'Cantt', 'University Town', 'Hayatabad', 'Jahangirabad',
            'Dalazak Road', 'Ring Road', 'Warsak Road',
        ],
    },
    'Quetta': {
        'Quetta Areas': [
            'Cantt', 'Jinnah Town', 'Sariab Road', 'Prince Road',
            'Zarghoon Road', 'Airport Road',
        ],
    },
    'Hyderabad': {
        'Hyderabad Areas': [
            'Cantt', 'Latifabad', 'Qasimabad', 'Hirabad', 'Saddar',
        ],
    },
};

// Get flat list of all cities
export const ALL_CITIES = Object.keys(PAKISTAN_CITIES).sort();

// Get cities by province
export const CITIES_BY_PROVINCE = {
    'Punjab': Object.entries(PAKISTAN_CITIES).filter(([, data]) => data.province === 'Punjab').map(([name]) => name).sort(),
    'Sindh': Object.entries(PAKISTAN_CITIES).filter(([, data]) => data.province === 'Sindh').map(([name]) => name).sort(),
    'KPK': Object.entries(PAKISTAN_CITIES).filter(([, data]) => data.province === 'KPK').map(([name]) => name).sort(),
    'Balochistan': Object.entries(PAKISTAN_CITIES).filter(([, data]) => data.province === 'Balochistan').map(([name]) => name).sort(),
    'Federal': ['Islamabad'],
    'AJK': ['Muzaffarabad'],
    'GB': ['Gilgit'],
};

/**
 * Check if coordinates are within Pakistan boundaries
 */
export const isWithinPakistan = (lat, lng) => {
    return (
        lat >= PAKISTAN_BOUNDARIES.south &&
        lat <= PAKISTAN_BOUNDARIES.north &&
        lng >= PAKISTAN_BOUNDARIES.west &&
        lng <= PAKISTAN_BOUNDARIES.east
    );
};

/**
 * Get nearest city from coordinates
 */
export const getCityFromCoords = (lat, lng) => {
    if (!isWithinPakistan(lat, lng)) return null;
    
    let closestCity = null;
    let minDistance = Infinity;
    
    for (const [cityName, data] of Object.entries(PAKISTAN_CITIES)) {
        const distance = Math.sqrt(
            Math.pow(lat - data.lat, 2) + Math.pow(lng - data.lng, 2)
        );
        
        if (distance < minDistance) {
            minDistance = distance;
            closestCity = cityName;
        }
    }
    
    // Return city if within reasonable distance (~100km)
    if (minDistance < 1.0) {
        return closestCity;
    }
    
    return closestCity; // Return nearest city anyway
};

/**
 * Get coordinates for a city
 */
export const getCityCoords = (cityName) => {
    return PAKISTAN_CITIES[cityName] || null;
};

/**
 * Get areas for a city
 */
export const getCityAreas = (cityName) => {
    const areas = CITY_AREAS[cityName];
    if (!areas) return [];
    return Object.values(areas).flat().sort();
};

/**
 * Get areas grouped by zone for a city
 */
export const getCityAreasByZone = (cityName) => {
    return CITY_AREAS[cityName] || {};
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
export const formatPakistanAddress = (address) => {
    if (!address) return '';
    
    const parts = [];
    if (address.label) parts.push(address.label);
    if (address.address) parts.push(address.address);
    if (address.area) parts.push(address.area);
    if (address.city) parts.push(address.city);
    parts.push('Pakistan');
    
    return parts.join(', ');
};

/**
 * Default location for new users (Pakistan center)
 */
export const DEFAULT_LOCATION = {
    label: 'Select your location',
    address: 'Pakistan',
    lat: PAKISTAN_CENTER.lat,
    lng: PAKISTAN_CENTER.lng,
    city: '',
};

export default {
    PAKISTAN_BOUNDARIES,
    PAKISTAN_CENTER,
    PAKISTAN_CITIES,
    CITY_AREAS,
    ALL_CITIES,
    CITIES_BY_PROVINCE,
    isWithinPakistan,
    getCityFromCoords,
    getCityCoords,
    getCityAreas,
    getCityAreasByZone,
    calculateDistance,
    formatPakistanAddress,
    DEFAULT_LOCATION,
};
