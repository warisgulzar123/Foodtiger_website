import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FiMapPin, FiPhone, FiMessageCircle, FiClock, 
    FiCheck, FiPackage, FiTruck, FiHome, FiStar
} from 'react-icons/fi';
import { useGetOrderTrackingQuery } from '../../api/trackingApi';
import { useSocket } from '../../context/SocketContext';
import Loader from '../../components/ui/Loader';

// Karachi bounds for map restriction
const KARACHI_BOUNDS = {
    north: 25.1,
    south: 24.7,
    east: 67.3,
    west: 66.8
};

const STATUS_CONFIG = {
    placed: { label: 'Order Placed', icon: FiPackage, color: 'blue' },
    confirmed: { label: 'Confirmed', icon: FiCheck, color: 'green' },
    preparing: { label: 'Preparing', icon: FiClock, color: 'yellow' },
    ready_for_pickup: { label: 'Ready for Pickup', icon: FiPackage, color: 'orange' },
    picked_up: { label: 'Picked Up', icon: FiTruck, color: 'purple' },
    on_the_way: { label: 'On the Way', icon: FiTruck, color: 'pink' },
    delivered: { label: 'Delivered', icon: FiHome, color: 'green' },
    cancelled: { label: 'Cancelled', icon: FiPackage, color: 'red' }
};

