import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useSelector } from 'react-redux';
import {
    FiSearch, FiMapPin, FiClock, FiStar, FiTruck, FiX, FiCheck, FiFilter, 
    FiChevronDown, FiArrowRight, FiShoppingBag, FiChevronLeft, FiChevronRight
} from 'react-icons/fi';
import { Helmet } from 'react-helmet-async';
import { useInView } from 'react-intersection-observer';
import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import CartSidebar from '../../components/cart/CartSidebar';
import { RestaurantCardSkeleton } from '../../components/ui/Skeleton';
import { useGetRestaurantsQuery } from '../../api/restaurantApi';
import toast from 'react-hot-toast';


// Cuisine categories with images from public folder
const CUISINE_CATEGORIES = [
    { name: 'Fast Food', image: '/fast_food.png', count: 247 },
    { name: 'Biryani', image: '/biryani.png', count: 189 },
    { name: 'Pizza', image: '/pizza_icon_webp_1772855689326.png', count: 156 },
    { name: 'Pakistani', image: '/pqkistani_food.png', count: 142 },
    { name: 'Burgers', image: '/burger_icon_webp_1772855722321.png', count: 98 },
    { name: 'Chinese', image: '/chines_food.png', count: 87 },
    { name: 'Desserts', image: '/dessert_icon_webp_1772855815938.png', count: 76 },
    { name: 'BBQ', image: '/bbq_icon_webp_1772855783989.png', count: 65 },
];

// Cuisine list for filters
const CUISINE_FILTERS = [
    { name: 'Fast Food', count: 247 },
    { name: 'Biryani', count: 189 },
    { name: 'Pizza', count: 156 },
    { name: 'Pakistani', count: 142 },
    { name: 'Burgers', count: 98 },
    { name: 'Chinese', count: 87 },
    { name: 'Desserts', count: 76 },
    { name: 'BBQ', count: 65 },
    { name: 'Paratha', count: 54 },
    { name: 'Drinks', count: 43 },
];

