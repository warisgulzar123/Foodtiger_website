import { useEffect, useState, useRef, useCallback } from 'react';
import { useGetAvailableOrdersQuery, useAcceptOrderMutation, useRejectOrderMutation } from '../../api/riderApi';
import Loader from '../../components/ui/Loader';
import { FiMapPin, FiNavigation, FiClock, FiDollarSign, FiCheck, FiX, FiAlertCircle } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../../context/SocketContext';
import { motion, AnimatePresence } from 'framer-motion';

const ACCEPT_WINDOW = 30; // 30 seconds to accept

// Order Card Component with Timer
const OrderCard = ({ order, onAccept, onReject, onTimeout, acceptLoading, rejectLoading }) => {
    const [timeLeft, setTimeLeft] = useState(ACCEPT_WINDOW);
    const timerRef = useRef(null);
    
    // Countdown timer
    useEffect(() => {
        timerRef.current = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    clearInterval(timerRef.current);
                    onTimeout(order._id);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        
        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, [order._id, onTimeout]);
    
    // Progress percentage for circular timer
    const progress = (timeLeft / ACCEPT_WINDOW) * 100;
    const circumference = 2 * Math.PI * 20; // radius = 20
    const strokeDashoffset = circumference - (progress / 100) * circumference;
    const isUrgent = timeLeft <= 10;
    
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -100 }}
            className={`bg-white rounded-2xl shadow-sm !border overflow-hidden transform transition-transform active:scale-95 duration-200 ${
                isUrgent ? '!border-red-300 animate-pulse' : '!border-gray-100'
            }`}
        >
            {/* Header Area with Timer */}
            <div className="!p-4 !border-b !border-gray-50 flex justify-between items-start bg-gradient-to-r from-orange-50 to-white relative">
                <div>
                    <h3 className="font-bold text-gray-900">{order.restaurant?.name}</h3>
                    <p className="text-xs font-semibold text-gray-500 font-mono !mt-0.5">#{order._id.substring(order._id.length - 6).toUpperCase()}</p>
                </div>
                
                {/* Circular Timer */}
                <div className="relative">
                    <svg width="50" height="50" className="transform -rotate-90">
                        <circle
                            cx="25"
                            cy="25"
                            r="20"
                            stroke="#e5e7eb"
                            strokeWidth="4"
                            fill="none"
                        />
                        <circle
                            cx="25"
                            cy="25"
                            r="20"
                            stroke={isUrgent ? "#ef4444" : "#f97316"}
                            strokeWidth="4"
                            fill="none"
                            strokeDasharray={circumference}
                            strokeDashoffset={strokeDashoffset}
                            strokeLinecap="round"
                            className="transition-all duration-1000"
                        />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                        <span className={`text-sm font-black ${isUrgent ? 'text-red-500' : 'text-primary'}`}>
                            {timeLeft}
                        </span>
                    </div>
                </div>
                
                {/* Earnings Badge */}
                <div className="bg-green-100 text-green-700 font-bold !px-3 !py-1.5 rounded-lg flex items-center !gap-1">
                    <FiDollarSign />
                    <span>{order.deliveryFee || 50}</span>
                </div>
            </div>

            {/* Urgent Warning */}
            {isUrgent && (
                <div className="bg-red-50 !px-4 !py-2 flex items-center !gap-2 !border-b !border-red-100">
                    <FiAlertCircle className="text-red-500" size={14} />
                    <span className="text-xs text-red-600 font-medium">
                        Hurry! Order will be reassigned in {timeLeft}s
                    </span>
                </div>
            )}

            {/* Body Route Information */}
            <div className="!p-4 relative">
                <div className="absolute !left-[27px] !top-[34px] !bottom-[34px] !w-0.5 bg-gray-200 !border-dashed !border !border-gray-300"></div>

                {/* Pickup */}
                <div className="flex !gap-4 items-start !mb-6 relative z-10">
                    <div className="!w-6 !h-6 rounded-full bg-blue-100 flex items-center justify-center shrink-0 !border !border-blue-200">
                        <div className="!w-2.5 !h-2.5 rounded-full bg-blue-500"></div>
                    </div>
                    <div>
                        <p className="text-xs font-bold text-blue-600 uppercase tracking-wider !mb-0.5">Pickup</p>
                        <p className="text-sm font-semibold text-gray-900">{order.restaurant?.address || 'Restaurant Address'}</p>
                    </div>
                </div>

                {/* Dropoff */}
                <div className="flex !gap-4 items-start relative z-10">
                    <div className="!w-6 !h-6 rounded-full bg-orange-100 flex items-center justify-center shrink-0 !border !border-orange-200">
                        <FiNavigation className="text-xs text-orange-600 transform rotate-45" />
                    </div>
                    <div>
                        <p className="text-xs font-bold text-orange-600 uppercase tracking-wider !mb-0.5">Dropoff</p>
                        <p className="text-sm font-semibold text-gray-900">{order.deliveryAddress?.address || 'Customer Address'}</p>
                    </div>
                </div>
            </div>

            {/* Footer Actions */}
            <div className="!p-4 !pt-0 flex !gap-3">
                <button
                    onClick={() => onReject(order._id)}
                    disabled={rejectLoading}
                    className="flex-1 !py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition-colors disabled:opacity-50 flex items-center justify-center !gap-2"
                >
                    <FiX size={18} />
                    Skip
                </button>
                <button
                    onClick={() => onAccept(order._id)}
                    disabled={acceptLoading}
                    className="flex-1 bg-primary text-white font-bold !py-3 rounded-xl shadow-sm hover:bg-primary-dark transition-colors disabled:opacity-50 flex items-center justify-center !gap-2"
                >
                    {acceptLoading ? (
                        <div className="!w-5 !h-5 !border-2 !border-white !border-t-transparent rounded-full animate-spin" />
                    ) : (
                        <>
                            <FiCheck size={18} />
                            Accept
                        </>
                    )}
                </button>
            </div>
        </motion.div>
    );
};

