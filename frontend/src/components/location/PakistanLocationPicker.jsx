import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FiMapPin, FiSearch, FiCheck, FiNavigation, 
    FiChevronDown, FiAlertCircle 
} from 'react-icons/fi';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { 
    PAKISTAN_CITIES,
    ALL_CITIES,
    CITIES_BY_PROVINCE,
    CITY_AREAS,
    PAKISTAN_CENTER,
    PAKISTAN_BOUNDARIES,
    isWithinPakistan,
    getCityFromCoords,
    getCityCoords,
    getCityAreas,
    getCityAreasByZone,
} from '../../utils/pakistanLocations';

// Custom marker icon for Leaflet
const customMarkerIcon = L.divIcon({
    className: 'custom-marker',
    html: `
        <div style="
            width: 40px;
            height: 40px;
            position: relative;
        ">
            <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
                <circle cx="20" cy="20" r="16" fill="#FF2B85" stroke="#fff" stroke-width="3"/>
                <circle cx="20" cy="20" r="6" fill="#fff"/>
            </svg>
        </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
});

// Component to handle map events
const MapEventsHandler = ({ onMapClick, onMapReady }) => {
    useMapEvents({
        click: (e) => {
            onMapClick(e.latlng.lat, e.latlng.lng);
        },
    });
    return null;
};

// Component to update map center
const MapCenterUpdater = ({ center, zoom }) => {
    const map = useMap();
    useEffect(() => {
        map.setView([center.lat, center.lng], zoom);
    }, [center, zoom, map]);
    return null;
};

const PakistanLocationPicker = ({ 
    onLocationSelect, 
    initialLocation = null,
    showMap = true,
    className = '' 
}) => {
    const [selectedCity, setSelectedCity] = useState(null);
    const [selectedArea, setSelectedArea] = useState(null);
    const [citySearchQuery, setCitySearchQuery] = useState('');
    const [areaSearchQuery, setAreaSearchQuery] = useState('');
    const [showCityDropdown, setShowCityDropdown] = useState(false);
    const [showAreaDropdown, setShowAreaDropdown] = useState(false);
    const [isGettingLocation, setIsGettingLocation] = useState(false);
    const [locationError, setLocationError] = useState(null);
    const [mapCenter, setMapCenter] = useState(PAKISTAN_CENTER);
    const [mapZoom, setMapZoom] = useState(6);
    const [markerPosition, setMarkerPosition] = useState(null);
    const cityDropdownRef = useRef(null);
    const areaDropdownRef = useRef(null);

    // Initialize with existing location
    useEffect(() => {
        if (initialLocation?.lat && initialLocation?.lng) {
            setMapCenter({ lat: initialLocation.lat, lng: initialLocation.lng });
            setMarkerPosition({ lat: initialLocation.lat, lng: initialLocation.lng });
            setMapZoom(13);
            
            if (initialLocation.city) {
                setSelectedCity(initialLocation.city);
            }
            if (initialLocation.area) {
                setSelectedArea(initialLocation.area);
            }
        }
    }, [initialLocation]);

    const handleMapClick = useCallback((lat, lng) => {
        if (isWithinPakistan(lat, lng)) {
            setMarkerPosition({ lat, lng });
            
            const city = getCityFromCoords(lat, lng);
            if (city) {
                setSelectedCity(city);
            }
            
            onLocationSelect?.({
                lat,
                lng,
                city: city || 'Pakistan',
                area: '',
                address: `${city || 'Selected location'}, Pakistan`
            });
        } else {
            setLocationError('Please select a location within Pakistan');
            setTimeout(() => setLocationError(null), 3000);
        }
    }, [onLocationSelect]);

    const handleCitySelect = (city) => {
        setSelectedCity(city);
        setSelectedArea(null);
        setShowCityDropdown(false);
        setCitySearchQuery('');
        
        const coords = getCityCoords(city);
        if (coords) {
            setMapCenter({ lat: coords.lat, lng: coords.lng });
            setMarkerPosition({ lat: coords.lat, lng: coords.lng });
            setMapZoom(13);
            
            onLocationSelect?.({
                lat: coords.lat,
                lng: coords.lng,
                city,
                area: '',
                address: `${city}, Pakistan`
            });
        }
    };

    const handleAreaSelect = (area) => {
        setSelectedArea(area);
        setShowAreaDropdown(false);
        setAreaSearchQuery('');
        
        onLocationSelect?.({
            lat: markerPosition?.lat || mapCenter.lat,
            lng: markerPosition?.lng || mapCenter.lng,
            city: selectedCity,
            area,
            address: `${area}, ${selectedCity}, Pakistan`
        });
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

                if (isWithinPakistan(lat, lng)) {
                    setMapCenter({ lat, lng });
                    setMarkerPosition({ lat, lng });
                    setMapZoom(15);
                    
                    const city = getCityFromCoords(lat, lng);
                    if (city) {
                        setSelectedCity(city);
                    }
                    
                    onLocationSelect?.({
                        lat,
                        lng,
                        city: city || 'Pakistan',
                        area: '',
                        address: `${city || 'Current location'}, Pakistan`
                    });
                } else {
                    setLocationError('Your current location is outside Pakistan. Please select a location within Pakistan.');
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

    // Filter cities based on search
    const filteredCities = citySearchQuery
        ? ALL_CITIES.filter(city => 
            city.toLowerCase().includes(citySearchQuery.toLowerCase())
        )
        : [];

    // Get areas for selected city
    const cityAreas = selectedCity ? getCityAreas(selectedCity) : [];
    const cityAreasByZone = selectedCity ? getCityAreasByZone(selectedCity) : {};
    
    const filteredAreas = areaSearchQuery
        ? cityAreas.filter(area => 
            area.toLowerCase().includes(areaSearchQuery.toLowerCase())
        )
        : cityAreas;

    // Close dropdowns on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (cityDropdownRef.current && !cityDropdownRef.current.contains(e.target)) {
                setShowCityDropdown(false);
            }
            if (areaDropdownRef.current && !areaDropdownRef.current.contains(e.target)) {
                setShowAreaDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className={`bg-white rounded-2xl ${className}`}>
            {/* City Selection */}
            <div className="!p-4 !border-b !border-gray-100">
                <label className="block text-sm font-bold text-gray-700 !mb-2">
                    Select your city
                </label>
                
                <div className="relative" ref={cityDropdownRef}>
                    <button
                        type="button"
                        onClick={() => setShowCityDropdown(!showCityDropdown)}
                        className="!w-full flex items-center justify-between !px-4 !py-3 bg-gray-50 rounded-xl !border-2 !border-transparent hover:!border-primary/20 transition-colors"
                    >
                        <div className="flex items-center !gap-3">
                            <FiMapPin className="text-primary" size={18} />
                            <span className={selectedCity ? 'text-gray-900' : 'text-gray-400'}>
                                {selectedCity || 'Select a city...'}
                            </span>
                        </div>
                        <FiChevronDown className={`text-gray-400 transition-transform ${showCityDropdown ? 'rotate-180' : ''}`} />
                    </button>

                    <AnimatePresence>
                        {showCityDropdown && (
                            <motion.div
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                className="absolute z-[1000] !w-full !mt-2 bg-white rounded-xl shadow-xl !border !border-gray-100 max-h-80 overflow-hidden"
                            >
                                {/* Search */}
                                <div className="!p-3 !border-b !border-gray-100">
                                    <div className="relative">
                                        <FiSearch className="absolute !left-3 !top-1/2 -translate-y-1/2 text-gray-400" />
                                        <input
                                            type="text"
                                            value={citySearchQuery}
                                            onChange={(e) => setCitySearchQuery(e.target.value)}
                                            placeholder="Search city..."
                                            className="!w-full !pl-10 !pr-4 !py-2 bg-gray-50 rounded-lg text-sm focus:ring-2 focus:ring-primary/20 outline-none"
                                            autoFocus
                                        />
                                    </div>
                                </div>

                                {/* Cities List */}
                                <div className="overflow-y-auto max-h-56">
                                    {!citySearchQuery ? (
                                        // Grouped by province
                                        Object.entries(CITIES_BY_PROVINCE).map(([province, cities]) => (
                                            <div key={province}>
                                                <div className="!px-4 !py-2 bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                                    {province}
                                                </div>
                                                {cities.map(city => (
                                                    <button
                                                        key={city}
                                                        type="button"
                                                        onClick={() => handleCitySelect(city)}
                                                        className={`!w-full !px-4 !py-2.5 text-left text-sm hover:bg-primary/5 transition-colors flex items-center justify-between ${
                                                            selectedCity === city ? 'bg-primary/10 text-primary font-medium' : 'text-gray-700'
                                                        }`}
                                                    >
                                                        <span>{city}</span>
                                                        {selectedCity === city && <FiCheck className="text-primary" />}
                                                    </button>
                                                ))}
                                            </div>
                                        ))
                                    ) : (
                                        // Flat filtered list
                                        filteredCities.map(city => (
                                            <button
                                                key={city}
                                                type="button"
                                                onClick={() => handleCitySelect(city)}
                                                className={`!w-full !px-4 !py-2.5 text-left text-sm hover:bg-primary/5 transition-colors flex items-center justify-between ${
                                                    selectedCity === city ? 'bg-primary/10 text-primary font-medium' : 'text-gray-700'
                                                }`}
                                            >
                                                <span>{city}</span>
                                                {selectedCity === city && <FiCheck className="text-primary" />}
                                            </button>
                                        ))
                                    )}
                                    
                                    {citySearchQuery && filteredCities.length === 0 && (
                                        <div className="!px-4 !py-6 text-center text-gray-500 text-sm">
                                            No cities found matching "{citySearchQuery}"
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* Area Selection (if city has areas) */}
            {selectedCity && cityAreas.length > 0 && (
                <div className="!p-4 !border-b !border-gray-100">
                    <label className="block text-sm font-bold text-gray-700 !mb-2">
                        Select your area in {selectedCity}
                    </label>
                    
                    <div className="relative" ref={areaDropdownRef}>
                        <button
                            type="button"
                            onClick={() => setShowAreaDropdown(!showAreaDropdown)}
                            className="!w-full flex items-center justify-between !px-4 !py-3 bg-gray-50 rounded-xl !border-2 !border-transparent hover:!border-primary/20 transition-colors"
                        >
                            <div className="flex items-center !gap-3">
                                <FiMapPin className="text-primary" size={18} />
                                <span className={selectedArea ? 'text-gray-900' : 'text-gray-400'}>
                                    {selectedArea || 'Select an area...'}
                                </span>
                            </div>
                            <FiChevronDown className={`text-gray-400 transition-transform ${showAreaDropdown ? 'rotate-180' : ''}`} />
                        </button>

                        <AnimatePresence>
                            {showAreaDropdown && (
                                <motion.div
                                    initial={{ opacity: 0, y: -10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -10 }}
                                    className="absolute z-[1000] !w-full !mt-2 bg-white rounded-xl shadow-xl !border !border-gray-100 max-h-80 overflow-hidden"
                                >
                                    {/* Search */}
                                    <div className="!p-3 !border-b !border-gray-100">
                                        <div className="relative">
                                            <FiSearch className="absolute !left-3 !top-1/2 -translate-y-1/2 text-gray-400" />
                                            <input
                                                type="text"
                                                value={areaSearchQuery}
                                                onChange={(e) => setAreaSearchQuery(e.target.value)}
                                                placeholder="Search area..."
                                                className="!w-full !pl-10 !pr-4 !py-2 bg-gray-50 rounded-lg text-sm focus:ring-2 focus:ring-primary/20 outline-none"
                                                autoFocus
                                            />
                                        </div>
                                    </div>

                                    {/* Areas List */}
                                    <div className="overflow-y-auto max-h-56">
                                        {!areaSearchQuery ? (
                                            // Grouped by zone
                                            Object.entries(cityAreasByZone).map(([zone, areas]) => (
                                                <div key={zone}>
                                                    <div className="!px-4 !py-2 bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                                        {zone}
                                                    </div>
                                                    {areas.map(area => (
                                                        <button
                                                            key={area}
                                                            type="button"
                                                            onClick={() => handleAreaSelect(area)}
                                                            className={`!w-full !px-4 !py-2.5 text-left text-sm hover:bg-primary/5 transition-colors flex items-center justify-between ${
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
                                                    className={`!w-full !px-4 !py-2.5 text-left text-sm hover:bg-primary/5 transition-colors flex items-center justify-between ${
                                                        selectedArea === area ? 'bg-primary/10 text-primary font-medium' : 'text-gray-700'
                                                    }`}
                                                >
                                                    <span>{area}</span>
                                                    {selectedArea === area && <FiCheck className="text-primary" />}
                                                </button>
                                            ))
                                        )}
                                        
                                        {areaSearchQuery && filteredAreas.length === 0 && (
                                            <div className="!px-4 !py-6 text-center text-gray-500 text-sm">
                                                No areas found matching "{areaSearchQuery}"
                                            </div>
                                        )}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
            )}

            {/* Current Location Button */}
            <div className="!p-4">
                <button
                    type="button"
                    onClick={handleGetCurrentLocation}
                    disabled={isGettingLocation}
                    className="!w-full flex items-center justify-center !gap-2 !px-4 !py-3 bg-primary/10 text-primary rounded-xl font-medium hover:bg-primary/20 transition-colors disabled:opacity-50"
                >
                    {isGettingLocation ? (
                        <>
                            <div className="!w-4 !h-4 !border-2 !border-primary !border-t-transparent rounded-full animate-spin" />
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
                        className="!mt-3 flex items-start !gap-2 !p-3 bg-red-50 text-red-600 rounded-lg text-sm"
                    >
                        <FiAlertCircle className="flex-shrink-0 !mt-0.5" />
                        <span>{locationError}</span>
                    </motion.div>
                )}
            </div>

            {/* Map - Using Leaflet/OpenStreetMap (No API key required) */}
            {showMap && (
                <div className="relative">
                    <div className="!w-full !h-48 rounded-b-2xl overflow-hidden">
                        <MapContainer
                            center={[mapCenter.lat, mapCenter.lng]}
                            zoom={mapZoom}
                            style={{ height: '100%', width: '100%' }}
                            scrollWheelZoom={true}
                            zoomControl={true}
                        >
                            <TileLayer
                                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />
                            <MapEventsHandler onMapClick={handleMapClick} />
                            <MapCenterUpdater center={mapCenter} zoom={mapZoom} />
                            {markerPosition && (
                                <Marker 
                                    position={[markerPosition.lat, markerPosition.lng]} 
                                    icon={customMarkerIcon}
                                />
                            )}
                        </MapContainer>
                    </div>
                    
                    {/* Map Overlay Instructions */}
                    <div className="absolute bottom-3 left-3 right-3 bg-white/90 backdrop-blur-sm rounded-lg !px-3 !py-2 text-xs text-gray-600 text-center z-[500]">
                        Tap on the map to pin your exact location
                    </div>
                    
                    {/* Pakistan Badge */}
                    <div className="absolute top-3 left-3 bg-primary text-white text-xs font-bold !px-3 !py-1 rounded-full z-[500]">
                        📍 Pakistan
                    </div>
                </div>
            )}
        </div>
    );
};

export default PakistanLocationPicker;
