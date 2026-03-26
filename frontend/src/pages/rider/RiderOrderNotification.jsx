import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FiPackage, FiMapPin, FiDollarSign, FiClock, FiCheck, 
    FiX, FiNavigation, FiPhone, FiAlertCircle, FiVolume2
} from 'react-icons/fi';
import { useAcceptOrderMutation, useRejectOrderMutation } from '../../api/riderApi';
import { useSocket } from '../../context/SocketContext';
import toast from 'react-hot-toast';

const ACCEPT_WINDOW = 30; // 30 seconds to accept

const RiderOrderNotification = () => {
    const [order, setOrder] = useState(null);
    const [timeLeft, setTimeLeft] = useState(ACCEPT_WINDOW);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    
    const audioRef = useRef(null);
    const timerRef = useRef(null);
    const { socket, isConnected } = useSocket();

    const [acceptOrder] = useAcceptOrderMutation();
    const [rejectOrder] = useRejectOrderMutation();

    // Initialize audio
    useEffect(() => {
        audioRef.current = new Audio('/sounds/new-order.mp3');
        audioRef.current.volume = 1.0;
    }, []);

    // Socket listener for new order
    useEffect(() => {
        if (!socket || !isConnected) return;

        socket.on('new_order_request', (orderData) => {
            // Play sound
            if (audioRef.current) {
                audioRef.current.loop = true;
                audioRef.current.play().catch(console.error);
            }

            // Show fullscreen modal
            setOrder(orderData);
            setTimeLeft(ACCEPT_WINDOW);
            setIsModalOpen(true);

            // Vibrate if supported
            if ('vibrate' in navigator) {
                navigator.vibrate([200, 100, 200, 100, 200]);
            }

            // Browser notification
            if (Notification.permission === 'granted') {
                new Notification('New Delivery Request!', {
                    body: `Order from ${orderData.restaurant?.name || 'Restaurant'} - Rs.${orderData.earnings}`,
                    icon: '/logo.png',
                    requireInteraction: true
                });
            }
        });

        // Listen for order accepted confirmation
        socket.on('order_accepted', (data) => {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current.currentTime = 0;
            }
            setIsModalOpen(false);
            setOrder(null);
            toast.success('Order accepted! Navigate to delivery.');
        });

        // Listen for order accept failed
        socket.on('order_accept_failed', (data) => {
            toast.error(data.reason || 'Order already assigned to another rider');
            setIsModalOpen(false);
            setOrder(null);
        });

        // Listen for order cancelled (another rider accepted)
        socket.on('order_cancelled', (data) => {
            if (order && (order.orderId === data.orderId || order._id === data.orderId)) {
                if (audioRef.current) {
                    audioRef.current.pause();
                    audioRef.current.currentTime = 0;
                }
                setIsModalOpen(false);
                setOrder(null);
                toast('Order taken by another rider', { icon: '🚴' });
            }
        });

        // Request notification permission
        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }

        return () => {
            socket.off('new_order_request');
            socket.off('order_accepted');
            socket.off('order_accept_failed');
            socket.off('order_cancelled');
        };
    }, [socket, isConnected, order]);

    // Countdown timer
    useEffect(() => {
        if (!isModalOpen || timeLeft <= 0) return;

        timerRef.current = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    // Time's up - auto reject
                    handleAutoReject();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => {
            if (timerRef.current) {
                clearInterval(timerRef.current);
            }
        };
    }, [isModalOpen, timeLeft]);

    const handleAutoReject = useCallback(async () => {
        if (!order) return;

        // Stop sound
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
        }

        // Stop vibration
        if ('vibrate' in navigator) {
            navigator.vibrate(0);
        }

        try {
            await rejectOrder({ id: order._id, reason: 'No response' }).unwrap();
        } catch (error) {
            console.error('Auto-reject failed:', error);
        }

        setIsModalOpen(false);
        setOrder(null);
        toast.error('Order request expired', { icon: '⏰' });
    }, [order, rejectOrder]);

    const handleAccept = async () => {
        if (!order) return;
        
        setIsProcessing(true);
        
        try {
            // Use socket to accept order (faster real-time)
            if (socket && isConnected) {
                socket.emit('rider_accept_order', { orderId: order.orderId || order._id });
            }
            
            // Also call API for backup
            await acceptOrder(order.orderId || order._id).unwrap();
            
            // Stop sound
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current.currentTime = 0;
            }

            // Stop vibration
            if ('vibrate' in navigator) {
                navigator.vibrate(0);
            }

            toast.success('Order accepted! Start delivery now.');
            setIsModalOpen(false);
            setOrder(null);
        } catch (error) {
            toast.error(error?.data?.message || 'Failed to accept order');
        } finally {
            setIsProcessing(false);
        }
    };

    const handleReject = async () => {
        if (!order) return;
        
        setIsProcessing(true);
        
        try {
            // Use socket to reject order (faster real-time)
            if (socket && isConnected) {
                socket.emit('rider_reject_order', { 
                    orderId: order.orderId || order._id, 
                    reason: 'Rejected by rider' 
                });
            }
            
            // Also call API for backup
            await rejectOrder({ id: order.orderId || order._id, reason: 'Rejected by rider' }).unwrap();
            
            // Stop sound
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current.currentTime = 0;
            }

            // Stop vibration
            if ('vibrate' in navigator) {
                navigator.vibrate(0);
            }

            toast.success('Order rejected');
            setIsModalOpen(false);
            setOrder(null);
        } catch (error) {
            toast.error('Failed to reject order');
        } finally {
            setIsProcessing(false);
        }
    };

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    // Progress percentage for circular timer
    const progress = (timeLeft / ACCEPT_WINDOW) * 100;
    const circumference = 2 * Math.PI * 45; // radius = 45
    const strokeDashoffset = circumference - (progress / 100) * circumference;

    return (
        <AnimatePresence>
            {isModalOpen && order && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-black/95 z-[100] flex items-center justify-center !p-4"
                >
                    <motion.div
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.8, opacity: 0 }}
                        className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl"
                    >
                        {/* Header with Timer */}
                        <div className="bg-primary !p-6 text-white text-center relative">
                            {/* Circular Timer */}
                            <div className="absolute !top-4 !right-4">
                                <svg width="100" height="100" className="transform -rotate-90">
                                    <circle
                                        cx="50"
                                        cy="50"
                                        r="45"
                                        stroke="rgba(255,255,255,0.3)"
                                        strokeWidth="6"
                                        fill="none"
                                    />
                                    <circle
                                        cx="50"
                                        cy="50"
                                        r="45"
                                        stroke="white"
                                        strokeWidth="6"
                                        fill="none"
                                        strokeDasharray={circumference}
                                        strokeDashoffset={strokeDashoffset}
                                        strokeLinecap="round"
                                        className="transition-all duration-1000"
                                    />
                                </svg>
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <span className={`text-2xl font-black ${timeLeft <= 10 ? 'text-red-300 animate-pulse' : ''}`}>
                                        {timeLeft}
                                    </span>
                                </div>
                            </div>

                            <div className="flex items-center justify-center !gap-3 !mb-2">
                                <FiVolume2 className="animate-pulse" size={24} />
                                <h2 className="text-2xl font-black">NEW ORDER!</h2>
                            </div>
                            <p className="text-white/80 text-sm">
                                Accept within {ACCEPT_WINDOW} seconds
                            </p>
                        </div>

                        {/* Order Details */}
                        <div className="!p-6 !space-y-4">
                            {/* Restaurant */}
                            <div className="flex items-center !gap-3">
                                <div className="!w-12 !h-12 bg-gray-100 rounded-xl flex items-center justify-center">
                                    <FiPackage className="text-primary" size={24} />
                                </div>
                                <div>
                                    <p className="font-bold text-gray-900">{order.restaurant?.name || 'Restaurant'}</p>
                                    <p className="text-sm text-gray-500">{order.restaurant?.address || 'Pickup location'}</p>
                                </div>
                            </div>

                            {/* Pickup & Dropoff */}
                            <div className="bg-gray-50 rounded-xl !p-4 !space-y-3">
                                <div className="flex items-start gap-3">
                                    <div className="!w-6 !h-6 bg-green-500 rounded-full flex items-center justify-center text-white text-xs font-bold !mt-0.5">
                                        P
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500 uppercase font-bold">Pickup</p>
                                        <p className="text-sm font-medium text-gray-900">
                                            {order.restaurant?.address || order.pickup?.address}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <div className="!w-6 !h-6 bg-primary rounded-full flex items-center justify-center text-white text-xs font-bold !mt-0.5">
                                        D
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500 uppercase font-bold">Dropoff</p>
                                        <p className="text-sm font-medium text-gray-900">
                                            {order.deliveryAddress?.address || order.dropoff?.address}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Stats Row */}
                            <div className="grid grid-cols-3 !gap-3">
                                <div className="bg-blue-50 rounded-xl !p-3 text-center">
                                    <FiNavigation className="text-blue-500 !mx-auto !mb-1" size={18} />
                                    <p className="text-lg font-bold text-gray-900">{order.distance?.toFixed(1) || '-'}</p>
                                    <p className="text-xs text-gray-500">km</p>
                                </div>
                                <div className="bg-green-50 rounded-xl !p-3 text-center">
                                    <FiDollarSign className="text-green-500 !mx-auto !mb-1" size={18} />
                                    <p className="text-lg font-bold text-gray-900">Rs.{order.earnings}</p>
                                    <p className="text-xs text-gray-500">Earnings</p>
                                </div>
                                <div className="bg-orange-50 rounded-xl !p-3 text-center">
                                    <FiClock className="text-orange-500 !mx-auto !mb-1" size={18} />
                                    <p className="text-lg font-bold text-gray-900">{order.estimatedTime || '-'}</p>
                                    <p className="text-xs text-gray-500">min</p>
                                </div>
                            </div>

                            {/* Order Items Preview */}
                            {order.items && order.items.length > 0 && (
                                <div className="bg-gray-50 rounded-xl !p-3">
                                    <p className="text-xs text-gray-500 uppercase font-bold !mb-2">Order Items</p>
                                    <div className="text-sm text-gray-700">
                                        {order.items.slice(0, 3).map((item, i) => (
                                            <span key={i}>
                                                {item.quantity}x {item.name}
                                                {i < Math.min(order.items.length, 3) - 1 ? ', ' : ''}
                                            </span>
                                        ))}
                                        {order.items.length > 3 && (
                                            <span className="text-gray-400"> +{order.items.length - 3} more</span>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Warning */}
                            {timeLeft <= 10 && (
                                <motion.div
                                    animate={{ scale: [1, 1.02, 1] }}
                                    transition={{ repeat: Infinity, duration: 0.5 }}
                                    className="bg-red-50 !border !border-red-200 rounded-xl !p-3 flex items-center !gap-2"
                                >
                                    <FiAlertCircle className="text-red-500" />
                                    <span className="text-sm text-red-600 font-medium">
                                        Hurry! Order will be reassigned in {timeLeft}s
                                    </span>
                                </motion.div>
                            )}
                        </div>

                        {/* Action Buttons */}
                        <div className="!p-6 !pt-0 flex !gap-3">
                            <button
                                onClick={handleReject}
                                disabled={isProcessing}
                                className="flex-1 !py-4 bg-gray-100 text-gray-700 rounded-xl font-bold text-lg hover:bg-gray-200 transition-colors disabled:opacity-50 flex items-center justify-center !gap-2"
                            >
                                <FiX size={20} />
                                Reject
                            </button>
                            <button
                                onClick={handleAccept}
                                disabled={isProcessing}
                                className="flex-1 !py-4 bg-primary text-white rounded-xl font-bold text-lg hover:bg-primary-dark transition-colors disabled:opacity-50 flex items-center justify-center !gap-2"
                            >
                                {isProcessing ? (
                                    <div className="!w-6 !h-6 !border-2 !border-white !border-t-transparent rounded-full animate-spin" />
                                ) : (
                                    <>
                                        <FiCheck size={20} />
                                        Accept
                                    </>
                                )}
                            </button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default RiderOrderNotification;
