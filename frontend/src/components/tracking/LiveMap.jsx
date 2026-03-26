import { useEffect, useRef, useCallback, useState } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { motion, AnimatePresence } from 'framer-motion';
import { FiNavigation, FiClock, FiMapPin, FiPhone, FiMessageCircle, FiTruck } from 'react-icons/fi';
import 'leaflet/dist/leaflet.css';

// Fix for default marker icons in Leaflet with webpack
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png',
    iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
});

// Custom marker icons
const createCustomIcon = (color, size = 24) => {
    return L.divIcon({
        className: 'custom-marker',
        html: `<div style="background-color: ${color}; width: ${size}px; height: ${size}px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3);"></div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
    });
};

// Animated bike icon for rider
const createBikeIcon = (heading = 0) => {
    return L.divIcon({
        className: 'bike-marker',
        html: `
            <div style="
                width: 40px;
                height: 40px;
                display: flex;
                align-items: center;
                justify-content: center;
                background: linear-gradient(135deg, #22C55E 0%, #16A34A 100%);
                border-radius: 50%;
                border: 3px solid white;
                box-shadow: 0 4px 12px rgba(34, 197, 94, 0.4);
                transform: rotate(${heading}deg);
                transition: transform 0.3s ease;
            ">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="5" cy="17" r="3"/>
                    <circle cx="19" cy="17" r="3"/>
                    <path d="M12 17V5l4 4"/>
                    <path d="M12 17l-4-4"/>
                </svg>
            </div>
        `,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
    });
};

const customerIcon = createCustomIcon('#FF2B85', 24);
const restaurantIcon = createCustomIcon('#FF2B85', 20);

// Component to update map view when rider moves
const MapUpdater = ({ center, bounds }) => {
    const map = useMap();
    
    useEffect(() => {
        if (bounds) {
            map.fitBounds(bounds, { padding: [50, 50] });
        } else if (center) {
            map.setView(center, 15);
        }
    }, [center, bounds, map]);
    
    return null;
};

const LiveMap = ({ 
    riderLocation, 
    restaurantLocation, 
    customerLocation, 
    orderStatus,
    rider,
    className = '' 
}) => {
    // Default center (Karachi - Clifton area)
    const defaultCenter = [24.8385, 67.0317]; // Clifton, Karachi
    
    // Countdown timer state
    const [countdown, setCountdown] = useState(0);
    
    // Karachi bounds to restrict map view
    const karachiBounds = [
        [24.7, 66.8], // Southwest
        [25.1, 67.3]  // Northeast
    ];
    
    // Debug coordinate logging
    useEffect(() => {
        console.log('📍 LiveMap Coordinates:');
        console.log('  Restaurant:', restaurantLocation);
        console.log('  Customer:', customerLocation);
        console.log('  Rider:', riderLocation);
    }, [restaurantLocation, customerLocation, riderLocation]);
    
    // Countdown timer effect
    useEffect(() => {
        const etaData = calculateETA();
        if (etaData) {
            setCountdown(etaData.etaMinutes * 60); // Convert to seconds
        }
        
        const interval = setInterval(() => {
            setCountdown(prev => Math.max(0, prev - 1));
        }, 1000);
        
        return () => clearInterval(interval);
    }, [riderLocation, customerLocation]);
    
    // Format countdown as MM:SS
    const formatCountdown = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };
    
    // Calculate center based on available locations
    const getCenter = useCallback(() => {
        if (riderLocation?.lat && riderLocation?.lng) {
            return [riderLocation.lat, riderLocation.lng];
        }
        if (customerLocation?.lat && customerLocation?.lng) {
            return [customerLocation.lat, customerLocation.lng];
        }
        if (restaurantLocation?.lat && restaurantLocation?.lng) {
            return [restaurantLocation.lat, restaurantLocation.lng];
        }
        return defaultCenter;
    }, [riderLocation, customerLocation, restaurantLocation]);

    // Calculate bounds for all markers
    const getBounds = useCallback(() => {
        const points = [];
        if (riderLocation?.lat && riderLocation?.lng) {
            points.push([riderLocation.lat, riderLocation.lng]);
        }
        if (customerLocation?.lat && customerLocation?.lng) {
            points.push([customerLocation.lat, customerLocation.lng]);
        }
        if (restaurantLocation?.lat && restaurantLocation?.lng) {
            points.push([restaurantLocation.lat, restaurantLocation.lng]);
        }
        if (points.length >= 2) {
            return L.latLngBounds(points);
        }
        return null;
    }, [riderLocation, customerLocation, restaurantLocation]);

    // Calculate ETA and distance manually using Haversine formula
    const calculateETA = useCallback(() => {
        if (!riderLocation?.lat || !customerLocation?.lat) return null;

        const R = 6371; // Earth's radius in km
        const dLat = (customerLocation.lat - riderLocation.lat) * Math.PI / 180;
        const dLon = (customerLocation.lng - riderLocation.lng) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(riderLocation.lat * Math.PI / 180) * Math.cos(customerLocation.lat * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const distance = R * c;

        // Assuming average speed of 30 km/h in city traffic
        const avgSpeed = 30;
        const timeInMinutes = Math.ceil((distance / avgSpeed) * 60);

        return {
            distance: `${Math.round(distance * 10) / 10} km`,
            eta: `${timeInMinutes} min`,
            distanceValue: Math.round(distance * 10) / 10,
            etaMinutes: timeInMinutes
        };
    }, [riderLocation, customerLocation]);

    // Build route polyline: Rider → Restaurant → Customer (delivery path)
    const routePoints = [];
    
    // Start from rider location
    if (riderLocation?.lat && riderLocation?.lng) {
        routePoints.push([riderLocation.lat, riderLocation.lng]);
    }
    
    // Then to restaurant (if rider exists, otherwise start from restaurant)
    if (restaurantLocation?.lat && restaurantLocation?.lng) {
        routePoints.push([restaurantLocation.lat, restaurantLocation.lng]);
    }
    
    // Finally to customer
    if (customerLocation?.lat && customerLocation?.lng) {
        routePoints.push([customerLocation.lat, customerLocation.lng]);
    }
    
    console.log('📍 Route points:', routePoints);

    const etaData = calculateETA();
    const bounds = getBounds();

    return (
        <div className={`relative ${className}`}>
            <MapContainer
                center={getCenter()}
                zoom={14}
                className="w-full h-64 rounded-2xl z-0"
                scrollWheelZoom={true}
                maxBounds={karachiBounds}
                maxBoundsViscosity={1.0}
            >
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    maxZoom={19}
                />
                
                <MapUpdater center={getCenter()} bounds={bounds} />
                
                {/* Restaurant Marker */}
                {restaurantLocation?.lat && restaurantLocation?.lng && (
                    <Marker 
                        position={[restaurantLocation.lat, restaurantLocation.lng]}
                        icon={restaurantIcon}
                        title="Restaurant"
                    />
                )}
                
                {/* Customer Marker */}
                {customerLocation?.lat && customerLocation?.lng && (
                    <Marker 
                        position={[customerLocation.lat, customerLocation.lng]}
                        icon={customerIcon}
                        title="Your Location"
                    />
                )}
                
                {/* Rider Marker with animated bike icon */}
                {riderLocation?.lat && riderLocation?.lng && (
                    <Marker 
                        position={[riderLocation.lat, riderLocation.lng]}
                        icon={createBikeIcon(riderLocation.heading || 0)}
                        title="Rider"
                    />
                )}
                
                {/* Route Line */}
                {routePoints.length >= 2 && (
                    <Polyline
                        positions={routePoints}
                        color="#FF2B85"
                        weight={4}
                        opacity={0.7}
                        dashArray="5, 10"
                    />
                )}
            </MapContainer>
            
            {/* ETA Overlay with Live Countdown */}
            {etaData && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="absolute bottom-4 left-4 bg-white rounded-xl shadow-lg p-3 flex items-center gap-3 z-10"
                >
                    <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                        <FiClock className="text-primary" size={18} />
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 font-medium">Arriving in</p>
                        <p className="font-black text-gray-900 text-lg">{formatCountdown(countdown)}</p>
                    </div>
                    <div className="border-l border-gray-100 pl-3 ml-1">
                        <p className="text-xs text-gray-500 font-medium">Distance</p>
                        <p className="font-bold text-gray-700">{etaData.distance}</p>
                    </div>
                </motion.div>
            )}

            {/* Rider Info Card */}
            {rider && (
                <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="absolute top-4 right-4 bg-white rounded-xl shadow-lg p-3 z-10 min-w-[160px]"
                >
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-full bg-gray-200 overflow-hidden">
                            {rider.avatar ? (
                                <img src={rider.avatar} alt={rider.name} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center bg-primary text-white font-bold">
                                    {rider.name?.charAt(0) || 'R'}
                                </div>
                            )}
                        </div>
                        <div>
                            <p className="font-bold text-gray-900 text-sm">{rider.name || 'Rider'}</p>
                            <p className="text-xs text-gray-500">{rider.vehicleNumber || 'Bike'}</p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <a
                            href={`tel:${rider.phone}`}
                            className="flex-1 flex items-center justify-center gap-1 bg-green-500 text-white rounded-lg py-1.5 text-xs font-medium hover:bg-green-600 transition-colors"
                        >
                            <FiPhone size={12} />
                            Call
                        </a>
                        <button
                            onClick={() => window.open(`/chat/${rider._id}`, '_blank')}
                            className="flex-1 flex items-center justify-center gap-1 bg-primary text-white rounded-lg py-1.5 text-xs font-medium hover:bg-primary/90 transition-colors"
                        >
                            <FiMessageCircle size={12} />
                            Chat
                        </button>
                    </div>
                </motion.div>
            )}

            {/* Status Badge */}
            {orderStatus && (
                <div className="absolute top-4 left-4 bg-white rounded-full px-3 py-1 shadow-md z-10">
                    <span className="text-xs font-bold text-primary uppercase">{orderStatus.replace('_', ' ')}</span>
                </div>
            )}
        </div>
    );
};

export default LiveMap;