const OrderTracking = () => {
    const { orderId } = useParams();
    const mapRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const riderMarkerRef = useRef(null);
    const directionsRendererRef = useRef(null);
    
    const [riderLocation, setRiderLocation] = useState(null);
    const [eta, setEta] = useState(null);
    
    const { data: trackingData, isLoading, refetch } = useGetOrderTrackingQuery(orderId);
    const socket = useSocket();

    // Socket listeners for real-time updates
    useEffect(() => {
        if (!socket) return;

        socket.emit('join_order_room', orderId);

        socket.on('rider_location_update', (data) => {
            setRiderLocation(data.location);
            updateRiderMarker(data.location);
        });

        socket.on('order_status_update', (data) => {
            refetch();
        });

        socket.on('eta_update', (data) => {
            setEta(data.eta);
        });

        return () => {
            socket.emit('leave_order_room', orderId);
            socket.off('rider_location_update');
            socket.off('order_status_update');
            socket.off('eta_update');
        };
    }, [socket, orderId, refetch]);

    // Initialize Google Map
    useEffect(() => {
        if (!trackingData?.data || mapInstanceRef.current) return;

        const initializeMap = () => {
            const { restaurant, deliveryAddress, rider, order } = trackingData.data;

            // Create map centered on delivery address
            const map = new window.google.maps.Map(mapRef.current, {
                center: { 
                    lat: deliveryAddress.coordinates?.[1] || 24.8607,
                    lng: deliveryAddress.coordinates?.[0] || 67.0011
                },
                zoom: 14,
                restriction: {
                    latLngBounds: {
                        north: KARACHI_BOUNDS.north,
                        south: KARACHI_BOUNDS.south,
                        east: KARACHI_BOUNDS.east,
                        west: KARACHI_BOUNDS.west
                    },
                    strictBounds: true
                },
                styles: [
                    { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] }
                ],
                disableDefaultUI: true,
                zoomControl: true
            });

            mapInstanceRef.current = map;

            // Restaurant marker
            new window.google.maps.Marker({
                position: {
                    lat: restaurant.location?.coordinates?.[1] || 24.8607,
                    lng: restaurant.location?.coordinates?.[0] || 67.0011
                },
                map,
                title: restaurant.name,
                icon: {
                    url: '/images/restaurant-marker.png',
                    scaledSize: new window.google.maps.Size(40, 40)
                }
            });

            // Delivery location marker
            new window.google.maps.Marker({
                position: {
                    lat: deliveryAddress.coordinates?.[1] || 24.8607,
                    lng: deliveryAddress.coordinates?.[0] || 67.0011
                },
                map,
                title: 'Delivery Location',
                icon: {
                    url: '/images/home-marker.png',
                    scaledSize: new window.google.maps.Size(40, 40)
                }
            });

            // Rider marker (if rider assigned and order in transit)
            if (rider?.location && ['picked_up', 'on_the_way'].includes(order.status)) {
                riderMarkerRef.current = new window.google.maps.Marker({
                    position: {
                        lat: rider.location.lat,
                        lng: rider.location.lng
                    },
                    map,
                    title: 'Rider',
                    icon: {
                        path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
                        scale: 6,
                        fillColor: '#E21B70',
                        fillOpacity: 1,
                        strokeColor: '#fff',
                        strokeWeight: 2,
                        rotation: rider.location.heading || 0
                    }
                });

                // Draw route
                drawRoute(map, rider.location, deliveryAddress.coordinates);
            }
        };

        // Load Google Maps script if not loaded
        if (!window.google?.maps) {
            const script = document.createElement('script');
            script.src = `https://maps.googleapis.com/maps/api/js?key=${import.meta.env.VITE_GOOGLE_MAPS_KEY}&libraries=places`;
            script.async = true;
            script.defer = true;
            script.onload = initializeMap;
            document.head.appendChild(script);
        } else {
            initializeMap();
        }

        return () => {
            if (mapInstanceRef.current) {
                mapInstanceRef.current = null;
            }
        };
    }, [trackingData]);

    // Update rider marker position
    const updateRiderMarker = useCallback((location) => {
        if (!mapInstanceRef.current || !location) return;

        if (riderMarkerRef.current) {
            riderMarkerRef.current.setPosition({
                lat: location.lat,
                lng: location.lng
            });
            riderMarkerRef.current.setIcon({
                path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
                scale: 6,
                fillColor: '#E21B70',
                fillOpacity: 1,
                strokeColor: '#fff',
                strokeWeight: 2,
                rotation: location.heading || 0
            });
        } else {
            riderMarkerRef.current = new window.google.maps.Marker({
                position: { lat: location.lat, lng: location.lng },
                map: mapInstanceRef.current,
                icon: {
                    path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
                    scale: 6,
                    fillColor: '#E21B70',
                    fillOpacity: 1,
                    strokeColor: '#fff',
                    strokeWeight: 2,
                    rotation: location.heading || 0
                }
            });
        }

        // Update route
        const deliveryCoords = trackingData?.data?.deliveryAddress?.coordinates;
        if (deliveryCoords) {
            drawRoute(mapInstanceRef.current, location, deliveryCoords);
        }
    }, [trackingData]);

    // Draw route from rider to destination
    const drawRoute = async (map, origin, destCoords) => {
        if (!window.google?.maps || !origin || !destCoords) return;

        try {
            const response = await fetch(
                `/api/tracking/directions?originLat=${origin.lat}&originLng=${origin.lng}&destLat=${destCoords[1]}&destLng=${destCoords[0]}`
            );
            const data = await response.json();

            if (data.data?.polyline) {
                if (directionsRendererRef.current) {
                    directionsRendererRef.current.setMap(null);
                }

                const path = window.google.maps.geometry.encoding.decodePath(data.data.polyline);
                
                const polyline = new window.google.maps.Polyline({
                    path,
                    geodesic: true,
                    strokeColor: '#E21B70', // Pink route
                    strokeOpacity: 1.0,
                    strokeWeight: 5
                });

                polyline.setMap(map);
                directionsRendererRef.current = polyline;
            }
        } catch (error) {
            console.error('Failed to draw route:', error);
        }
    };

    if (isLoading) return <Loader />;

    const { order, restaurant, rider, timeline, status } = trackingData?.data || {};

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Map Section */}
            <div className="h-[50vh] relative">
                <div ref={mapRef} className="w-full h-full" />
                
                {/* ETA Badge */}
                {eta && status === 'on_the_way' && (
                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="absolute !top-4 !left-4 bg-white rounded-xl !px-4 !py-3 shadow-lg"
                    >
                        <p className="text-xs text-gray-500">Estimated Arrival</p>
                        <p className="text-lg font-bold text-primary">{eta.duration} min</p>
                    </motion.div>
                )}

                {/* Order Code */}
                <div className="absolute !top-4 !right-4 bg-white rounded-xl !px-4 !py-2 shadow-lg">
                    <p className="text-sm font-bold text-gray-900">#{order?.orderCode}</p>
                </div>
            </div>

            {/* Content Section */}
            <div className="!p-4 !space-y-4 max-w-lg !mx-auto">
                {/* Status Timeline */}
                <div className="bg-white rounded-2xl p-4 shadow-sm">
                    <h3 className="font-bold text-gray-900 !mb-4">Order Status</h3>
                    
                    <div className="!space-y-4">
                        {timeline?.map((item, index) => {
                            const config = STATUS_CONFIG[item.status];
                            const Icon = config?.icon || FiPackage;
                            const isActive = item.status === status;
                            const isPast = timeline.findIndex(t => t.status === status) >= index;

                            return (
                                <div key={index} className="flex items-start gap-3">
                                    <div className="!w-8 !h-8 rounded-full flex items-center justify-center shrink-0 ${
                                        isActive ? 'bg-primary text-white' :
                                        isPast ? 'bg-green-100 text-green-600' :
                                        'bg-gray-100 text-gray-400'
                                    }`>
                                        <Icon size={16} />
                                    </div>
                                    <div className="flex-1">
                                        <p className={`font-medium ${isActive ? 'text-primary' : isPast ? 'text-gray-900' : 'text-gray-400'}`}>
                                            {config?.label || item.status}
                                        </p>
                                        <p className="text-xs text-gray-400">
                                            {new Date(item.timestamp).toLocaleTimeString()}
                                        </p>
                                    </div>
                                    {isActive && (
                                        <div className="!w-2 !h-2 rounded-full bg-primary animate-pulse" />
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Rider Info */}
                {rider && ['picked_up', 'on_the_way'].includes(status) && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-white rounded-2xl p-4 shadow-sm"
                    >
                        <div className="flex items-center !gap-4">
                            <img
                                src={rider.avatar || '/images/default-avatar.png'}
                                alt={rider.name}
                                className="!w-14 !h-14 rounded-full object-cover"
                            />
                            <div className="flex-1">
                                <p className="font-bold text-gray-900">{rider.name}</p>
                                <p className="text-sm text-gray-500">Your Rider</p>
                            </div>
                            <div className="flex !gap-2">
                                <a
                                    href={`tel:${rider.phone}`}
                                    className="!w-10 !h-10 rounded-full bg-green-100 text-green-600 flex items-center justify-center"
                                >
                                    <FiPhone size={18} />
                                </a>
                                <button
                                    className="!w-10 !h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center"
                                >
                                    <FiMessageCircle size={18} />
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}

                {/* Restaurant Info */}
                <div className="bg-white rounded-2xl p-4 shadow-sm">
                    <div className="flex items-center !gap-3">
                        <div className="!w-12 !h-12 rounded-xl bg-gray-100 flex items-center justify-center">
                            <FiPackage className="text-gray-400" size={20} />
                        </div>
                        <div>
                            <p className="font-bold text-gray-900">{restaurant?.name}</p>
                            <p className="text-sm text-gray-500">{restaurant?.address}</p>
                        </div>
                    </div>
                </div>

                {/* Delivery Address */}
                <div className="bg-white rounded-2xl p-4 shadow-sm">
                    <div className="flex items-start gap-3">
                        <div className="!w-10 !h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                            <FiMapPin className="text-primary" size={18} />
                        </div>
                        <div>
                            <p className="text-xs text-gray-500 uppercase font-bold">Delivery Address</p>
                            <p className="font-medium text-gray-900 !mt-1">
                                {trackingData?.data?.deliveryAddress?.address}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Order Items */}
                <div className="bg-white rounded-2xl p-4 shadow-sm">
                    <h3 className="font-bold text-gray-900 !mb-3">Order Items</h3>
                    <div className="!space-y-2">
                        {order?.items?.map((item, index) => (
                            <div key={index} className="flex justify-between text-sm">
                                <span className="text-gray-600">
                                    {item.quantity}x {item.name}
                                </span>
                                <span className="font-medium">Rs. {item.totalPrice}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Rate Order Button (if delivered) */}
                {status === 'delivered' && (
                    <motion.button
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="w-full !py-4 bg-primary text-white rounded-2xl font-bold flex items-center justify-center !gap-2"
                    >
                        <FiStar size={20} />
                        Rate Your Experience
                    </motion.button>
                )}
            </div>
        </div>
    );
};

export default OrderTracking;