// Professional Restaurant Card Component
const RestaurantCard = ({ res }) => {
    const navigate = useNavigate();
    
    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            whileHover={{ y: -6 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            onClick={() => navigate(`/restaurant/${res._id || res.id}`)}
            className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer !border !border-gray-100"
        >
            {/* Image Container */}
            <div className="relative aspect-[16/10] overflow-hidden">
                <img
                    src={res.coverImage?.url || 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800&h=450&fit=crop'}
                    alt={res.name}
                    className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                    loading="lazy"
                />
                {/* Offer Badge - Consistent positioning */}
                <div className="absolute !top-3 !left-3 bg-gradient-to-r from-pink-500 to-pink-400 text-white !px-3 !py-1.5 rounded-lg text-xs font-bold shadow-lg">
                    20% OFF
                </div>
                {/* Favorite Button - Consistent positioning */}
                <button className="absolute !top-3 !right-3 !w-9 !h-9 bg-white rounded-full flex items-center justify-center shadow-md hover:bg-gray-50 transition-colors">
                    <FiStar className="text-gray-400 hover:text-pink-500" size={16} />
                </button>
            </div>

            {/* Content - Consistent padding */}
            <div className="!p-4">
                {/* Restaurant Name */}
                <h3 className="font-bold text-gray-900 text-base !mb-1 line-clamp-1">
                    {res.name}
                </h3>
                
                {/* Cuisine Tags */}
                <p className="text-sm text-gray-500 !mb-3 line-clamp-1">
                    {res.cuisine?.join(' • ') || 'Various Cuisines'}
                </p>

                {/* Rating Row */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center !gap-3">
                        {/* Rating Badge */}
                        <div className="flex items-center !gap-1 bg-pink-50 !px-2.5 !py-1 rounded-md">
                            <FiStar className="text-pink-500 fill-pink-500" size={12} />
                            <span className="font-bold text-pink-600 text-sm">{res.averageRating?.toFixed(1) || '4.5'}</span>
                        </div>
                        
                        {/* Delivery Time */}
                        <div className="flex items-center !gap-1 text-gray-500">
                            <FiClock size={12} className="text-pink-400" />
                            <span className="font-medium text-xs">{res.deliveryTime || '30-40 min'}</span>
                        </div>
                    </div>
                    
                    {/* Price Range */}
                    <span className="text-gray-400 font-semibold text-xs">
                        {Array(res.priceRange || 2).fill('Rs').join('')}
                    </span>
                </div>

                {/* Free Delivery Badge */}
                {res.deliveryFee === 0 && (
                    <div className="!mt-3 flex items-center !gap-1.5 text-emerald-600 text-xs font-medium">
                        <FiTruck size={12} />
                        <span>Free delivery</span>
                    </div>
                )}
            </div>
        </motion.div>
    );
};

const HomePage = () => {
    const navigate = useNavigate();
    const { items } = useSelector((state) => state.cart);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState(null);
    const categoriesRef = useRef(null);

    // Calculate total items in cart
    const cartItemCount = items.reduce((total, item) => total + item.quantity, 0);

    // Filter & Sort States
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [page, setPage] = useState(1);
    const [sortBy, setSortBy] = useState('relevance');
    const [selectedCuisines, setSelectedCuisines] = useState([]);
    const [cuisineSearch, setCuisineSearch] = useState('');
    const [quickFilters, setQuickFilters] = useState([]);
    const [offers, setOffers] = useState([]);
    const [priceRange, setPriceRange] = useState([0, 5000]);
    const [debouncedPrice, setDebouncedPrice] = useState([0, 5000]);
    const [userLocation, setUserLocation] = useState(() => {
        const saved = localStorage.getItem('userLocation');
        return saved ? JSON.parse(saved) : null;
    });

    // Debounce search
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    // Debounce price range
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedPrice(priceRange);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [priceRange]);

    // Listen for location changes (custom event + storage)
    useEffect(() => {
        const handleLocationChange = (e) => {
            const saved = localStorage.getItem('userLocation');
            if (saved) {
                setUserLocation(JSON.parse(saved));
            }
        };
        
        // Listen for custom event (same tab)
        window.addEventListener('locationChanged', handleLocationChange);
        // Listen for storage event (other tabs)
        const handleStorageChange = (e) => {
            if (e.key === 'userLocation') {
                setUserLocation(e.newValue ? JSON.parse(e.newValue) : null);
            }
        };
        window.addEventListener('storage', handleStorageChange);
        
        return () => {
            window.removeEventListener('locationChanged', handleLocationChange);
            window.removeEventListener('storage', handleStorageChange);
        };
    }, []);

    // Listen for navbar search changes
    useEffect(() => {
        const handleNavbarSearch = (e) => {
            if (e.detail?.search !== undefined) {
                setSearchQuery(e.detail.search);
            }
        };
        window.addEventListener('navbarSearch', handleNavbarSearch);
        return () => window.removeEventListener('navbarSearch', handleNavbarSearch);
    }, []);

    // Backend API Fetch
    const { data: restaurantsData, isLoading, isError } = useGetRestaurantsQuery({
        page,
        limit: 12,
        search: debouncedSearch,
        sort: sortBy,
        cuisine: selectedCuisines.join(','),
        minPrice: debouncedPrice[0],
        maxPrice: debouncedPrice[1],
        rating: quickFilters.includes('ratings4+') ? 4 : undefined,
        freeDelivery: offers.includes('freeDelivery') ? true : undefined,
        lat: userLocation?.lat,
        lng: userLocation?.lng,
    });

    const restaurantsList = restaurantsData?.data || [];
    const totalCount = restaurantsData?.total || 0;

    // Infinity Scroll Trigger
    const { ref, inView } = useInView({ threshold: 0.1 });

    useEffect(() => {
        if (inView && restaurantsData?.pages > page) {
            setPage(prev => prev + 1);
        }
    }, [inView]);

    const toggleCuisine = (c) => {
        setPage(1);
        setSelectedCuisines(prev =>
            prev.includes(c) ? prev.filter(item => item !== c) : [...prev, c]
        );
    };

    const toggleQuickFilter = (filter) => {
        setPage(1);
        setQuickFilters(prev =>
            prev.includes(filter) ? prev.filter(f => f !== filter) : [...prev, filter]
        );
    };

    const toggleOffer = (offer) => {
        setPage(1);
        setOffers(prev =>
            prev.includes(offer) ? prev.filter(o => o !== offer) : [...prev, offer]
        );
    };

    const resetFilters = () => {
        setSearchQuery('');
        setDebouncedSearch('');
        setSelectedCuisines([]);
        setSortBy('relevance');
        setQuickFilters([]);
        setOffers([]);
        setPriceRange([0, 5000]);
        setCuisineSearch('');
        setPage(1);
    };

    const filteredCuisines = CUISINE_FILTERS.filter(c =>
        c.name.toLowerCase().includes(cuisineSearch.toLowerCase())
    );

    // Filters Sidebar Component
    const FiltersSidebar = ({ isMobile = false }) => (
        <div className="w-full !p-6">
            {/* Filters Header */}
            <div className="flex items-center justify-between !mb-6 !pb-4 !border !border-b !border-gray-100">
                <h3 className="font-semibold text-gray-900 text-lg">Filters</h3>
                <button 
                    onClick={resetFilters}
                    className="text-sm font-semibold text-pink-500 hover:text-pink-600 hover:bg-pink-50 !py-1.5 !px-4 rounded-lg transition-colors"
                >
                    Reset all
                </button>
            </div>

            {/* Sort By Section */}
            <div className="!mb-6">
                <p className="text-sm font-medium text-gray-500 !mb-4">Sort by</p>
                <div className="!space-y-3">
                    {[
                        { id: 'relevance', label: 'Relevance' },
                        { id: 'deliveryTime', label: 'Fastest delivery' },
                        { id: 'distance', label: 'Distance' },
                        { id: 'rating', label: 'Top rated' }
                    ].map(sort => (
                        <label key={sort.id} className="flex items-center cursor-pointer group">
                            <div className="relative flex items-center justify-center !w-5 !h-5 shrink-0">
                                <input
                                    type="radio"
                                    name="sort"
                                    checked={sortBy === sort.id}
                                    onChange={() => { setSortBy(sort.id); setPage(1); }}
                                    className="peer appearance-none !w-5 !h-5 !border-2 !border-gray-300 rounded-full checked:!border-pink-500 transition-all cursor-pointer"
                                />
                                <div className="absolute !w-2.5 !h-2.5 rounded-full bg-pink-500 scale-0 peer-checked:scale-100 transition-transform pointer-events-none" />
                            </div>
                            <span className={`!ml-4 text-sm transition-colors ${sortBy === sort.id ? 'text-gray-900 font-medium' : 'text-gray-600 group-hover:text-gray-900'}`}>
                                {sort.label}
                            </span>
                        </label>
                    ))}
                </div>
            </div>

            {/* Quick filters Section */}
            <div className="!mb-6">
                <p className="text-sm font-medium text-gray-500 !mb-3 font-display">Quick filters</p>
                <div className="flex flex-wrap !gap-2">
                    {[
                        { id: 'ratings4+', label: 'Ratings 4+' },
                        { id: 'superRestaurants', label: 'Super restaurant' }
                    ].map(filter => (
                        <button
                            key={filter.id}
                            onClick={() => toggleQuickFilter(filter.id)}
                            className={`!px-4 !py-2 rounded-full text-sm font-medium transition-all ${
                                quickFilters.includes(filter.id)
                                    ? 'bg-pink-500 text-white'
                                    : 'bg-white !border !border-gray-200 text-gray-700 hover:!border-pink-500'
                            }`}
                        >
                            {filter.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Offers Section */}
            <div className="!mb-6">
                <p className="text-sm font-medium text-gray-500 !mb-3 font-display">Offers</p>
                <div className="!space-y-2">
                    {[
                        { id: 'freeDelivery', label: 'Free delivery' },
                        { id: 'acceptsVouchers', label: 'Accepts vouchers' }
                    ].map(offer => (
                        <label key={offer.id} className="flex items-center cursor-pointer group !py-1.5">
                            <div className="relative !w-5 !h-5 shrink-0">
                                <input
                                    type="checkbox"
                                    checked={offers.includes(offer.id)}
                                    onChange={() => toggleOffer(offer.id)}
                                    className="peer appearance-none !w-5 !h-5 !border-2 !border-gray-300 rounded-md checked:bg-pink-500 checked:!border-pink-500 transition-all cursor-pointer"
                                />
                                <FiCheck className="absolute inset-0 m-auto text-white !w-3 !h-3 opacity-0 peer-checked:opacity-100 pointer-events-none" />
                            </div>
                            <span className={`!ml-3 text-sm transition-colors ${offers.includes(offer.id) ? 'text-gray-900 font-medium' : 'text-gray-600 group-hover:text-gray-900'}`}>
                                {offer.label}
                            </span>
                        </label>
                    ))}
                </div>
            </div>

            {/* Cuisines Section */}
            <div className="!mb-6">
                <p className="text-sm font-semibold text-gray-900 !mb-3 font-display">Cuisines</p>
                
                {/* Cuisine Search */}
                <div className="relative !mb-3">
                    <FiSearch className="absolute !left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                    <input
                        type="text"
                        value={cuisineSearch}
                        onChange={(e) => setCuisineSearch(e.target.value)}
                        placeholder="Search cuisine..."
                        className="w-full !pl-8 !pr-3 !py-2 bg-gray-100 rounded-full text-sm outline-none focus:ring-2 focus:ring-pink-500/20 transition-all"
                    />
                </div>

                {/* Cuisine List */}
                <div className="!space-y-2 max-h-48 overflow-y-auto !pr-1">
                    {filteredCuisines.map(cuisine => (
                        <label key={cuisine.name} className="flex items-center justify-between cursor-pointer group !py-1.5">
                            <div className="flex items-center">
                                <div className="relative !w-5 !h-5 shrink-0">
                                    <input
                                        type="checkbox"
                                        checked={selectedCuisines.includes(cuisine.name)}
                                        onChange={() => toggleCuisine(cuisine.name)}
                                        className="peer appearance-none !w-5 !h-5 !border-2 !border-gray-300 rounded-md checked:bg-pink-500 checked:!border-pink-500 transition-all cursor-pointer"
                                    />
                                    <FiCheck className="absolute inset-0 m-auto text-white !w-3 !h-3 opacity-0 peer-checked:opacity-100 pointer-events-none" />
                                </div>
                                <span className={`!ml-3 text-sm transition-colors ${selectedCuisines.includes(cuisine.name) ? 'text-gray-900 font-medium' : 'text-gray-600 group-hover:text-gray-900'}`}>
                                    {cuisine.name}
                                </span>
                            </div>
                            <span className="text-xs text-gray-400">({cuisine.count})</span>
                        </label>
                    ))}
                </div>
            </div>

            {/* Price Range Section */}
            <div>
                <p className="text-sm font-medium text-gray-500 !mb-3 font-display">Price</p>
                <div className="!px-1">
                    <input
                        type="range"
                        min="0"
                        max="5000"
                        value={priceRange[1]}
                        onChange={(e) => setPriceRange([priceRange[0], parseInt(e.target.value)])}
                        className="w-full !h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-pink-500"
                    />
                    <div className="flex justify-between !mt-2 text-xs text-gray-500">
                        <span>Rs. {priceRange[0]}</span>
                        <span>Rs. {priceRange[1]}</span>
                    </div>
                </div>
            </div>
        </div>
    );

    return (
        <div className="bg-white min-h-screen font-sans">
            <Helmet>
                <title>FoodTiger | Delicious food, delivered fast</title>
                <meta name="description" content="Order from your favorite restaurants and get food delivered to your doorstep in minutes." />
            </Helmet>

            <Navbar onCartClick={() => setIsCartOpen(true)} />

            {/* Hero Banner Section - 50/50 Split Layout */}
            <section className="w-full !min-h-[500px] flex flex-col lg:flex-row">
              {/* LEFT COLUMN - 50% Gradient Background */}
              <div className="w-full lg:w-1/2 bg-gradient-to-br from-pink-600 via-pink-500 to-pink-400 flex items-center justify-center !px-6 sm:!px-10 lg:!px-12 !py-12 lg:!py-0">

  <div className="w-full max-w-lg flex flex-col !gap-6 sm:!gap-7 text-white text-center lg:text-left">

    <motion.h1
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="text-3xl sm:text-4xl md:text-5xl font-bold leading-tight"
    >
      Delicious food,<br />delivered fast
    </motion.h1>

    <motion.p
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.2 }}
      className="text-base sm:text-lg md:text-[20px] text-white/90 leading-relaxed"
    >
      Order from your favorite restaurants and get it delivered to your doorstep in minutes.
    </motion.p>

    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.3 }}
      className="flex justify-center lg:justify-start"
    >
    <Link
      to="/restaurants"
      className="inline-flex items-center !gap-3 
      bg-white text-[#FF2B85]
      !px-6 !py-2.5 sm:!py-3
      rounded-full
      font-semibold text-base sm:text-lg
      shadow-lg
      hover:-translate-y-1 hover:shadow-xl  
      transition-all duration-300"
    >
      Order Now
      <FiArrowRight size={18}/>
    </Link>
    </motion.div>

    {/* Stats - Hidden on mobile */}
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.4 }}
      className="hidden lg:flex items-center !gap-3 text-[17px] text-pink-100"
    >
      <span className="flex items-center !gap-1 font-semibold text-white">
        4.8 <FiStar className="text-yellow-300 fill-yellow-300" size={20} />
      </span>

      <span>•</span>
      <span>500+ reviews</span>

      <span>•</span>
      <span>20 min avg delivery</span>
    </motion.div>

    {/* Free Delivery Badge - Hidden on mobile */}
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.5 }}
      className="hidden lg:flex justify-start"
    >
     <span className="inline-flex items-center !gap-2 
