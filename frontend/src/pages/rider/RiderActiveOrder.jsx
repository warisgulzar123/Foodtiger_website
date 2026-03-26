import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FiNavigation, FiPhone, FiMessageCircle, FiCamera,
    FiCheck, FiDollarSign, FiMapPin, FiPackage, FiClock,
    FiAlertCircle, FiChevronRight, FiArrowLeft
} from 'react-icons/fi';
import { useGetRiderOrderQuery, useUpdateOrderStatusMutation, useUploadProofMutation } from '../../api/riderApi';
import { useSocket } from '../../context/SocketContext';
import toast from 'react-hot-toast';
import Loader from '../../components/ui/Loader';

// Karachi bounds
const KARACHI_BOUNDS = {
    north: 25.1,
    south: 24.7,
    east: 67.3,
    west: 66.8
};

const RiderActiveOrder = () => {
    const { orderId } = useParams();
    const navigate = useNavigate();
    const mapRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const watchIdRef = useRef(null);
    
    const [currentStep, setCurrentStep] = useState('pickup'); // pickup, navigating, arrived, complete
    const [showCamera, setShowCamera] = useState(false);
    const [capturedPhoto, setCapturedPhoto] = useState(null);
    const [codAmount, setCodAmount] = useState(0);
    const [showCodModal, setShowCodModal] = useState(false);
    const [eta, setEta] = useState(null);

    const { data: orderData, isLoading, refetch } = useGetRiderOrderQuery(orderId);
    const [updateStatus] = useUpdateOrderStatusMutation();
    const [uploadProof] = useUploadProofMutation();
    const { socket, isConnected, updateRiderLocation } = useSocket();

    const order = orderData?.data;

    // Initialize map
    useEffect(() => {
        if (!order || mapInstanceRef.current) return;

        const initMap = () => {
            const map = new window.google.maps.Map(mapRef.current, {
                center: { 
                    lat: order.restaurant?.location?.coordinates?.[1] || 24.8607,
                    lng: order.restaurant?.location?.coordinates?.[0] || 67.0011
                },
                zoom: 15,
                restriction: {
                    latLngBounds: {
                        north: KARACHI_BOUNDS.north,
                        south: KARACHI_BOUNDS.south,
                        east: KARACHI_BOUNDS.east,
                        west: KARACHI_BOUNDS.west
                    },
                    strictBounds: true
                },
                disableDefaultUI: true,
                zoomControl: true
            });

            mapInstanceRef.current = map;

            // Add markers
            if (currentStep === 'pickup') {
                addRestaurantMarker(map, order.restaurant);
            } else {
                addCustomerMarker(map, order.deliveryAddress);
                drawRoute(map);
            }
        };

        if (!window.google?.maps) {
            const script = document.createElement('script');
            script.src = `https://maps.googleapis.com/maps/api/js?key=${import.meta.env.VITE_GOOGLE_MAPS_KEY}`;
            script.onload = initMap;
            document.head.appendChild(script);
        } else {
            initMap();
        }

        return () => {
            if (watchIdRef.current) {
                navigator.geolocation.clearWatch(watchIdRef.current);
            }
        };
    }, [order, currentStep]);

    // Track rider location
    useEffect(() => {
        if (!order || currentStep === 'complete') return;

        watchIdRef.current = navigator.geolocation.watchPosition(
            (position) => {
                const { latitude, longitude, heading } = position.coords;
                
                // Send to backend via socket helper
                if (socket && isConnected) {
                    updateRiderLocation(orderId, latitude, longitude, heading || 0);
                }

                // Update map marker if navigating
                if (mapInstanceRef.current && currentStep === 'navigating') {
                    mapInstanceRef.current.panTo({ lat: latitude, lng: longitude });
                }
            },
            (error) => console.error('Location error:', error),
            { enableHighAccuracy: true, maximumAge: 5000 }
        );

        return () => {
            if (watchIdRef.current) {
                navigator.geolocation.clearWatch(watchIdRef.current);
            }
        };
    }, [order, currentStep, socket, orderId]);

    // Socket listeners
    useEffect(() => {
        if (!socket) return;

        socket.on('eta_update', (data) => {
            if (data.orderId === orderId) {
                setEta(data.eta);
            }
        });

        return () => {
            socket.off('eta_update');
        };
    }, [socket, orderId]);

    const addRestaurantMarker = (map, restaurant) => {
        new window.google.maps.Marker({
            position: {
                lat: restaurant?.location?.coordinates?.[1] || 24.8607,
                lng: restaurant?.location?.coordinates?.[0] || 67.0011
            },
            map,
            icon: {
                url: '/images/restaurant-marker.png',
                scaledSize: new window.google.maps.Size(40, 40)
            }
        });
    };

    const addCustomerMarker = (map, address) => {
        new window.google.maps.Marker({
            position: {
                lat: address?.coordinates?.[1] || 24.8607,
                lng: address?.coordinates?.[0] || 67.0011
            },
            map,
            icon: {
                url: '/images/home-marker.png',
                scaledSize: new window.google.maps.Size(40, 40)
            }
        });
    };

    const drawRoute = async (map) => {
        // Draw pink route
        const directionsService = new window.google.maps.DirectionsService();
        const directionsRenderer = new window.google.maps.DirectionsRenderer({
            polylineOptions: {
                strokeColor: '#E21B70',
                strokeWeight: 5
            },
            suppressMarkers: true
        });

        directionsRenderer.setMap(map);

        const origin = await new Promise((resolve) => {
            navigator.geolocation.getCurrentPosition(
                (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
                () => resolve({ lat: 24.8607, lng: 67.0011 })
            );
        });

        directionsService.route({
            origin,
            destination: {
                lat: order?.deliveryAddress?.coordinates?.[1],
                lng: order?.deliveryAddress?.coordinates?.[0]
            },
            travelMode: 'DRIVING'
        }, (result, status) => {
            if (status === 'OK') {
                directionsRenderer.setDirections(result);
            }
        });
    };

    const handleConfirmPickup = async () => {
        try {
            await updateStatus({ orderId, status: 'picked_up' }).unwrap();
            setCurrentStep('navigating');
            toast.success('Pickup confirmed!');
            
            // Reinitialize map for delivery route
            if (mapInstanceRef.current) {
                mapInstanceRef.current = null;
                setTimeout(() => {
                    if (mapRef.current) {
                        const map = new window.google.maps.Map(mapRef.current, {
                            center: { 
                                lat: order.deliveryAddress?.coordinates?.[1] || 24.8607,
                                lng: order.deliveryAddress?.coordinates?.[0] || 67.0011
                            },
                            zoom: 15
                        });
                        mapInstanceRef.current = map;
                        addCustomerMarker(map, order.deliveryAddress);
                        drawRoute(map);
                    }
                }, 100);
            }
        } catch (error) {
            toast.error('Failed to confirm pickup');
        }
    };

    const handleArrived = async () => {
        try {
            setCurrentStep('arrived');
            toast.success('You have arrived!');
        } catch (error) {
            toast.error('Failed');
        }
    };

    const handleOpenCamera = () => {
        setShowCamera(true);
    };

    const handleCapturePhoto = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setCapturedPhoto(reader.result);
            };
            reader.readAsDataURL(file);
            setShowCamera(false);
        }
    };

    const handleCompleteDelivery = async () => {
        if (order.paymentMethod === 'cod') {
            setCodAmount(order.totalAmount);
            setShowCodModal(true);
        } else {
            await completeOrder();
        }
    };

    const completeOrder = async (collectedAmount = 0) => {
        try {
            // Upload proof photo if captured
            let proofUrl = null;
            if (capturedPhoto) {
                const formData = new FormData();
                const blob = await fetch(capturedPhoto).then(r => r.blob());
                formData.append('photo', blob, 'proof.jpg');
                const result = await uploadProof({ orderId, formData }).unwrap();
                proofUrl = result.data?.url;
            }

            await updateStatus({ 
                orderId, 
                status: 'delivered',
                proofPhoto: proofUrl,
                codCollected: collectedAmount
            }).unwrap();

            setCurrentStep('complete');
            toast.success('Delivery completed!');
            
            setTimeout(() => {
                navigate('/rider/home');
            }, 2000);
        } catch (error) {
            toast.error('Failed to complete delivery');
        }
    };

    const handleCollectCod = () => {
        completeOrder(codAmount);
        setShowCodModal(false);
    };

    if (isLoading) return <Loader />;

    if (currentStep === 'complete') {
        return (
            <div className="min-h-screen bg-green-50 flex items-center justify-center !p-4">
                <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="text-center"
                >
                    <div className="!w-24 !h-24 bg-green-500 rounded-full flex items-center justify-center !mx-auto !mb-6">
                        <FiCheck size={48} className="text-white" />
                    </div>
                    <h1 className="text-2xl font-bold text-gray-900 !mb-2">Delivery Complete!</h1>
                    <p className="text-gray-500">Great job! Redirecting...</p>
                </motion.div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            {/* Header */}
            <div className="bg-white !p-4 flex items-center !gap-4 shadow-sm">
                <button onClick={() => navigate(-1)} className="!p-2 hover:bg-gray-100 rounded-lg">
                    <FiArrowLeft size={20} />
                </button>
                <div className="flex-1">
                    <h1 className="font-bold text-gray-900">
                        {currentStep === 'pickup' ? 'Pickup Order' : 
                         currentStep === 'navigating' ? 'Deliver Order' : 
                         'Complete Delivery'}
                    </h1>
                    <p className="text-sm text-gray-500">#{order?.orderCode}</p>
                </div>
                <span className={`!px-3 !py-1 rounded-full text-xs font-bold ${
                    order?.paymentMethod === 'cod' 
                        ? 'bg-yellow-100 text-yellow-700' 
                        : 'bg-green-100 text-green-700'
                }`}>
                    {order?.paymentMethod?.toUpperCase()}
                </span>
            </div>

            {/* Map */}
            <div ref={mapRef} className="h-[40vh] w-full" />

            {/* Content */}
            <div className="flex-1 !p-4 !space-y-4">
                {/* Restaurant/Customer Info */}
                <div className="bg-white rounded-2xl p-4 shadow-sm">
                    {currentStep === 'pickup' ? (
                        <>
                            <div className="flex items-start gap-3">
                                <div className="!w-10 !h-10 rounded-full bg-orange-100 flex items-center justify-center">
                                    <FiPackage className="text-orange-500" size={18} />
                                </div>
                                <div className="flex-1">
                                    <p className="font-bold text-gray-900">{order?.restaurant?.name}</p>
                                    <p className="text-sm text-gray-500">{order?.restaurant?.address}</p>
                                </div>
                            </div>
                            <div className="mt-4 flex gap-2">
                                <a
                                    href={`tel:${order?.restaurant?.phone}`}
                                    className="flex-1 py-2 bg-gray-100 rounded-xl text-center font-medium text-gray-700 flex items-center justify-center gap-2"
                                >
                                    <FiPhone size={16} /> Call
                                </a>
                                <button
                                    onClick={() => {}}
                                    className="flex-1 py-2 bg-primary/10 rounded-xl text-center font-medium text-primary flex items-center justify-center gap-2"
                                >
                                    <FiMessageCircle size={16} /> Chat
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="flex items-start gap-3">
                                <div className="!w-10 !h-10 rounded-full bg-primary/10 flex items-center justify-center">
                                    <FiMapPin className="text-primary" size={18} />
                                </div>
                                <div className="flex-1">
                                    <p className="font-bold text-gray-900">{order?.customer?.name}</p>
                                    <p className="text-sm text-gray-500">{order?.deliveryAddress?.address}</p>
                                    {eta && (
                                        <p className="text-xs text-primary !mt-1">
                                            ETA: {eta.duration} min
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div className="mt-4 flex gap-2">
                                <a
                                    href={`tel:${order?.customer?.phone}`}
                                    className="flex-1 py-2 bg-gray-100 rounded-xl text-center font-medium text-gray-700 flex items-center justify-center gap-2"
                                >
                                    <FiPhone size={16} /> Call
                                </a>
                                <button
                                    onClick={() => {}}
                                    className="flex-1 py-2 bg-primary/10 rounded-xl text-center font-medium text-primary flex items-center justify-center gap-2"
                                >
                                    <FiMessageCircle size={16} /> Chat
                                </button>
                            </div>
                        </>
                    )}
                </div>

                {/* Order Items */}
                <div className="bg-white rounded-2xl p-4 shadow-sm">
                    <h3 className="font-bold text-gray-900 mb-3">Order Items</h3>
                    <div className="!space-y-2">
                        {order?.items?.map((item, i) => (
                            <div key={i} className="flex justify-between text-sm">
                                <span className="text-gray-600">{item.quantity}x {item.name}</span>
                                <span className="font-medium">Rs. {item.totalPrice}</span>
                            </div>
                        ))}
                    </div>
                    <div className="!border-t !mt-3 !pt-3 flex justify-between font-bold">
                        <span>Total</span>
                        <span>Rs. {order?.totalAmount}</span>
                    </div>
                </div>

                {/* Photo Proof */}
                {capturedPhoto && (
                    <div className="bg-white rounded-2xl p-4 shadow-sm">
                        <h3 className="font-bold text-gray-900 mb-3">Delivery Proof</h3>
                        <img src={capturedPhoto} alt="Proof" className="w-full h-40 object-cover rounded-xl" />
                    </div>
                )}
            </div>

            {/* Bottom Actions */}
            <div className="!p-4 bg-white !border-t">
                {currentStep === 'pickup' && (
                    <button
                        onClick={handleConfirmPickup}
                        className="w-full !py-4 bg-primary text-white rounded-2xl font-bold flex items-center justify-center !gap-2"
                    >
                        <FiCheck size={20} />
                        Confirm Pickup
                    </button>
                )}

                {currentStep === 'navigating' && (
                    <div className="flex !gap-3">
                        <button
                            onClick={handleOpenCamera}
                            className="!py-4 !px-6 bg-gray-100 rounded-2xl font-bold flex items-center justify-center !gap-2"
                        >
                            <FiCamera size={20} />
                        </button>
                        <button
                            onClick={handleArrived}
                            className="flex-1 !py-4 bg-primary text-white rounded-2xl font-bold flex items-center justify-center !gap-2"
                        >
                            <FiMapPin size={20} />
                            I've Arrived
                        </button>
                    </div>
                )}

                {currentStep === 'arrived' && (
                    <div className="space-y-3">
                        <button
                            onClick={handleOpenCamera}
                            className="w-full !py-4 bg-gray-100 rounded-2xl font-bold flex items-center justify-center !gap-2"
                        >
                            <FiCamera size={20} />
                            {capturedPhoto ? 'Retake Photo' : 'Take Delivery Photo'}
                        </button>
                        <button
                            onClick={handleCompleteDelivery}
                            className="w-full !py-4 bg-green-500 text-white rounded-2xl font-bold flex items-center justify-center !gap-2"
                        >
                            <FiCheck size={20} />
                            Complete Delivery
                        </button>
                    </div>
                )}
            </div>

            {/* Camera Modal */}
            <AnimatePresence>
                {showCamera && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black z-50 flex flex-col"
                    >
                        <div className="!p-4 flex justify-between items-center">
                            <button onClick={() => setShowCamera(false)} className="text-white">
                                <FiArrowLeft size={24} />
                            </button>
                            <span className="text-white font-bold">Take Photo</span>
                            <div className="w-6" />
                        </div>
                        
                        <div className="flex-1 flex items-center justify-center">
                            <div className="!w-64 !h-64 !border-2 !border-white rounded-2xl flex items-center justify-center">
                                <p className="text-white/50 text-center text-sm !px-4">
                                    Position the delivered order in frame
                                </p>
                            </div>
                        </div>

                        <div className="!p-8 flex justify-center">
                            <label className="!w-20 !h-20 rounded-full bg-white flex items-center justify-center cursor-pointer">
                                <input
                                    type="file"
                                    accept="image/*"
                                    capture="environment"
                                    onChange={handleCapturePhoto}
                                    className="hidden"
                                />
                                <FiCamera size={32} className="text-gray-800" />
                            </label>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* COD Modal */}
            <AnimatePresence>
                {showCodModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 flex items-end justify-center z-50"
                        onClick={() => setShowCodModal(false)}
                    >
                        <motion.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            className="bg-white rounded-t-3xl w-full max-w-lg !p-6"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="text-center !mb-6">
                                <div className="!w-16 !h-16 bg-yellow-100 rounded-full flex items-center justify-center !mx-auto !mb-4">
                                    <FiDollarSign size={32} className="text-yellow-600" />
                                </div>
                                <h3 className="text-lg font-bold text-gray-900">Collect Cash on Delivery</h3>
                                <p className="text-gray-500 !mt-1">Customer will pay in cash</p>
                            </div>

                            <div className="bg-gray-50 rounded-2xl !p-4 !mb-6">
                                <p className="text-sm text-gray-500 !mb-1">Amount to Collect</p>
                                <p className="text-3xl font-black text-gray-900">Rs. {codAmount}</p>
                            </div>

                            <div className="space-y-3">
                                <button
                                    onClick={handleCollectCod}
                                    className="w-full !py-4 bg-green-500 text-white rounded-2xl font-bold"
                                >
                                    Cash Collected - Complete Delivery
                                </button>
                                <button
                                    onClick={() => setShowCodModal(false)}
                                    className="w-full !py-4 bg-gray-100 rounded-2xl font-medium text-gray-700"
                                >
                                    Cancel
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default RiderActiveOrder;
