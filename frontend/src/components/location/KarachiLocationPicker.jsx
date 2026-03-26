import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FiMapPin, FiSearch, FiCheck, FiNavigation, 
    FiChevronDown, FiX, FiAlertCircle 
} from 'react-icons/fi';
import { 
    KARACHI_AREAS_BY_ZONE, 
    KARACHI_AREAS, 
    AREA_COORDINATES,
    KARACHI_CENTER,
    isWithinKarachi,
    getAreaFromCoords 
} from '../../utils/karachiLocations';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

const KarachiLocationPicker = ({ 
    onLocationSelect, 
    initialLocation = null,
    showMap = true,
    className = '' 
}) => {
    const [selectedArea, setSelectedArea] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [showDropdown, setShowDropdown] = useState(false);
    const [isGettingLocation, setIsGettingLocation] = useState(false);
    const [locationError, setLocationError] = useState(null);
    const [mapCenter, setMapCenter] = useState(KARACHI_CENTER);
    const [markerPosition, setMarkerPosition] = useState(null);
    const dropdownRef = useRef(null);
    const mapRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const markerRef = useRef(null);

    // Initialize with existing location
    useEffect(() => {
        if (initialLocation?.lat && initialLocation?.lng) {
            setMapCenter({ lat: initialLocation.lat, lng: initialLocation.lng });
            setMarkerPosition({ lat: initialLocation.lat, lng: initialLocation.lng });
            
            const area = getAreaFromCoords(initialLocation.lat, initialLocation.lng);
            if (area && area !== 'Karachi') {
                setSelectedArea(area);
            }
        }
    }, [initialLocation]);

    // Initialize Google Maps
    useEffect(() => {
        if (!showMap || !GOOGLE_MAPS_API_KEY || !mapRef.current) return;

        const initMap = () => {
            const map = new window.google.maps.Map(mapRef.current, {
                center: mapCenter,
                zoom: 13,
                disableDefaultUI: true,
                zoomControl: true,
                mapTypeControl: false,
                streetViewControl: false,
                fullscreenControl: false,
                styles: [
                    { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
                ],
            });

            mapInstanceRef.current = map;

            // Add click listener for marker placement
            map.addListener('click', (e) => {
                const lat = e.latLng.lat();
                const lng = e.latLng.lng();
                
                if (isWithinKarachi(lat, lng)) {
                    setMarkerPosition({ lat, lng });
                    updateMarker({ lat, lng });
                    
                    const area = getAreaFromCoords(lat, lng);
                    if (area && area !== 'Karachi') {
                        setSelectedArea(area);
                    }
                    
                    onLocationSelect?.({
                        lat,
                        lng,
                        area: area || 'Karachi',
                        address: `${area || 'Selected location'}, Karachi, Pakistan`
                    });
                } else {
                    setLocationError('Please select a location within Karachi');
                    setTimeout(() => setLocationError(null), 3000);
                }
            });

            // Add initial marker if exists
            if (markerPosition) {
                updateMarker(markerPosition);
            }
        };

        if (!window.google) {
            const script = document.createElement('script');
            script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places`;
            script.async = true;
            script.defer = true;
            script.onload = initMap;
            document.head.appendChild(script);
        } else {
            initMap();
        }
    }, [showMap]);

    const updateMarker = (position) => {
        if (!mapInstanceRef.current) return;

        if (markerRef.current) {
            markerRef.current.setPosition(position);
        } else {
            markerRef.current = new window.google.maps.Marker({
                position,
                map: mapInstanceRef.current,
                draggable: true,
                icon: {
                    url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
                        <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
                            <circle cx="20" cy="20" r="16" fill="#FF2B85" stroke="#fff" stroke-width="3"/>
                            <circle cx="20" cy="20" r="6" fill="#fff"/>
                        </svg>
                    `),
                    scaledSize: new window.google.maps.Size(40, 40),
                    anchor: new window.google.maps.Point(20, 20),
                },
            });

            markerRef.current.addListener('dragend', (e) => {
                const lat = e.latLng.lat();
                const lng = e.latLng.lng();
                
                if (isWithinKarachi(lat, lng)) {
                    setMarkerPosition({ lat, lng });
                    const area = getAreaFromCoords(lat, lng);
                    
                    onLocationSelect?.({
                        lat,
                        lng,
                        area: area || 'Karachi',
                        address: `${area || 'Selected location'}, Karachi, Pakistan`
                    });
                } else {
                    // Snap back to previous position
                    markerRef.current.setPosition(markerPosition);
                    setLocationError('Please keep the marker within Karachi');
                    setTimeout(() => setLocationError(null), 3000);
                }
            });
        }

        mapInstanceRef.current.panTo(position);
    };

    const handleAreaSelect = (area) => {
        setSelectedArea(area);
        setShowDropdown(false);
        setSearchQuery('');
        
        const coords = AREA_COORDINATES[area];
        if (coords) {
            setMapCenter(coords);
            setMarkerPosition(coords);
            
            if (mapInstanceRef.current) {
                updateMarker(coords);
            }
            
            onLocationSelect?.({
                lat: coords.lat,
                lng: coords.lng,
                area,
                address: `${area}, Karachi, Pakistan`
            });
        }
    };

    const handleGetCurrentLocation = () => {
        if (!navigator.geolocation) {
            setLocationError('Geolocation is not supported by your browser');
            return;
        }

        setIsGettingLocation(true);
        setLocationError(null);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;

                if (isWithinKarachi(lat, lng)) {
                    setMapCenter({ lat, lng });
                    setMarkerPosition({ lat, lng });
                    
                    if (mapInstanceRef.current) {
                        updateMarker({ lat, lng });
                    }
                    
                    const area = getAreaFromCoords(lat, lng);
                    if (area && area !== 'Karachi') {
                        setSelectedArea(area);
                    }
                    
                    onLocationSelect?.({
                        lat,
                        lng,
                        area: area || 'Karachi',
                        address: `${area || 'Current location'}, Karachi, Pakistan`
                    });
                } else {
                    setLocationError('Your current location is outside Karachi. FoodTiger is available in Karachi only.');
                }
                
                setIsGettingLocation(false);
            },
            (error) => {
                setIsGettingLocation(false);
                switch (error.code) {
                    case error.PERMISSION_DENIED:
                        setLocationError('Please enable location permissions to use this feature');
                        break;
                    case error.POSITION_UNAVAILABLE:
                        setLocationError('Location information is unavailable');
                        break;
                    case error.TIMEOUT:
                        setLocationError('Location request timed out');
                        break;
                    default:
                        setLocationError('An unknown error occurred');
                }
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    };

    const filteredAreas = searchQuery
        ? KARACHI_AREAS.filter(area => 
            area.toLowerCase().includes(searchQuery.toLowerCase())
        )
        : KARACHI_AREAS;

    // Close dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setShowDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className={`bg-white rounded-2xl ${className}`}>
            {/* Area Selection */}
            <div className="p-4 border-b border-gray-100">
                <label className="block text-sm font-bold text-gray-700 mb-2">
                    Select your area in Karachi
                </label>
                
                <div className="relative" ref={dropdownRef}>
                    <button
                        type="button"
                        onClick={() => setShowDropdown(!showDropdown)}
                        className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 rounded-xl border-2 border-transparent hover:border-primary/20 transition-colors"
                    >
                        <div className="flex items-center gap-3">
                            <FiMapPin className="text-primary" size={18} />
                            <span className={selectedArea ? 'text-gray-900' : 'text-gray-400'}>
                                {selectedArea || 'Select an area...'}
                            </span>
                        </div>
                        <FiChevronDown className={`text-gray-400 transition-transform ${showDropdown ? 'rotate-180' : ''}`} />
                    </button>

                    <AnimatePresence>
                        {showDropdown && (
                            <motion.div
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                className="absolute z-50 w-full mt-2 bg-white rounded-xl shadow-xl border border-gray-100 max-h-80 overflow-hidden"
                            >
                                {/* Search */}
                                <div className="p-3 border-b border-gray-100">
                                    <div className="relative">
                                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                        <input
                                            type="text"
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            placeholder="Search area..."
                                            className="w-full pl-10 pr-4 py-2 bg-gray-50 rounded-lg text-sm focus:ring-2 focus:ring-primary/20 outline-none"
                                            autoFocus
                                        />
                                    </div>
                                </div>

                                {/* Areas List */}
                                <div className="overflow-y-auto max-h-56">
                                    {!searchQuery ? (
                                        // Grouped by zone
                                        Object.entries(KARACHI_AREAS_BY_ZONE).map(([zone, areas]) => (
                                            <div key={zone}>
                                                <div className="px-4 py-2 bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                                    {zone}
                                                </div>
                                                {areas.map(area => (
                                                    <button
                                                        key={area}
                                                        type="button"
                                                        onClick={() => handleAreaSelect(area)}
                                                        className={`w-full px-4 py-2.5 text-left text-sm hover:bg-primary/5 transition-colors flex items-center justify-between ${
                                                            selectedArea === area ? 'bg-primary/10 text-primary font-medium' : 'text-gray-700'
                                                        }`}
                                                    >
                                                        <span>{area}</span>
                                                        {selectedArea === area && <FiCheck className="text-primary" />}
                                                    </button>
                                                ))}
                                            </div>
                                        ))
                                    ) : (
                                        // Flat filtered list
                                        filteredAreas.map(area => (
                                            <button
                                                key={area}
                                                type="button"
                                                onClick={() => handleAreaSelect(area)}
                                                className={`w-full px-4 py-2.5 text-left text-sm hover:bg-primary/5 transition-colors flex items-center justify-between ${
                                                    selectedArea === area ? 'bg-primary/10 text-primary font-medium' : 'text-gray-700'
                                                }`}
                                            >
                                                <span>{area}</span>
                                                {selectedArea === area && <FiCheck className="text-primary" />}
                                            </button>
                                        ))
                                    )}
                                    
                                    {searchQuery && filteredAreas.length === 0 && (
                                        <div className="px-4 py-6 text-center text-gray-500 text-sm">
                                            No areas found matching "{searchQuery}"
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Current Location Button */}
                <button
                    type="button"
                    onClick={handleGetCurrentLocation}
                    disabled={isGettingLocation}
                    className="w-full mt-3 flex items-center justify-center gap-2 px-4 py-3 bg-primary/10 text-primary rounded-xl font-medium hover:bg-primary/20 transition-colors disabled:opacity-50"
                >
                    {isGettingLocation ? (
                        <>
                            <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                            <span>Getting location...</span>
                        </>
                    ) : (
                        <>
                            <FiNavigation size={16} />
                            <span>Use my current location</span>
                        </>
                    )}
                </button>

                {/* Error Message */}
                {locationError && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-3 flex items-start gap-2 p-3 bg-red-50 text-red-600 rounded-lg text-sm"
                    >
                        <FiAlertCircle className="flex-shrink-0 mt-0.5" />
                        <span>{locationError}</span>
                    </motion.div>
                )}
            </div>

            {/* Map */}
            {showMap && GOOGLE_MAPS_API_KEY && (
                <div className="relative">
                    <div ref={mapRef} className="w-full h-48 rounded-b-2xl" />
                    
                    {/* Map Overlay Instructions */}
                    <div className="absolute bottom-3 left-3 right-3 bg-white/90 backdrop-blur-sm rounded-lg px-3 py-2 text-xs text-gray-600 text-center">
                        Tap on the map to pin your exact location
                    </div>
                    
                    {/* Karachi Badge */}
                    <div className="absolute top-3 left-3 bg-primary text-white text-xs font-bold px-3 py-1 rounded-full">
                        📍 Karachi Only
                    </div>
                </div>
            )}

            {/* Fallback Map Preview (no API key) */}
            {showMap && !GOOGLE_MAPS_API_KEY && (
                <div className="h-48 bg-gray-100 rounded-b-2xl flex items-center justify-center">
                    <div className="text-center text-gray-500">
                        <FiMapPin className="mx-auto mb-2" size={32} />
                        <p className="text-sm">Map requires Google Maps API key</p>
                        {selectedArea && (
                            <p className="text-xs mt-1 text-gray-400">{selectedArea}, Karachi</p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default KarachiLocationPicker;