bg-emerald-500 text-white
!px-4 !py-2.5
rounded-full
text-sm font-semibold
shadow-md"
>
  <FiTruck size={16} />
  <span>Free Delivery On First Order</span>
</span> 
    </motion.div>

  </div>

</div>
                
                {/* RIGHT COLUMN - 50% Full Image */}
                <div className="w-full lg:w-1/2 !h-[300px] lg:!h-auto lg:!min-h-[500px]">
                    <motion.img 
                        initial={{ opacity: 0, scale: 1.1 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.6, delay: 0.2 }}
                        src="https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800&h=600&fit=crop"
                        alt="Delicious food"
                        className="w-full h-full object-cover"
                    />
                </div>
            </section>

            {/* Main Content */}
            <main className="max-w-[1250px] !mx-auto !px-6 !py-16">
                {/* Categories Section */}
                <section className="!mb-16">
                    {/* Heading */}
                    <h2 className="text-3xl font-bold !mb-8 text-gray-800 text-center">
                        What's on your mind?
                    </h2>

                    {/* Categories Horizontal Scroll with Outside Arrows */}
                    <div className="relative flex items-center !gap-2 sm:!gap-4">
                        {/* Left Arrow - Outside */}
                        <button 
                            onClick={() => categoriesRef.current?.scrollBy({ left: -200, behavior: 'smooth' })}
                            className="shrink-0 !w-8 !h-8 sm:!w-12 sm:!h-12 bg-white rounded-full shadow-lg flex items-center justify-center hover:bg-gray-50 transition-all duration-300 hover:shadow-xl"
                        >
                            <FiChevronLeft className="text-gray-600" size={20} />
                        </button>
                        
                        {/* Categories Scroll Container */}
                        <div 
                            ref={categoriesRef}
                            className="flex overflow-x-auto !gap-4 sm:!gap-6 md:!gap-10 !pb-4 scrollbar-hide scroll-smooth flex-1"
                        >
                            {CUISINE_CATEGORIES.map((cat, index) => (
                                <motion.div
                                    key={cat.name}
                                    whileHover={{ y: -8 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={() => navigate(`/restaurants?category=${cat.name}`)}
                                    className="flex flex-col items-center !gap-2 sm:!gap-3 shrink-0 cursor-pointer group"
                                >
                                    <div className="!w-16 !h-16 sm:!w-20 sm:!h-20 md:!w-24 md:!h-24 rounded-full bg-white shadow-md group-hover:shadow-xl transition-all duration-300 !border-2 !border-transparent group-hover:!border-pink-300 overflow-hidden">
                                        <img 
                                            src={cat.image} 
                                            alt={cat.name} 
                                            className="w-full h-full object-cover"
                                            loading="lazy"
                                        />
                                    </div>
                                    <span className="text-xs sm:text-sm font-medium whitespace-nowrap text-gray-700 group-hover:text-pink-500 transition-colors text-center">
                                        {cat.name}
                                    </span>
                                </motion.div>
                            ))}
                        </div>
                        
                        {/* Right Arrow - Outside */}
                        <button 
                            onClick={() => categoriesRef.current?.scrollBy({ left: 200, behavior: 'smooth' })}
                            className="shrink-0 !w-8 !h-8 sm:!w-12 sm:!h-12 bg-white rounded-full shadow-lg flex items-center justify-center hover:bg-gray-50 transition-all duration-300 hover:shadow-xl"
                        >
                            <FiChevronRight className="text-gray-600" size={20} />
                        </button>
                    </div>
                </section>

                {/* 2-Column Layout: Filters + Restaurant Grid */}
                <div className="w-full grid grid-cols-1 lg:grid-cols-[280px_1fr] !gap-10">
                    {/* Left Sidebar - Filters (Desktop) */}
                    <aside className="hidden lg:block w-full">
                        <div className="sticky !top-[72px] w-full bg-white rounded-xl !border !border-gray-100 shadow-sm overflow-hidden">
                            <FiltersSidebar />
                            {/* Promo Banner - Inside Sidebar */}
                            <div className="w-full bg-gradient-to-r from-pink-50 to-pink-100 !p-5 !border-t !border-gray-100">
                                <h4 className="font-bold text-base !mb-1 text-gray-800 font-display">
                                    Sign up for free delivery
                                </h4>
                                <p className="text-sm text-gray-600 !mb-3">
                                    on your first order
                                </p>
                                <Link 
                                    to="/register"
                                    className="inline-flex items-center justify-center w-full bg-pink-500 hover:bg-pink-600 text-white !px-6 !py-2.5 rounded-lg font-semibold text-sm transition-colors no-underline"
                                >
                                    Sign up
                                </Link>
                            </div>
                        </div>
                    </aside>

                    {/* Main Content Area */}
                    <div className="w-full min-w-0">
                        {/* Header */}
                        <div className="flex items-center justify-between !mb-6">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-800 font-display">
                                    Popular Restaurants
                                </h2>
                                <p className="text-sm !mt-1 text-gray-500">
                                    {totalCount} restaurants nearby
                                </p>
                            </div>
                            
                            {/* Mobile Filter Button */}
                            <button
                                onClick={() => setIsMobileFilterOpen(true)}
                                className="lg:hidden flex items-center !gap-2 !px-4 !py-2 bg-white !border !border-gray-200 rounded-xl text-sm font-medium hover:border-pink-500 transition-colors"
                            >
                                <FiFilter size={16} />
                                Filters
                                {(selectedCuisines.length + quickFilters.length + offers.length) > 0 && (
                                    <span className="!w-5 !h-5 bg-pink-500 text-white rounded-full text-xs flex items-center justify-center">
                                        {selectedCuisines.length + quickFilters.length + offers.length}
                                    </span>
                                )}
                            </button>
                        </div>

                        {/* Error State */}
                        {isError && (
                            <div className="!p-12 text-center bg-red-50 rounded-xl !border !border-red-100 !mb-6">
                                <FiX className="text-red-500 !mx-auto !mb-4" size={32} />
                                <p className="text-red-600 font-medium">Failed to load restaurants. Please try again.</p>
                                <button onClick={() => window.location.reload()} className="!mt-4 text-sm font-medium text-red-700 underline">Retry</button>
                            </div>
                        )}

                        {/* Loading State */}
                        {isLoading && page === 1 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 !gap-6">
                                {Array.from({ length: 6 }).map((_, i) => <RestaurantCardSkeleton key={i} />)}
                            </div>
                        ) : restaurantsList.length === 0 && !isLoading ? (
                            <div className="!py-20 text-center bg-gray-50 rounded-xl !border !border-dashed !border-gray-200">
                                <div className="!w-20 !h-20 bg-white rounded-full flex items-center justify-center !mx-auto !mb-6 shadow-sm">
                                    <FiSearch className="text-gray-300" size={32} />
                                </div>
                                <h3 className="text-xl font-bold !mb-2 text-gray-800 font-display">
                                    No results found
                                </h3>
                                <p className="text-sm max-w-sm !mx-auto text-gray-500">
                                    Try adjusting your filters or search for something else.
                                </p>
                                <button 
                                    onClick={resetFilters} 
                                    className="!mt-4 text-sm font-medium text-pink-500 hover:underline"
                                >
                                    Reset filters
                                </button>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 !gap-6">
                                {restaurantsList.map((res) => (
                                    <RestaurantCard key={res._id} res={res} />
                                ))}
                                {isLoading && page > 1 && Array.from({ length: 3 }).map((_, i) => <RestaurantCardSkeleton key={i} />)}
                            </div>
                        )}

                        {/* Infinite Scroll Trigger */}
                        <div ref={ref} className="!mt-8 flex justify-center">
                            {restaurantsData?.pages > page && (
                                <div className="flex items-center !gap-3">
                                    <div className="!w-6 !h-6 !border-2 !border-pink-500 !border-t-transparent rounded-full animate-spin" />
                                    <span className="text-sm text-gray-400">Loading more...</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </main>

            <Footer />

            {/* Mobile Cart Floating Button */}
            {cartItemCount > 0 && (
                <button
                    onClick={() => setIsCartOpen(true)}
                    className="fixed !bottom-6 !right-6 lg:hidden bg-pink-500 text-white !w-14 !h-14 rounded-full shadow-xl flex items-center justify-center z-40 hover:scale-105 transition-transform"
                >
                    <FiShoppingBag size={22} />
                    <span className="absolute !-top-1 !-right-1 bg-white text-pink-500 text-[10px] font-bold !w-5 !h-5 rounded-full flex items-center justify-center shadow-md">
                        {cartItemCount}
                    </span>
                </button>
            )}

            {/* Cart Sidebar */}
            <CartSidebar isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />

            {/* Mobile Filters Drawer */}
            <AnimatePresence>
                {isMobileFilterOpen && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setIsMobileFilterOpen(false)}
                            className="fixed inset-0 bg-black/50 z-50 lg:hidden"
                        />
                        <motion.div
                            initial={{ x: '-100%' }}
                            animate={{ x: 0 }}
                            exit={{ x: '-100%' }}
                            transition={{ type: 'tween', duration: 0.3 }}
                            className="fixed inset-y-0 !left-0 w-[300px] bg-white z-50 lg:hidden overflow-y-auto"
                        >
                            <div className="sticky !top-0 w-full bg-white !border-b !border-gray-100 !p-4 flex items-center justify-between">
                                <h3 className="font-bold text-lg font-display">Filters</h3>
                                <button
                                    onClick={() => setIsMobileFilterOpen(false)}
                                    className="!p-2 hover:bg-gray-100 rounded-full transition-colors"
                                >
                                    <FiX size={20} />
                                </button>
                            </div>
                            <FiltersSidebar isMobile />
                            {/* Promo Banner for Mobile */}
                            <div className="w-full bg-gradient-to-r from-pink-50 to-pink-100 !p-5 !border-t !border-gray-100 !mx-4 !mb-4 rounded-xl">
                                <h4 className="font-bold text-base !mb-1 text-gray-800 font-display">
                                    Sign up for free delivery
                                </h4>
                                <p className="text-xs text-gray-600 !mb-3">
                                    on your first order
                                </p>
                                <Link 
                                    to="/register"
                                    className="inline-flex items-center justify-center w-full bg-pink-500 hover:bg-pink-600 text-white !px-4 !py-2 rounded-lg font-semibold text-sm transition-colors no-underline"
                                >
                                    Sign up
                                </Link>
                            </div>
                            <div className="sticky !bottom-0 w-full bg-white !border-t !border-gray-100 !p-4">
                                <button
                                    onClick={() => setIsMobileFilterOpen(false)}
                                    className="w-full bg-pink-500 hover:bg-pink-600 text-white !py-3 rounded-xl font-bold transition-colors"
                                >
                                    Show {totalCount} restaurants
                                </button>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </div>
    );
};

export default HomePage;
