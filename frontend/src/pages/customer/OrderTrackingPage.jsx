import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useGetOrderByIdQuery } from '../../api/orderApi';
import { useSocket } from '../../context/SocketContext';
import Loader from '../../components/ui/Loader';
import {
    FiPackage,
    FiCheckCircle,
    FiTruck,
    FiMapPin,
    FiPhone,
    FiClock,
    FiChevronLeft,
    FiXCircle,
    FiMessageSquare
} from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import ChatBox from '../../components/chat/ChatBox';
import LiveMap from '../../components/tracking/LiveMap';
import { useSelector } from 'react-redux';
import { useMarkAsReadMutation, useGetChatHistoryQuery } from '../../api/chatApi';

const STATUS_CONFIG = {
    pending: { label: 'Order Placed', icon: FiPackage, color: 'text-orange-500', bg: 'bg-orange-100', step: 1 },
    accepted: { label: 'Accepted', icon: FiCheckCircle, color: 'text-blue-500', bg: 'bg-blue-100', step: 2 },
    preparing: { label: 'Preparing', icon: FiClock, color: 'text-indigo-500', bg: 'bg-indigo-100', step: 3 },
    ready_for_pickup: { label: 'Ready for Pickup', icon: FiMapPin, color: 'text-purple-500', bg: 'bg-purple-100', step: 4 },
    rider_assigned: { label: 'Rider Assigned', icon: FiTruck, color: 'text-primary', bg: 'bg-primary/10', step: 5 },
    rider_arrived: { label: 'Rider at Restaurant', icon: FiMapPin, color: 'text-primary', bg: 'bg-primary/15', step: 5.5 },
    picked_up: { label: 'Rider Picked Up', icon: FiTruck, color: 'text-primary', bg: 'bg-primary/10', step: 6 },
    on_the_way: { label: 'On the Way', icon: FiTruck, color: 'text-primary', bg: 'bg-primary/20', step: 7 },
    delivered: { label: 'Delivered', icon: FiCheckCircle, color: 'text-green-500', bg: 'bg-green-100', step: 8 },
    cancelled: { label: 'Cancelled', icon: FiXCircle, color: 'text-red-500', bg: 'bg-red-100', step: 0 },
};