const AvailableOrders = () => {
    const [coords, setCoords] = useState(null);
    const [orders, setOrders] = useState([]);
    const [processingOrderId, setProcessingOrderId] = useState(null);
    const navigate = useNavigate();
    const { socket, isConnected } = useSocket();

    // Get current location periodically
    useEffect(() => {
        const getLocation = () => {
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(
                    (position) => setCoords({ lat: position.coords.latitude, lng: position.coords.longitude }),
                    (err) => console.log('Location error:', err)
                );
            }
        };
        getLocation();
        const interval = setInterval(getLocation, 15000);
        return () => clearInterval(interval);
    }, []);

    const { data: ordersResp, isLoading, refetch } = useGetAvailableOrdersQuery(
        coords ? { ...coords, radius: 15 } : null, 
        { skip: !coords, pollingInterval: 10000 }
    );
    const [acceptOrder] = useAcceptOrderMutation();
    const [rejectOrder] = useRejectOrderMutation();

    // Update orders when API response changes
    useEffect(() => {
        if (ordersResp?.data) {
            setOrders(ordersResp.data);
        }
    }, [ordersResp]);

    // Socket listeners for real-time updates
    useEffect(() => {
        if (!socket || !isConnected) return;

        // Listen for order taken by another rider
        socket.on('order_taken', (data) => {
            setOrders((prev) => prev.filter((o) => o._id !== data.orderId));
            if (processingOrderId === data.orderId) {
                toast.error('Order was taken by another rider');
                setProcessingOrderId(null);
            }
        });

        // Listen for new orders in area
        socket.on('new_order_available', (newOrder) => {
            setOrders((prev) => {
                // Avoid duplicates
                if (prev.some((o) => o._id === newOrder._id)) return prev;
                return [newOrder, ...prev];
            });
            toast.success('New order available!');
        });

        return () => {
            socket.off('order_taken');
            socket.off('new_order_available');
        };
    }, [socket, isConnected, processingOrderId]);

    // Handle timeout (auto-remove)
    const handleTimeout = useCallback((orderId) => {
        setOrders((prev) => prev.filter((o) => o._id !== orderId));
        toast('Order expired', { icon: '⏰' });
    }, []);

    // Handle accept
    const handleAccept = async (orderId) => {
        setProcessingOrderId(orderId);
        try {
            await acceptOrder(orderId).unwrap();
            toast.success('Order claimed successfully!');
            setOrders((prev) => prev.filter((o) => o._id !== orderId));
            navigate(`/rider/delivery/${orderId}`);
        } catch (err) {
            toast.error('Failed to claim order. It may have been taken.');
            refetch();
        } finally {
            setProcessingOrderId(null);
        }
    };

    // Handle reject/skip
    const handleReject = async (orderId) => {
        setOrders((prev) => prev.filter((o) => o._id !== orderId));
        try {
            await rejectOrder({ id: orderId, reason: 'Skipped by rider' }).unwrap();
        } catch (err) {
            console.error('Reject error:', err);
        }
    };

    if (isLoading && !ordersResp) return <Loader fullScreen={false} />;

    return (
        <div className="!p-4 flex flex-col h-full bg-gray-50">
            <div className="flex justify-between items-center !mb-6 !pt-2">
                <h1 className="text-xl font-bold text-gray-900">Nearby Orders</h1>
                {/* Animated Radar Pulse */}
                <div className="flex items-center !gap-2">
                    <span className="relative flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
                    </span>
                    <span className="text-xs font-bold text-primary uppercase tracking-wider">Scanning</span>
                </div>
            </div>

            <div className="flex-1 !space-y-4 !pb-4">
                <AnimatePresence>
                    {orders.length === 0 ? (
                        <div className="bg-white rounded-2xl !h-48 !border !border-dashed !border-gray-300 flex flex-col items-center justify-center text-center !p-6">
                            <div className="!w-16 !h-16 bg-gray-100 rounded-full flex items-center justify-center text-gray-400 !mb-4"><FiMapPin size={24} /></div>
                            <p className="font-bold text-gray-900">No Orders Nearby</p>
                            <p className="text-sm text-gray-500 !mt-1">Stay online, we'll notify you when new orders arrive in your radius.</p>
                        </div>
                    ) : (
                        orders.map((order) => (
                            <OrderCard
                                key={order._id}
                                order={order}
                                onAccept={handleAccept}
                                onReject={handleReject}
                                onTimeout={handleTimeout}
                                acceptLoading={processingOrderId === order._id}
                                rejectLoading={false}
                            />
                        ))
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};

export default AvailableOrders;
