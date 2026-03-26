// Haversine formula to calculate distance between two points
export const calculateDistance = (lat1, lon1, lat2, lon2) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
    
    const R = 6371; // Radius of the earth in km
    const dLat = deg2rad(lat2 - lat1);
    const dLon = deg2rad(lon2 - lon1);
    const a = 
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * 
        Math.sin(dLon / 2) * Math.sin(dLon / 2); 
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); 
    const distance = R * c; // Distance in km
    return Math.round(distance * 10) / 10;
};

export const deg2rad = (deg) => {
    return deg * (Math.PI / 180);
};

// Calculate ETA based on distance and average speed (30 km/h for city traffic)
export const calculateETA = (distance) => {
    if (!distance) return 0;
    const speedKmPerHour = 30;
    const hours = distance / speedKmPerHour;
    const minutes = Math.ceil(hours * 60);
    return minutes;
};

// Format distance for display
export const formatDistance = (distance) => {
    if (!distance) return '0 km';
    if (distance < 1) {
        return `${Math.round(distance * 1000)} m`;
    }
    return `${distance} km`;
};

// Format ETA for display
export const formatETA = (minutes) => {
    if (!minutes) return '0 min';
    if (minutes < 60) {
        return `${minutes} min`;
    }
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
};