const OrderTrackingPage = () => {
    const { orderId } = useParams();
    const { user } = useSelector(state => state.auth);
    const { data: orderResp, isLoading, refetch } = useGetOrderByIdQuery(orderId);
    const { data: chatData } = useGetChatHistoryQuery(orderId, { skip: !orderId });
    const [markAsRead] = useMarkAsReadMutation();

    const { socket, isConnected, joinOrderRoom, leaveOrderRoom } = useSocket();
    const [currentOrder, setCurrentOrder] = useState(null);
    const [riderLocation, setRiderLocation] = useState(null);
    const [showChat, setShowChat] = useState(false);

    const unreadCount = chatData?.data?.filter(m => !m.isRead && m.receiver._id === user?._id).length || 0;

    useEffect(() => {
        if (orderResp?.data) {
            setCurrentOrder(orderResp.data);
        }
    }, [orderResp]);

    useEffect(() => {
        // Use the helper function instead of socket.emit directly
        if (isConnected && orderId) {
            console.log('🔌 Joining order room:', orderId);
            joinOrderRoom(orderId);

            const handleStatusUpdate = (update) => {
                if (update.orderId === orderId) {
                    refetch();
                }
            };

            const handleLocationUpdate = (data) => {
                if (data.orderId === orderId) {
                    setRiderLocation(data);
                }
            };

            // Use socket instance for event listeners
            if (socket) {
                socket.on('order_status_update', handleStatusUpdate);
                socket.on('rider_location_update', handleLocationUpdate);
            }

            return () => {
                leaveOrderRoom(orderId);
                if (socket) {
                    socket.off('order_status_update', handleStatusUpdate);
                    socket.off('rider_location_update', handleLocationUpdate);
                }
            };
        }
    }, [socket, isConnected, orderId, refetch, joinOrderRoom, leaveOrderRoom]);

    if (isLoading || !currentOrder) return <Loader />;

    const statusInfo = STATUS_CONFIG[currentOrder.status] || STATUS_CONFIG.pending;
    const isCancelled = currentOrder.status === 'cancelled';

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            {/* Header */}
            <header className="bg-white !border-b !border-gray-100 !px-4 !py-4 sticky !top-0 z-50">
                <div className="max-w-2xl !mx-auto flex items-center justify-between">
                    <Link to="/orders" className="!p-2 hover:bg-gray-100 rounded-full transition-colors order-first">
                        <FiChevronLeft size={24} />
                    </Link>
                    <h1 className="text-lg font-black text-gray-900 absolute left-1/2 -translate-x-1/2">Live Tracker</h1>
                    <div className="w-10"></div>
                </div>
            </header>

            <main className="flex-1 max-w-2xl !mx-auto !w-full !p-4 !space-y-4">
                {/* Status Hero */}
                <div className="bg-white rounded-3xl !p-8 shadow-sm !border !border-gray-100 text-center relative overflow-hidden">
                    <div className={`!w-20 !h-20 ${statusInfo.bg} ${statusInfo.color} rounded-full flex items-center justify-center !mx-auto !mb-6`}>
                        <statusInfo.icon size={40} />
                    </div>
                    <h2 className="text-2xl font-black text-gray-900 !mb-2">{statusInfo.label}</h2>
                    <p className="text-gray-500 font-medium italic">
                        {isCancelled ? 'This order was cancelled.' : currentOrder.statusHistory?.length > 0 ? currentOrder.statusHistory[currentOrder.statusHistory.length - 1].note : 'Your food is being processed...'}
                    </p>

                    {/* Simple Progress Bar */}
                    {!isCancelled && (
                        <div className="!mt-8 relative !h-2 bg-gray-100 rounded-full overflow-hidden">
                            <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${(statusInfo.step / 8) * 100}%` }}
                                className="absolute !top-0 !left-0 !h-full bg-primary"
                            />
                        </div>
                    )}
                </div>

                {/* Live Map Tracking */}
                {['rider_assigned', 'rider_arrived', 'picked_up', 'on_the_way'].includes(currentOrder.status) && (
                    <div className="bg-white rounded-3xl overflow-hidden shadow-sm !border !border-gray-100">
                        <div className="!p-4 !border-b !border-gray-100 flex items-center justify-between">
                            <h3 className="font-bold text-gray-900">Live Tracking</h3>
                            {riderLocation && (
                                <span className="text-xs text-primary font-medium">
                                    Updated {new Date(riderLocation.timestamp).toLocaleTimeString()}
                                </span>
                            )}
                        </div>
                        <LiveMap
                            restaurantLocation={currentOrder.restaurant?.location?.coordinates ? {
                                lat: currentOrder.restaurant.location.coordinates[1],
                                lng: currentOrder.restaurant.location.coordinates[0]
                            } : null}
                            customerLocation={currentOrder.deliveryAddress?.lat ? {
                                lat: currentOrder.deliveryAddress.lat,
                                lng: currentOrder.deliveryAddress.lng
                            } : { lat: 24.8385, lng: 67.0317 }} // Default to Clifton, Karachi
                            riderLocation={riderLocation ? {
                                lat: riderLocation.lat,
                                lng: riderLocation.lng,
                                heading: riderLocation.heading
                            } : null}
                            orderStatus={currentOrder.status}
                            className="!h-64"
                        />
                    </div>
                )}

                {/* Rider Info (if assigned) */}
                {currentOrder.rider && (
                    <div className="bg-white rounded-3xl !p-6 shadow-sm !border !border-gray-100 flex items-center !gap-4">
                        <div className="!w-16 !h-16 bg-gray-100 rounded-2xl flex-shrink-0 flex items-center justify-center overflow-hidden">
                            {currentOrder.rider.avatar ? (
                                <img
                                    src={currentOrder.rider.avatar}
                                    alt="Rider"
                                    className="w-full h-full object-cover"
                                    onError={(e) => { 
                                        e.target.onerror = null;
                                        e.target.style.display = 'none';
                                        e.target.nextSibling.style.display = 'flex';
                                    }}
                                />
                            ) : null}
                            <div className={`!w-full !h-full flex items-center justify-center ${currentOrder.rider.avatar ? 'hidden' : ''}`}>
                                <FiTruck size={32} className="text-gray-400" />
                            </div>
                        </div>
                        <div className="flex-1">
                            <h3 className="font-bold text-gray-900">{currentOrder.rider.name}</h3>
                            <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Your Tiger Rider</p>
                        </div>
                        <div className="flex !gap-2">
                            <button
                                onClick={() => {
                                    setShowChat(true);
                                    markAsRead(orderId);
                                }}
                                className="relative !p-3 bg-primary/10 text-primary rounded-2xl hover:bg-primary/20 transition-colors"
                            >
                                <FiMessageSquare size={20} />
                                {unreadCount > 0 && (
                                    <span className="absolute !-top-1 !-right-1 bg-red-500 text-white text-[10px] !w-5 !h-5 rounded-full flex items-center justify-center !border-2 !border-white font-black animate-bounce">
                                        {unreadCount}
                                    </span>
                                )}
                            </button>
                            <a href={`tel:${currentOrder.rider.phone}`} className="!p-3 bg-primary/10 text-primary rounded-2xl hover:bg-primary/20 transition-colors">
                                <FiPhone size={20} />
                            </a>
                        </div>
                    </div>
                )}

                {/* Restaurant Details Card */}
                <div className="bg-white rounded-3xl overflow-hidden shadow-sm !border !border-gray-100">
                    <div className="relative !h-24 bg-gray-200">
                        {currentOrder.restaurant?.coverImage ? (
                            <img src={currentOrder.restaurant.coverImage} alt="Restaurant" className="w-full h-full object-cover" />
                        ) : (
                            <div className="!w-full !h-full bg-primary/5 flex items-center justify-center text-primary font-black opacity-20 text-4xl italic">FoodTiger</div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                        <div className="absolute !bottom-4 !left-6 flex items-center !gap-3">
                            <div className="!w-12 !h-12 bg-white rounded-xl !p-1 shadow-lg">
                                <img src={currentOrder.restaurant?.logo || '/logo-v.png'} alt="Logo" className="!w-full !h-full object-contain" />
                            </div>
                            <span className="text-white font-black drop-shadow-md">{currentOrder.restaurant?.name}</span>
                        </div>
                    </div>
                    <div className="!p-6 !space-y-4">
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-gray-500 font-medium">Order Number:</span>
                            <span className="font-mono font-bold text-gray-900">#{currentOrder._id.toUpperCase()}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm !border-t !border-gray-50 !pt-4">
                            <span className="text-gray-500 font-medium">Payment Method:</span>
                            <span className="font-bold text-gray-900 uppercase">{currentOrder.paymentMethod}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm !border-t !border-gray-50 !pt-4">
                            <span className="text-gray-500 font-medium">Total Amount:</span>
                            <span className="font-black text-primary text-lg">Rs. {currentOrder.totalAmount}</span>
                        </div>
                    </div>
                </div>

                {/* Items List */}
                <div className="bg-white rounded-3xl !p-6 shadow-sm !border !border-gray-100">
                    <h3 className="font-black text-gray-900 !mb-4 tracking-tight uppercase text-xs">Order Summary</h3>
                    <div className="!space-y-4">
                        {currentOrder.items.map((item, idx) => (
                            <div key={idx} className="flex !gap-4">
                                <div className="!w-8 !h-8 rounded-lg bg-gray-100 flex items-center justify-center text-primary font-bold text-sm">
                                    {item.quantity}x
                                </div>
                                <div className="flex-1">
                                    <h4 className="text-sm font-bold text-gray-900">{item.name}</h4>
                                    {item.customizations?.map((c, i) => (
                                        <p key={i} className="text-[10px] text-gray-500 font-medium">
                                            {c.title}: {c.options.map(o => o.name).join(', ')}
                                        </p>
                                    ))}
                                </div>
                                <div className="text-sm font-bold text-gray-900">Rs. {item.itemTotal}</div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Support Button */}
                <button className="w-full !py-5 bg-white !border !border-gray-200 rounded-3xl font-black text-gray-900 hover:bg-gray-50 transition-colors shadow-sm !mb-8">
                    Need help with your order?
                </button>
            </main>
            <AnimatePresence>
                {showChat && (
                    <ChatBox
                        orderId={orderId}
                        receiverId={currentOrder.rider?._id || currentOrder.rider}
                        onClose={() => setShowChat(false)}
                    />
                )}
            </AnimatePresence>
        </div>
    );
};

export default OrderTrackingPage;
