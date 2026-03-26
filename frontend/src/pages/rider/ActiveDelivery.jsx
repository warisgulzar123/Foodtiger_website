import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useUpdateOrderStatusMutation, useUpdateRiderLocationMutation } from '../../api/riderApi';
import { useGetOrderByIdQuery } from '../../api/orderApi';
import { useSocket } from '../../context/SocketContext';
import { motion, AnimatePresence } from 'framer-motion';
import { FiNavigation, FiPhoneCall, FiMessageSquare, FiCheck, FiMapPin, FiAlertCircle } from 'react-icons/fi';
import toast from 'react-hot-toast';
import Loader from '../../components/ui/Loader';
import ChatBox from '../../components/chat/ChatBox';
import LiveMap from '../../components/tracking/LiveMap';
import { useGetChatHistoryQuery, useMarkAsReadMutation } from '../../api/chatApi';
import { isWithinKarachi, KARACHI_CENTER } from '../../utils/karachiLocations';

const ActiveDelivery = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useSelector(state => state.auth);
    const { data: orderResp, isLoading: orderLoading } = useGetOrderByIdQuery(id);
    const { data: chatData } = useGetChatHistoryQuery(id, { skip: !id });
    const [markAsRead] = useMarkAsReadMutation();
    const [updateStatus, { isLoading }] = useUpdateOrderStatusMutation();
    const [updateRiderLocation] = useUpdateRiderLocationMutation();
    const { socket, isConnected, updateRiderLocation: sendLocation, joinOrderRoom, leaveOrderRoom } = useSocket();

    const [deliveryState, setDeliveryState] = useState('out_for_delivery');
    const [showChat, setShowChat] = useState(false);
    const [currentLocation, setCurrentLocation] = useState(null);
    const [locationError, setLocationError] = useState(null);
    const watchIdRef = useRef(null);

    const currentOrder = orderResp?.data;
    const unreadCount = chatData?.data?.filter(m => !m.isRead && m.receiver._id === user?._id).length || 0;

    // Start continuous location tracking
    useEffect(() => {
        if (!navigator.geolocation) {
            setLocationError('Geolocation not supported');
            return;
        }

        // Get initial position
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude, heading } = position.coords;
                
                if (!isWithinKarachi(latitude, longitude)) {
                    setLocationError('You are outside Karachi service area');
                    return;
                }
                
                setCurrentLocation({ lat: latitude, lng: longitude, heading });
                setLocationError(null);
            },
            (err) => {
                console.error('Initial location error:', err);
                setLocationError('Unable to get location. Please enable GPS.');
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );

        // Watch position for continuous updates
        watchIdRef.current = navigator.geolocation.watchPosition(
            (position) => {
                const { latitude, longitude, heading, speed } = position.coords;
                
                if (!isWithinKarachi(latitude, longitude)) {
                    setLocationError('Warning: You are outside Karachi service area');
                } else {
                    setLocationError(null);
                }
                
                setCurrentLocation({ lat: latitude, lng: longitude, heading, speed });
            },
            (err) => {
                console.error('Watch position error:', err);
            },
            { 
                enableHighAccuracy: true, 
                timeout: 20000, 
                maximumAge: 0,
                distanceFilter: 10 // Update every 10 meters
            }
        );

        return () => {
            if (watchIdRef.current) {
                navigator.geolocation.clearWatch(watchIdRef.current);
            }
        };
    }, []);

    // Emit location updates via socket and save to backend
    useEffect(() => {
        if (socket && isConnected && id && currentLocation) {
            joinOrderRoom(id);

            const gpsInterval = setInterval(() => {
                if (currentLocation) {
                    // Emit to socket for real-time customer update
                    sendLocation(id, currentLocation.lat, currentLocation.lng, currentLocation.heading || 0);

                    // Save to backend for persistence
                    updateRiderLocation({
                        lat: currentLocation.lat,
                        lng: currentLocation.lng,
                        heading: currentLocation.heading,
                        orderId: id
                    }).catch(err => console.error('Failed to save location:', err));
                }
            }, 5000);

            return () => {
                clearInterval(gpsInterval);
                leaveOrderRoom(id);
            };
        }
    }, [socket, isConnected, id, currentLocation, updateRiderLocation, sendLocation, joinOrderRoom, leaveOrderRoom]);

    const handleAdvanceState = async () => {
        if (deliveryState === 'out_for_delivery') {
            setDeliveryState('arrived');
            toast.success('You have arrived at the customer!');
        } else if (deliveryState === 'arrived') {
            try {
                await updateStatus({ orderId: id, status: 'delivered' }).unwrap();
                setDeliveryState('delivered');
                toast.success('Delivery completed successfully!');
                setTimeout(() => navigate('/rider/earnings'), 1500);
            } catch (err) {
                toast.error('Failed to mark as delivered');
            }
        }
    };

    if (orderLoading) return <Loader />;

    // Get locations for map
    const restaurantLocation = currentOrder?.restaurant?.location?.coordinates ? {
        lat: currentOrder.restaurant.location.coordinates[1],
        lng: currentOrder.restaurant.location.coordinates[0]
    } : null;

    const customerLocation = currentOrder?.deliveryAddress?.lat ? {
        lat: currentOrder.deliveryAddress.lat,
        lng: currentOrder.deliveryAddress.lng
    } : null;

    return (
        <div className="flex flex-col h-[calc(100vh-60px)] sm:h-screen bg-gray-50 relative">
            {/* Live Map */}
            <div className="flex-1 relative overflow-hidden">
                <LiveMap
                    restaurantLocation={restaurantLocation}
                    customerLocation={customerLocation}
                    riderLocation={currentLocation}
                    orderStatus={currentOrder?.status}
                    className="w-full h-full"
                />

                {/* Location Error Banner */}
                {locationError && (
                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="absolute !top-4 !left-4 !right-4 bg-red-500 text-white !px-4 !py-3 rounded-xl flex items-center !gap-2 shadow-lg z-10"
                    >
                        <FiAlertCircle size={18} />
                        <span className="text-sm font-medium">{locationError}</span>
                    </motion.div>
                )}

                {/* Floating Top Address Panel */}
                <div className="absolute !top-4 !left-4 !right-4 bg-white/95 backdrop-blur-sm rounded-2xl shadow-lg !border !border-white !p-4 z-10">
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest !mb-1">
                        {deliveryState === 'out_for_delivery' ? 'Delivering to' : 'Arrived at'}
                    </h3>
                    <p className="font-bold text-gray-900 line-clamp-2">
                        {currentOrder?.deliveryAddress?.address || 'Loading address...'}
                    </p>
                    <div className="!mt-2 flex items-center !gap-2 text-xs text-gray-500">
                        <FiMapPin size={12} />
                        <span>{currentOrder?.deliveryAddress?.label || currentOrder?.deliveryAddress?.city || 'Karachi'}</span>
                    </div>
                </div>
            </div>

            {/* Bottom Action Sheet */}
            <div className="bg-white rounded-t-3xl shadow-[0_-10px_40px_rgba(0,0,0,0.08)] relative z-20 !pb-[calc(1rem+env(safe-area-inset-bottom))] !p-6 !min-h-[300px]">
                <div className="!w-12 !h-1.5 bg-gray-200 rounded-full !mx-auto !mb-6"></div>

                {/* Customer Details */}
                <div className="flex justify-between items-center !mb-6">
                    <div className="flex items-center !gap-4">
                        <div className="!w-12 !h-12 rounded-full bg-primary/10 flex items-center justify-center text-lg font-bold text-primary">
                            {currentOrder?.customer?.name?.charAt(0) || 'C'}
                        </div>
                        <div>
                            <h2 className="font-bold text-gray-900 text-lg">{currentOrder?.customer?.name || 'Loading...'}</h2>
                            <p className="text-gray-500 text-sm font-medium">Customer</p>
                        </div>
                    </div>
                    <div className="flex !gap-3">
                        <button
                            onClick={() => {
                                setShowChat(true);
                                markAsRead(id);
                            }}
                            className="relative !w-12 !h-12 rounded-full bg-gray-50 hover:bg-gray-100 flex items-center justify-center text-gray-600 transition-colors !border !border-gray-100"
                        >
                            <FiMessageSquare size={20} />
                            {unreadCount > 0 && (
                                <span className="absolute !-top-1 !-right-1 bg-red-500 text-white text-[10px] !w-5 !h-5 rounded-full flex items-center justify-center !border-2 !border-white font-black animate-bounce">
                                    {unreadCount}
                                </span>
                            )}
                        </button>
                        <a href={`tel:${currentOrder?.customer?.phone}`} className="!w-12 !h-12 rounded-full bg-green-50 hover:bg-green-100 flex items-center justify-center text-green-600 transition-colors !border !border-green-100 text-xl shadow-sm">
                            <FiPhoneCall size={20} />
                        </a>
                    </div>
                </div>

                <div className="!border-t !border-gray-100 !pt-6 !mb-6">
                    <div className="flex justify-between items-center">
                        <div className="flex items-center !gap-3">
                            <div className="bg-gray-100 !p-2.5 rounded-xl !border !border-gray-200">
                                <FiMapPin className="text-gray-700" />
                            </div>
                            <div>
                                <p className="text-xs uppercase font-bold text-gray-500 tracking-wider">Distance</p>
                                <p className="font-bold text-gray-900">
                                    {currentLocation && customerLocation 
                                        ? `${Math.round(calculateDistance(currentLocation, customerLocation) * 10) / 10} km`
                                        : 'Calculating...'
                                    }
                                </p>
                            </div>
                        </div>
                        <div className="text-right flex items-center !gap-3">
                            <div>
                                <p className="text-xs uppercase font-bold text-gray-500 tracking-wider">Est. Earning</p>
                                <p className="font-bold text-primary text-xl">Rs. {currentOrder?.deliveryFee || 0}</p>
                            </div>
                        </div>
                    </div>
                </div>
                {/* State Trigger Button */}
                <button
                    disabled={isLoading || deliveryState === 'delivered'}
                    onClick={handleAdvanceState}
                    className={`w-full !py-4 rounded-xl text-lg font-bold shadow-lg transition-all active:scale-95 flex items-center justify-center !gap-2 ${
                        deliveryState === 'out_for_delivery' 
                            ? 'bg-black text-white hover:bg-gray-900 shadow-black/20' 
                            : deliveryState === 'arrived' 
                                ? 'bg-primary text-white hover:bg-primary-dark shadow-primary/30' 
                                : 'bg-green-500 text-white shadow-green-500/30'
                    }`}
                >
                    {isLoading ? (
                        <Loader fullScreen={false} />
                    ) : deliveryState === 'out_for_delivery' ? (
                        'Tap when Arrived'
                    ) : deliveryState === 'arrived' ? (
                        <>Swipe to Complete <FiCheck size={24} className="ml-1" /></>
                    ) : (
                        'Delivered!'
                    )}
                </button>
            </div>

            <AnimatePresence>
                {showChat && (
                    <ChatBox
                        orderId={id}
                        receiverId={currentOrder?.customer?._id || currentOrder?.customer}
                        onClose={() => setShowChat(false)}
                    />
                )}
            </AnimatePresence>
        </div>
    );
};

// Helper function
function calculateDistance(point1, point2) {
    const R = 6371;
    const dLat = (point2.lat - point1.lat) * Math.PI / 180;
    const dLng = (point2.lng - point1.lng) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(point1.lat * Math.PI / 180) * 
              Math.cos(point2.lat * Math.PI / 180) *
              Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

export default ActiveDelivery;
