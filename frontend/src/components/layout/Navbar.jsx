import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import {
    FiMenu, FiX, FiUser, FiLogOut, FiShoppingCart, FiHeart, FiMapPin, FiChevronDown, FiSearch, FiTarget, FiNavigation
} from 'react-icons/fi';
import { useLogoutMutation } from '../../api/authApi';
import { clearCredentials } from '../../features/authSlice';
import { useSocket } from '../../context/SocketContext';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';

const Navbar = ({ onCartClick }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
    const [langOpen, setLangOpen] = useState(false);
    const [isLocating, setIsLocating] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    // Location state with localStorage persistence
    const [selectedAddress, setSelectedAddress] = useState(() => {
        const saved = localStorage.getItem('userLocation');
        return saved ? JSON.parse(saved).address : '';
    });

    const { user, isAuthenticated } = useSelector((state) => state.auth);
    const { items } = useSelector((state) => state.cart);
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const [logout] = useLogoutMutation();
    const { socket, isConnected } = useSocket();

    // Calculate total items in cart
    const cartItemCount = items.reduce((total, item) => total + item.quantity, 0);

    useEffect(() => {
        if (socket && isConnected && user) {
            socket.on('unread_update', (data) => {
                if (!window.location.pathname.includes(data.orderId)) {
                    toast('New message received!', {
                        icon: '💬',
                        duration: 3000,
                        position: 'bottom-right'
                    });
                }
            });
            return () => socket.off('unread_update');
        }
    }, [socket, isConnected, user]);

    // Geolocation function
    const detectLocation = () => {
        if (!navigator.geolocation) {
            toast.error('Geolocation is not supported by your browser');
            return;
        }
        
        setIsLocating(true);
        
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                
                // Try Google Maps API first, fallback to basic location
                const googleApiKey = import.meta.env.VITE_GOOGLE_MAPS_KEY;
                
                if (googleApiKey) {
                    try {
                        const response = await fetch(
                            `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${googleApiKey}`
                        );
                        const data = await response.json();
                        
                        if (data.results?.[0]) {
                            const address = data.results[0].formatted_address;
                            const locationData = {
                                lat: latitude,
                                lng: longitude,
                                address: address.split(',')[0],
                                fullAddress: address
                            };
                            setSelectedAddress(locationData.address);
                            localStorage.setItem('userLocation', JSON.stringify(locationData));
                            window.dispatchEvent(new CustomEvent('locationChanged'));
                            setIsAddressModalOpen(false);
                            toast.success('Location detected successfully!');
                        } else {
                            // Fallback if no results
                            setLocationFallback(latitude, longitude);
                        }
                    } catch (err) {
                        console.error('Geocoding error:', err);
                        setLocationFallback(latitude, longitude);
                    }
                } else {
                    // No API key, use fallback
                    setLocationFallback(latitude, longitude);
                }
                
                setIsLocating(false);
            },
            (error) => {
                setIsLocating(false);
                let errorMsg = 'Could not detect location';
                
                switch (error.code) {
                    case error.PERMISSION_DENIED:
                        errorMsg = 'Location permission denied. Please enable location access.';
                        break;
                    case error.POSITION_UNAVAILABLE:
                        errorMsg = 'Location information unavailable.';
                        break;
                    case error.TIMEOUT:
                        errorMsg = 'Location request timed out.';
                        break;
                }
                
                toast.error(errorMsg);
            },
            { 
                enableHighAccuracy: true, 
                timeout: 15000,
                maximumAge: 0
            }
        );
    };

    // Fallback location setter with OpenStreetMap Nominatim (free, no API key needed)
    const setLocationFallback = async (lat, lng) => {
        try {
            // Use OpenStreetMap Nominatim for free reverse geocoding
            const response = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
                {
                    headers: {
                        'Accept-Language': 'en'
                    }
                }
            );
            const data = await response.json();
            
            if (data && data.address) {
                // Try to get the most specific address component
                const addr = data.address;
                const addressName = addr.suburb || addr.neighbourhood || addr.quarter || 
                                   addr.city_district || addr.residential || 
                                   addr.town || addr.city || addr.village ||
                                   addr.county || 'Current Location';
                
                const locationData = { 
                    lat, 
                    lng, 
                    address: addressName,
                    fullAddress: data.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`
                };
                setSelectedAddress(addressName);
                localStorage.setItem('userLocation', JSON.stringify(locationData));
                window.dispatchEvent(new CustomEvent('locationChanged'));
                setIsAddressModalOpen(false);
                toast.success(`Location: ${addressName}`);
            } else {
                // If Nominatim fails, use coordinates
                const locationData = { 
                    lat, 
                    lng, 
                    address: 'Current Location',
                    fullAddress: `${lat.toFixed(4)}, ${lng.toFixed(4)}`
                };
                setSelectedAddress('Current Location');
                localStorage.setItem('userLocation', JSON.stringify(locationData));
                window.dispatchEvent(new CustomEvent('locationChanged'));
                setIsAddressModalOpen(false);
                toast.success('Location detected!');
            }
        } catch (err) {
            console.error('Nominatim error:', err);
            // Final fallback
            const locationData = { 
                lat, 
                lng, 
                address: 'Current Location',
                fullAddress: `${lat.toFixed(4)}, ${lng.toFixed(4)}`
            };
            setSelectedAddress('Current Location');
            localStorage.setItem('userLocation', JSON.stringify(locationData));
            window.dispatchEvent(new CustomEvent('locationChanged'));
            setIsAddressModalOpen(false);
            toast.success('Location detected!');
        }
    };

    const handleLogout = async () => {
        try {
            await logout().unwrap();
            dispatch(clearCredentials());
            toast.success('Logged out successfully');
            navigate('/');
        } catch (err) {
            dispatch(clearCredentials());
            navigate('/');
        }
    };

    const getDashboardLink = () => {
        if (!user) return '/';
        switch (user.role) {
            case 'admin': return '/admin/dashboard';
            case 'restaurant': return '/restaurant/dashboard';
            case 'rider': return '/rider/dashboard';
            default: return '/dashboard';
        }
    };

    const cities = ['Islamabad', 'Lahore', 'Karachi', 'Rawalpindi', 'Peshawar'];

    const handleSearch = (e) => {
        if (e.key === 'Enter' && searchQuery.trim()) {
            navigate(`/restaurants?search=${encodeURIComponent(searchQuery.trim())}`);
        }
    };

    // Real-time search dispatch
    const handleSearchChange = (e) => {
        const value = e.target.value;
        setSearchQuery(value);
        // Dispatch custom event for real-time filtering
        window.dispatchEvent(new CustomEvent('navbarSearch', { 
            detail: { search: value } 
        }));
    };

    return (
        <nav className="!h-14 sm:!h-16 bg-white sticky top-0 z-50 shadow-sm">
            <div className="max-w-[1280px] !mx-auto !px-4 sm:!px-6 !h-full flex items-center justify-between !gap-2 sm:!gap-4">
                {/* LEFT SECTION: Logo + Location */}
                <div className="flex items-center !gap-2 sm:!gap-6 shrink-0">
                    {/* Mobile Toggle */}
                    <button
                        onClick={() => setIsOpen(!isOpen)}
                        className="lg:hidden text-gray-700 hover:text-pink-500 transition-colors !p-1.5 sm:!p-2"
                    >
                        {isOpen ? <FiX size={22} /> : <FiMenu size={22} />}
                    </button>

                    {/* Logo */}
                    <Link 
                        to="/" 
                        className="text-xl sm:text-2xl font-bold tracking-tight no-underline flex items-center shrink-0 font-display text-pink-500"
                    >
                        FoodTiger
                    </Link>

                    {/* Location Selector */}
                    <div
                        onClick={() => setIsAddressModalOpen(true)}
                        className="hidden lg:flex items-center !gap-2 cursor-pointer group !px-4 !py-2 rounded-full bg-gray-100 hover:bg-gray-200 transition-all shrink-0 w-[220px]"
                    >
                        <FiMapPin className={`${selectedAddress ? 'text-pink-500' : 'text-gray-400'} shrink-0`} size={16} />
                        <span className={`text-sm font-medium truncate flex-1 ${selectedAddress ? 'text-gray-900' : 'text-gray-500'}`}>
                            {selectedAddress || 'Select delivery address'}
                        </span>
                        <FiChevronDown className="text-gray-400 group-hover:translate-y-0.5 transition-transform shrink-0" size={14} />
                    </div>
                </div>

                {/* CENTER: Search Bar */}
               <div className="hidden md:flex items-center relative flex-1 max-w-md !mx-4">
  {/* Search Icon */}
  <FiSearch
    className="absolute !left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
    size={20}
  />

  {/* Input */}
  <input
    type="text"
    value={searchQuery}
    onChange={handleSearchChange}
    onKeyDown={handleSearch}
    placeholder="Search for restaurants or dishes..."
    className="w-full !pl-12 !pr-10 !py-1 rounded-full text-[15px] text-gray-700 placeholder-gray-400 
               bg-white border border-gray-300 shadow-sm
               focus:outline-none focus:ring-2 focus:ring-pink-500 focus:border-pink-500
               transition-all duration-300"
  />

  {/* Clear Button */}
  {searchQuery && (
    <button
      onClick={() => {
        setSearchQuery('');
        window.dispatchEvent(new CustomEvent('navbarSearch', { detail: { search: '' } }));
      }}
      className="absolute !right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 
                 transition-colors duration-200"
    >
      <FiX size={18} />
    </button>
  )}
</div>

                {/* RIGHT SECTION: Language + Cart + User */}
                <div className="flex items-center !gap-1 sm:!gap-3 shrink-0 font-inter">

  {/* Language Dropdown (only English) */}
  <div className="relative">
    <button
      onClick={() => setLangOpen(!langOpen)}
      className="hidden md:flex items-center !gap-1 !px-3 !py-2 rounded-lg text-sm font-medium text-gray-700 
                 hover:bg-gray-100 transition-colors duration-200"
    >
      <span>EN</span>
      <FiChevronDown className={`text-gray-400 transition-transform duration-200 ${langOpen ? 'rotate-180' : ''}`} size={14} />
    </button>

    <AnimatePresence>
      {langOpen && (
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.95 }}
          className="absolute !right-0 !mt-2 !w-28 bg-white rounded-xl shadow-lg !border !border-gray-100 !py-1 z-50 overflow-hidden"
        >
          <button 
            onClick={() => setLangOpen(false)}
            className="w-full !text-left !px-4 !py-2 text-sm font-medium text-gray-700 hover:bg-pink-50 hover:text-pink-500 transition-colors"
          >
            English
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  </div>

  {/* Authentication Buttons */}
  {!isAuthenticated ? (
    <div className="flex items-center !gap-1 sm:!gap-2">
      <Link 
        to="/login" 
        className="hidden sm:block text-gray-700 hover:text-pink-500 font-medium text-sm transition-colors !px-2 sm:!px-3 !py-2"
      >
        Log in
      </Link>
      <Link 
        to="/register" 
        className="flex items-center !gap-1 sm:!gap-2 !px-3 sm:!px-4 !py-1.5 sm:!py-2 rounded-full bg-pink-500 text-white text-xs sm:text-sm font-semibold 
                   hover:bg-pink-600 transition-colors"
      >
        <FiUser size={14} className="sm:hidden" /> <span className="hidden sm:inline">Sign up</span><span className="sm:hidden">Sign up</span>
      </Link>
    </div>
  ) : (
    <div className="flex items-center !gap-2 sm:!gap-3">

      {/* Cart Button */}
      <button 
        onClick={onCartClick}
        className="relative text-gray-600 hover:text-pink-500 transition-colors !p-1.5 sm:!p-2 hover:bg-gray-50 rounded-full"
      >
        <FiShoppingCart size={18} className="sm:!w-5 sm:!h-5" />
        {cartItemCount > 0 && (
          <span className="absolute !-top-0.5 !-right-0.5 sm:!-top-1 sm:!-right-1 bg-pink-500 text-white text-[9px] sm:text-[10px] font-bold !w-3.5 !h-3.5 sm:!w-4 sm:!h-4 rounded-full flex items-center justify-center">
            {cartItemCount}
          </span>
        )}
      </button>

      {/* User Profile Dropdown */}
      <div className="relative">
        <button
          onClick={() => setProfileOpen(!profileOpen)}
          className="flex items-center !gap-1.5 sm:!gap-2 rounded-full bg-pink-500 text-white !px-3 sm:!px-4 !py-1.5 sm:!py-2 text-xs sm:text-sm font-medium 
                     hover:bg-pink-600 transition-colors"
        >
          <FiUser size={14} className="sm:!w-4 sm:!h-4" />
          <span className="hidden sm:inline">{user?.name?.split(' ')[0] || 'User'}</span>
          <FiChevronDown className={`transition-transform duration-200 ${profileOpen ? 'rotate-180' : ''}`} size={12} />
        </button>

        <AnimatePresence>
          {profileOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="absolute !right-0 !mt-2 !w-56 bg-white rounded-xl shadow-lg !border !border-gray-100 !py-2 z-50 overflow-hidden"
            >
              <div className="!px-4 !py-3 bg-gray-50 !border-b !border-gray-100">
                <p className="text-sm font-medium text-gray-900 truncate">{user?.name}</p>
                <p className="text-xs text-gray-500 truncate">{user?.email}</p>
              </div>
              <Link 
                to={getDashboardLink()} 
                onClick={() => setProfileOpen(false)}
                className="flex items-center !gap-3 !px-4 !py-2.5 text-sm text-gray-700 hover:bg-pink-50 hover:text-pink-500 font-medium transition-colors"
              >
                <FiUser size={16} /> Dashboard
              </Link>
              <Link 
                to="/favorites" 
                onClick={() => setProfileOpen(false)}
                className="flex items-center !gap-3 !px-4 !py-2.5 text-sm text-gray-700 hover:bg-pink-50 hover:text-pink-500 font-medium transition-colors"
              >
                <FiHeart size={16} /> Favorites
              </Link>
              <button 
                onClick={() => { setProfileOpen(false); handleLogout(); }}
                className="flex items-center !gap-3 !px-4 !py-2.5 text-sm text-red-600 hover:bg-red-50 w-full font-medium transition-colors"
              >
                <FiLogOut size={16} /> Logout
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

    </div>
  )}
</div>
            </div>

            {/* Address Modal */}
            <Modal
                isOpen={isAddressModalOpen}
                onClose={() => setIsAddressModalOpen(false)}
                title="Delivery address"
                maxWidth="max-w-lg"
            >
                <div className="!space-y-5">
                    {/* Search Input */}
                    <div className="relative">
                        <FiSearch className="absolute !left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <input
                            type="text"
                            placeholder="Enter your street or area name"
                            className="w-full !pl-11 !pr-4 !py-3 bg-gray-50 !border !border-gray-200 rounded-xl outline-none focus:border-[#FF2B85] focus:bg-white transition-all font-medium text-sm"
                            autoFocus
                        />
                    </div>

                    {/* Current Location Button */}
                    <button
                        onClick={detectLocation}
                        disabled={isLocating}
                        className="w-full flex items-center !gap-3 !p-3 !border !border-gray-200 rounded-xl hover:border-[#FF2B85] hover:bg-[#FF2B85]/5 transition-all group"
                    >
                        <div className="!p-2 rounded-lg bg-[#FF2B85]/10 group-hover:bg-[#FF2B85]/20 transition-colors">
                            <FiNavigation className="text-[#FF2B85]" size={18} />
                        </div>
                        <div className="text-left">
                            <p className="font-medium text-gray-900 text-sm">
                                {isLocating ? 'Detecting location...' : 'Use current location'}
                            </p>
                            <p className="text-xs text-gray-500">Using GPS</p>
                        </div>
                    </button>

                    {/* Popular Cities */}
                    <div>
                        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider !mb-3">Popular Cities</p>
                        <div className="grid grid-cols-2 !gap-2">
                            {cities.map(city => (
                                <button
                                    key={city}
                                    onClick={() => {
                                        setSelectedAddress(city);
                                        localStorage.setItem('userLocation', JSON.stringify({ address: city }));
                                        window.dispatchEvent(new CustomEvent('locationChanged'));
                                        setIsAddressModalOpen(false);
                                    }}
                                    className="flex items-center !gap-2 !p-3 !border !border-gray-100 rounded-xl hover:border-[#FF2B85] hover:bg-[#FF2B85]/5 transition-all font-medium text-sm group"
                                >
                                    <div className="!p-1.5 rounded-lg bg-gray-50 group-hover:bg-[#FF2B85]/10 transition-colors">
                                        <FiMapPin size={14} className="text-gray-400 group-hover:text-[#FF2B85]" />
                                    </div>
                                    <span className="text-gray-700 group-hover:text-gray-900">{city}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </Modal>

            {/* Mobile Menu */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="lg:hidden absolute top-full !left-0 !right-0 bg-white !border-b !border-gray-100 shadow-xl z-40 overflow-hidden"
                    >
                        <div className="!p-4 !space-y-2">
                            {/* Mobile Search */}
                            <div className="relative !mb-3">
                                <FiSearch className="absolute !left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={handleSearchChange}
                                    onKeyDown={handleSearch}
                                    placeholder="Search restaurants or dishes..."
                                    className="w-full !pl-11 !pr-4 !py-3 bg-gray-50 rounded-xl text-sm outline-none focus:ring-2 focus:ring-pink-500/20"
                                />
                            </div>
                            
                            <Link to="/" onClick={() => setIsOpen(false)} className="block !p-3 rounded-xl font-medium text-gray-700 hover:bg-gray-50 hover:text-[#FF2B85] transition-colors no-underline">Home</Link>
                            <Link to="/restaurants" onClick={() => setIsOpen(false)} className="block !p-3 rounded-xl font-medium text-gray-700 hover:bg-gray-50 hover:text-[#FF2B85] transition-colors no-underline">Restaurants</Link>
                            
                            {/* Mobile Location */}
                            <button 
                                onClick={() => { setIsOpen(false); setIsAddressModalOpen(true); }}
                                className="flex items-center !gap-2 !p-3 rounded-xl font-medium text-gray-700 hover:bg-gray-50 hover:text-[#FF2B85] transition-colors w-full"
                            >
                                <FiMapPin size={18} />
                                {selectedAddress || 'Set location'}
                            </button>
                            
                            {!isAuthenticated ? (
                                <div className="grid grid-cols-2 !gap-2 !pt-2 !border-t !border-gray-100 !mt-2">
                                    <Link to="/login" onClick={() => setIsOpen(false)} className="text-center !py-2.5 rounded-xl !border !border-gray-200 font-medium no-underline hover:border-[#FF2B85] text-sm">Log in</Link>
                                    <Link to="/register" onClick={() => setIsOpen(false)} className="text-center !py-2.5 rounded-xl bg-[#FF2B85] text-white font-medium no-underline hover:bg-[#E31C5F] text-sm">Sign up</Link>
                                </div>
                            ) : (
                                <div className="!pt-2 !border-t !border-gray-100 !space-y-1 !mt-2">
                                    <Link to={getDashboardLink()} onClick={() => setIsOpen(false)} className="block !p-3 rounded-xl font-medium text-gray-700 hover:bg-gray-50 no-underline">Dashboard</Link>
                                    <button onClick={() => { setIsOpen(false); handleLogout(); }} className="block !p-3 rounded-xl font-medium text-red-600 hover:bg-red-50 w-full text-left">Logout</button>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </nav>
    );
};

export default Navbar;
