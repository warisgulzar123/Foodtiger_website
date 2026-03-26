import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { 
    FiPower, FiClock, FiDollarSign, FiCheckCircle, FiLogOut
} from 'react-icons/fi';
import { useGetRiderEarningsQuery, useToggleRiderStatusMutation, useGetRiderStatusQuery } from '../../api/riderApi';
import { useLogoutMutation } from '../../api/authApi';
import { useSocket } from '../../context/SocketContext';
import Loader from '../../components/ui/Loader';
import toast from 'react-hot-toast';

const RiderDashboard = () => {
    const navigate = useNavigate();
    const { user } = useSelector(state => state.auth);
    const { data: statusData, isLoading: isStatusLoading, refetch: refetchStatus } = useGetRiderStatusQuery();
    const { data: earningsData, isLoading: isEarningsLoading } = useGetRiderEarningsQuery();
    const [toggleStatus, { isLoading: isToggling }] = useToggleRiderStatusMutation();
    const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();
    const { socket, isConnected, updateRiderLocation } = useSocket();

    const [isOnline, setIsOnline] = useState(false);
    const [onlineTime, setOnlineTime] = useState(0); // seconds
    const [currentLocation, setCurrentLocation] = useState(null);
    const intervalRef = useRef(null);
    const locationWatchRef = useRef(null);
    const locationSendRef = useRef(null);
    const currentLocationRef = useRef(null); // Ref to avoid stale closure in interval

    // Format time as "Xh Ym"
    const formatTime = (totalSeconds) => {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        return `${hours}h ${minutes}m`;
    };

    // Initialize online status from backend on mount
    useEffect(() => {
        if (statusData?.data) {
            const { isOnline: savedIsOnline, onlineSince } = statusData.data;
            
            console.log('📊 Status data received:', { savedIsOnline, onlineSince });
            
            setIsOnline(savedIsOnline || false);

            // If rider was online, calculate elapsed time from onlineSince
            if (savedIsOnline && onlineSince) {
                const startTime = new Date(onlineSince).getTime();
                const elapsed = Math.floor((Date.now() - startTime) / 1000);
                console.log('⏱️ Calculated elapsed time:', elapsed, 'seconds');
                setOnlineTime(Math.max(0, elapsed));
            } else {
                console.log('⏱️ No onlineSince, setting time to 0');
                setOnlineTime(0);
            }
        }
    }, [statusData]);

    // Real-time timer update
    useEffect(() => {
        console.log('🔄 Timer effect running, isOnline:', isOnline);
        
        if (isOnline) {
            // Start interval to update timer every second
            console.log('⏰ Starting timer interval');
            intervalRef.current = setInterval(() => {
                setOnlineTime(prev => {
                    const newTime = prev + 1;
                    if (newTime % 60 === 0) {
                        console.log('⏱️ Timer:', Math.floor(newTime / 60), 'minutes');
                    }
                    return newTime;
                });
            }, 1000);
        } else {
            // Stop timer
            if (intervalRef.current) {
                console.log('⏹️ Stopping timer interval');
                clearInterval(intervalRef.current);
                intervalRef.current = null;
            }
            setOnlineTime(0);
        }

        // Cleanup on unmount
        return () => {
            if (intervalRef.current) {
                clearInterval(intervalRef.current);
            }
        };
    }, [isOnline]);

    // Refetch status on mount
    useEffect(() => {
        refetchStatus();
    }, [refetchStatus]);

    // Continuous location tracking when online
    useEffect(() => {
        if (isOnline && navigator.geolocation) {
            // Get initial position immediately
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const { latitude, longitude, heading } = position.coords;
                    const loc = { lat: latitude, lng: longitude, heading: heading || 0 };
                    setCurrentLocation(loc);
                    currentLocationRef.current = loc; // Update ref for interval access
                    console.log('📍 Initial rider location:', loc);
                    
                    // Send immediately when going online
                    if (socket && isConnected) {
                        socket.emit('rider_online', { 
                            riderId: user?._id, 
                            lat: latitude, 
                            lng: longitude 
                        });
                        updateRiderLocation(null, latitude, longitude, heading || 0);
                        console.log('📤 Sent initial location to server');
                    }
                },
                (error) => {
                    console.error('Initial location error:', error);
                    toast.error('Could not get your location. Please enable GPS.');
                },
                {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 0
                }
            );

            // Watch position continuously
            locationWatchRef.current = navigator.geolocation.watchPosition(
                (position) => {
                    const { latitude, longitude, heading } = position.coords;
                    const loc = { lat: latitude, lng: longitude, heading: heading || 0 };
                    setCurrentLocation(loc);
                    currentLocationRef.current = loc; // Update ref for interval access
                    console.log('📍 Rider location updated:', { latitude, longitude });
                },
                (error) => {
                    console.error('Location watch error:', error);
                    toast.error('Location tracking failed. Please enable GPS.');
                },
                {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 5000,
                    distanceFilter: 10 // Update every 10 meters
                }
            );

            // Send location to server every 5 seconds via socket
            locationSendRef.current = setInterval(() => {
                const loc = currentLocationRef.current; // Use ref to avoid stale closure
                if (loc && socket && isConnected) {
                    updateRiderLocation(null, loc.lat, loc.lng, loc.heading);
                    console.log('📤 Sending location to server:', loc);
                }
            }, 5000);
        } else {
            // Stop location tracking when offline
            if (locationWatchRef.current) {
                navigator.geolocation.clearWatch(locationWatchRef.current);
                locationWatchRef.current = null;
            }
            if (locationSendRef.current) {
                clearInterval(locationSendRef.current);
                locationSendRef.current = null;
            }
            // Emit rider_offline event
            if (socket && isConnected) {
                socket.emit('rider_offline', { riderId: user?._id });
            }
        }

        return () => {
            if (locationWatchRef.current) {
                navigator.geolocation.clearWatch(locationWatchRef.current);
            }
            if (locationSendRef.current) {
                clearInterval(locationSendRef.current);
            }
        };
    }, [isOnline, socket, isConnected, currentLocation, updateRiderLocation, user?._id]);

    // Redirect based on status - ONLY active riders can access dashboard
    useEffect(() => {
        if (statusData?.data) {
            const status = statusData.data.status;
            if (status === 'pending') {
                navigate('/rider/complete-profile', { replace: true });
            } else if (status === 'pending_verification') {
                navigate('/rider/waiting-for-approval', { replace: true });
            } else if (status === 'rejected') {
                navigate('/rider/rejected', { replace: true });
            } else if (status === 'suspended') {
                navigate('/rider/suspended', { replace: true });
            }
        }
    }, [statusData, navigate]);

    const handleToggleOnline = async () => {
        if (!isOnline) {
            if (!navigator.geolocation) {
                toast.error('Geolocation is not supported by your browser');
                return;
            }

            navigator.geolocation.getCurrentPosition(async (position) => {
                try {
                    const response = await toggleStatus({
                        isOnline: true,
                        lat: position.coords.latitude,
                        lng: position.coords.longitude
                    }).unwrap();
                    
                    console.log('✅ Toggle online response:', response);
                    
                    setIsOnline(true);
                    
                    // Calculate elapsed time from onlineSince
                    const onlineSince = response?.onlineSince || response?.data?.onlineSince;
                    if (onlineSince) {
                        const startTime = new Date(onlineSince).getTime();
                        const elapsed = Math.floor((Date.now() - startTime) / 1000);
                        console.log('⏱️ Setting online time:', elapsed, 'seconds');
                        setOnlineTime(Math.max(0, elapsed));
                    } else {
                        console.log('⚠️ No onlineSince in response, starting from 0');
                        setOnlineTime(0);
                    }
                    
                    toast.success("You're now online!");
                } catch (err) {
                    console.error('❌ Failed to go online:', err);
                    setIsOnline(false);
                    toast.error('Failed to go online');
                }
            }, () => {
                toast.error('Please enable location services to go online');
            });
        } else {
            try {
                await toggleStatus({ isOnline: false }).unwrap();
                setIsOnline(false);
                setOnlineTime(0);
                toast.success("You're now offline");
            } catch (err) {
                console.error('❌ Failed to go offline:', err);
                setIsOnline(true);
                toast.error('Failed to go offline');
            }
        }
    };

    const handleLogout = async () => {
        try {
            await logout().unwrap();
            navigate('/rider/login');
        } catch (error) {
            toast.error('Failed to logout');
        }
    };

    // Loading state
    if (isStatusLoading) return <Loader fullScreen={false} />;

    // If status is not active, don't render dashboard
    const status = statusData?.data?.status;
    if (status !== 'active') {
        return <Loader fullScreen={false} />;
    }

    if (isEarningsLoading) return <Loader fullScreen={false} />;
    const earnings = earningsData?.data || { todayEarned: 0, todayDeliveries: 0 };

    return (
        <div className="!p-4 sm:!p-6 sm:max-w-md !mx-auto w-full flex flex-col items-center !pt-8">
            <h1 className="text-2xl font-bold text-gray-900 !mb-1 text-center w-full">Shift Status</h1>
            <p className="text-gray-500 font-medium text-sm text-center !mb-10 w-full">Tap the button to start receiving orders</p>

            {/* Giant Online/Offline Toggle Button */}
            <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={handleToggleOnline}
                disabled={isToggling}
                className={`relative !w-48 !h-48 rounded-full shadow-2xl flex flex-col items-center justify-center transition-all duration-500 !mb-10 !border-8 ${
                    isOnline
                        ? 'bg-gradient-to-br from-green-400 to-green-600 border-green-100 shadow-green-500/40 text-white'
                        : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50 hover:border-gray-200 shadow-gray-200/50'
                }`}
            >
                {isOnline && (
                    <>
                        <div className="absolute inset-0 rounded-full !border !border-green-400 animate-ping opacity-20" style={{ animationDuration: '2s' }}></div>
                        <div className="absolute -inset-4 rounded-full !border !border-green-400 animate-ping opacity-10" style={{ animationDuration: '3s' }}></div>
                    </>
                )}

                <FiPower size={48} className={`!mb-3 transition-colors ${isOnline ? 'text-white' : 'text-gray-300'}`} />
                <span className="text-xl font-bold uppercase tracking-widest">{isOnline ? 'Online' : 'Offline'}</span>
            </motion.button>

            {/* Today's Quick Stats Grid */}
            <div className="w-full bg-white rounded-2xl !border !border-gray-100 shadow-sm !p-5 !space-y-4">
                <h2 className="font-bold text-gray-900 !mb-2 !border-b !border-gray-100 !pb-2">Today's Summary</h2>

                <div className="grid grid-cols-2 !gap-4">
                    <div className="bg-blue-50/50 !p-4 rounded-xl !border !border-blue-100/50">
                        <div className="flex items-center !gap-2 text-blue-600 !mb-1.5 font-semibold text-sm">
                            <FiCheckCircle /> Deliveries
                        </div>
                        <p className="text-2xl font-bold text-gray-900">{earnings.todayDeliveries}</p>
                    </div>

                    <div className="bg-green-50/50 !p-4 rounded-xl !border !border-green-100/50">
                        <div className="flex items-center !gap-2 text-green-600 !mb-1.5 font-semibold text-sm">
                            <FiDollarSign /> Earned
                        </div>
                        <p className="text-2xl font-bold text-gray-900">Rs. {earnings.todayEarned}</p>
                    </div>

                    <div className="col-span-2 bg-purple-50/50 !p-4 rounded-xl !border !border-purple-100/50 flex justify-between items-center">
                        <div className="flex items-center !gap-2 text-purple-600 font-semibold text-sm">
                            <FiClock /> Time Online
                        </div>
                        <p className="text-lg font-bold text-gray-900">{formatTime(onlineTime)}</p>
                    </div>
                </div>
            </div>

            {/* Logout Button */}
            <button
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="!mt-6 w-full !py-3 bg-gray-100 text-gray-600 rounded-xl font-medium flex items-center justify-center !gap-2 hover:bg-gray-200 transition-colors"
            >
                <FiLogOut /> Logout
            </button>
        </div>
    );
};

export default RiderDashboard;
