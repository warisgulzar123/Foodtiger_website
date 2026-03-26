import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useGetRestaurantsQuery } from '../../api/restaurantApi';
import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import RestaurantCard from '../../components/restaurant/RestaurantCard';
import CartSidebar from '../../components/cart/CartSidebar';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { FiFilter, FiSearch, FiChevronDown, FiX, FiShoppingBag } from 'react-icons/fi';
import { useInView } from 'react-intersection-observer';

const RestaurantListingPage = () => {
    const [page, setPage] = useState(1);
    const [restaurants, setRestaurants] = useState([]);
    const { items } = useSelector((state) => state.cart);
    const [isCartOpen, setIsCartOpen] = useState(false);

    // Calculate total items in cart
    const cartItemCount = items.reduce((total, item) => total + item.quantity, 0);

    // Filters state
    const [searchParams] = useSearchParams();
    const [filters, setFilters] = useState({
        cuisine: searchParams.get('cuisine')?.split(',').filter(Boolean) || [],
        minRating: '',
        sort: 'distance',
        search: searchParams.get('search') || '',
        location: searchParams.get('location') || '',
    });

    const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

    // Hardcoded for now, would typically come from user's selected address context
    const userLocation = { lat: 31.5204, lng: 74.3587 }; // Lahore default

    // Fetch query
    const { data, isLoading, isFetching } = useGetRestaurantsQuery({
        page,
        limit: 12,
        sort: filters.sort,
        cuisine: filters.cuisine.join(','),
        minRating: filters.minRating,
        lat: userLocation.lat,
        lng: userLocation.lng,
        search: filters.search
    });

    // Infinite scroll observer
    const { ref, inView } = useInView({
        threshold: 0,
        rootMargin: '100px',
    });

    // Load more when scrolled to bottom
    useEffect(() => {
        if (inView && !isFetching && data?.pages > page) {
            setPage(prev => prev + 1);
        }
    }, [inView, isFetching, data, page]);

    // Append new data on page change
    useEffect(() => {
        if (data?.data) {
            if (page === 1) {
                setRestaurants(data.data);
            } else {
                setRestaurants(prev => {
                    // Prevent duplicates by checking IDs
                    const existingIds = new Set(prev.map(r => r._id));
                    const newRestaurants = data.data.filter(r => !existingIds.has(r._id));
                    return [...prev, ...newRestaurants];
                });
            }
        }
    }, [data, page]);

    // Reset page when filters change
    const handleFilterChange = (key, value) => {
        setFilters(prev => ({ ...prev, [key]: value }));
        setPage(1);
        setRestaurants([]); // Clear existing
    };

    const cuisinesList = ['Pizza', 'Burgers', 'Fast Food', 'Pakistani', 'Chinese', 'Desserts', 'Healthy', 'Beverages'];

    const toggleCuisine = (cuisine) => {
        const current = filters.cuisine;
        if (current.includes(cuisine)) {
            handleFilterChange('cuisine', current.filter(c => c !== cuisine));
        } else {
            handleFilterChange('cuisine', [...current, cuisine]);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Navbar onCartClick={() => setIsCartOpen(true)} />

            <main className="flex-1 max-w-7xl !mx-auto !px-4 sm:!px-6 lg:!px-8 !py-8 !w-full">

                {/* Header Section */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-900 !mb-2">Food Delivery in Your Area</h1>
                    <p className="text-gray-500">Showing {data?.total || 0} restaurants</p>
                </div>

                <div className="flex flex-col lg:flex-row !gap-8">

                    {/* Mobile Filter Toggle */}
                    <div className="lg:hidden flex items-center justify-between bg-white !p-4 rounded-xl shadow-sm">
                        <button
                            onClick={() => setIsMobileFiltersOpen(true)}
                            className="flex items-center !gap-2 font-medium text-gray-700"
                        >
                            <FiFilter /> Filters
                        </button>
                        <div className="relative">
                            <select
                                value={filters.sort}
                                onChange={(e) => handleFilterChange('sort', e.target.value)}
                                className="appearance-none bg-transparent !pl-3 !pr-8 !py-1 font-medium text-gray-700 outline-none"
                            >
                                <option value="distance">Nearest</option>
                                <option value="rating">Top Rated</option>
                                <option value="deliveryTime">Fastest</option>
                                <option value="minOrder">Min Order</option>
                            </select>
                            <FiChevronDown className="absolute right-1 top-1/2 -translate-y-1/2 text-gray-500" />
                        </div>
                    </div>

                    {/* Sidebar / Filters (Desktop & Mobile Drawer) */}
                    <aside className={`
            fixed inset-0 z-50 bg-white lg:static lg:bg-transparent lg:z-auto
            lg:w-64 shrink-0 transition-transform duration-300
            ${isMobileFiltersOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          `}>
                        <div className="h-full overflow-y-auto lg:overflow-visible !p-6 lg:!p-0">

                            {/* Mobile Header */}
                            <div className="lg:hidden flex items-center justify-between !mb-6">
                                <h2 className="text-lg font-bold">Filters</h2>
                                <button onClick={() => setIsMobileFiltersOpen(false)} className="!p-2 bg-gray-100 rounded-full">
                                    <FiX />
                                </button>
                            </div>

                            {/* Desktop Sort (hidden on mobile) */}
                            <div className="hidden lg:block !mb-8">
                                <h3 className="font-bold text-gray-900 !mb-3 text-sm uppercase tracking-wider">Sort By</h3>
                                <div className="!space-y-2">
                                    {[
                                        { id: 'distance', label: 'Nearest' },
                                        { id: 'rating', label: 'Top Rated' },
                                        { id: 'deliveryTime', label: 'Delivery Time' }
                                    ].map(opt => (
                                        <label key={opt.id} className="flex items-center !gap-3 cursor-pointer group">
                                            <div className="relative flex items-center justify-center !w-5 !h-5">
                                                <input
                                                    type="radio"
                                                    name="sort"
                                                    value={opt.id}
                                                    checked={filters.sort === opt.id}
                                                    onChange={(e) => handleFilterChange('sort', e.target.value)}
                                                    className="peer appearance-none !w-5 !h-5 !border-2 !border-gray-300 rounded-full checked:!border-primary transition-colors cursor-pointer"
                                                />
                                                <div className="absolute !w-2.5 !h-2.5 rounded-full bg-primary opacity-0 peer-checked:opacity-100 transition-opacity"></div>
                                            </div>
                                            <span className="text-gray-600 group-hover:text-gray-900">{opt.label}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* Cuisines Filter */}
                            <div className="!mb-8">
                                <h3 className="font-bold text-gray-900 !mb-4 text-sm uppercase tracking-wider">Cuisines</h3>
                                <div className="!space-y-3">
                                    {cuisinesList.map(cuisine => (
                                        <label key={cuisine} className="flex items-center !gap-3 cursor-pointer group">
                                            <div className="relative flex items-center justify-center !w-5 !h-5">
                                                <input
                                                    type="checkbox"
                                                    checked={filters.cuisine.includes(cuisine)}
                                                    onChange={() => toggleCuisine(cuisine)}
                                                    className="peer appearance-none !w-5 !h-5 !border-2 !border-gray-300 rounded-md checked:bg-primary checked:!border-primary transition-colors cursor-pointer"
                                                />
                                                <svg className="absolute !w-3 !h-3 text-white opacity-0 peer-checked:opacity-100 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                                </svg>
                                            </div>
                                            <span className="text-gray-600 group-hover:text-gray-900">{cuisine}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                        </div>
                    </aside>

                    {/* Main Grid */}
                    <div className="flex-1">

                        {/* Active Filters Display */}
                        {filters.cuisine.length > 0 && (
                            <div className="flex flex-wrap !gap-2 !mb-6">
                                {filters.cuisine.map(c => (
                                    <span key={c} className="bg-primary/10 text-primary !px-3 !py-1 rounded-full text-sm font-medium flex items-center !gap-1.5">
                                        {c}
                                        <button onClick={() => toggleCuisine(c)} className="hover:bg-primary/20 rounded-full !p-0.5"><FiX size={14} /></button>
                                    </span>
                                ))}
                                <button onClick={() => handleFilterChange('cuisine', [])} className="text-sm text-gray-500 hover:text-primary font-medium !px-2">
                                    Clear all
                                </button>
                            </div>
                        )}

                        {/* Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 !gap-6">
                            {restaurants.map((restaurant) => (
                                <RestaurantCard key={`restaurant-${restaurant._id}`} restaurant={restaurant} />
                            ))}

                            {/* Loading Skeletons */}
                            {(isLoading || isFetching) &&
                                Array(page === 1 ? 6 : 3).fill(0).map((_, i) => (
                                    <div key={`skeleton-${i}`} className="h-full">
                                        <SkeletonCard />
                                    </div>
                                ))
                            }
                        </div>

                        {/* Empty State */}
                        {!isLoading && restaurants.length === 0 && (
                            <div className="text-center !py-20 bg-white rounded-2xl !border !border-dashed !border-gray-200">
                                <div className="!w-20 !h-20 !mx-auto bg-gray-50 rounded-full flex items-center justify-center !mb-4">
                                    <FiSearch className="text-gray-400" size={32} />
                                </div>
                                <h3 className="text-lg font-bold text-gray-900 !mb-2">No restaurants found</h3>
                                <p className="text-gray-500 max-w-sm !mx-auto">Try adjusting your filters or changing your location to see more restaurants.</p>
                                <button
                                    onClick={() => { handleFilterChange('cuisine', []); handleFilterChange('sort', 'distance'); }}
                                    className="!mt-6 text-primary font-medium hover:underline"
                                >
                                    Clear all filters
                                </button>
                            </div>
                        )}

                        {/* Intersection Observer Target for Infinite Scroll */}
                        <div ref={ref} className="!h-10 !mt-4"></div>

                    </div>
                </div>

            </main>

            {/* Mobile Filter Overlay */}
            {isMobileFiltersOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-40 lg:hidden"
                    onClick={() => setIsMobileFiltersOpen(false)}
                />
            )}

            <Footer />

            {/* Mobile Cart Floating Button */}
            {cartItemCount > 0 && (
                <button
                    onClick={() => setIsCartOpen(true)}
                    className="fixed !bottom-6 !right-6 lg:hidden bg-primary text-white !w-14 !h-14 rounded-full shadow-xl flex items-center justify-center z-40 hover:scale-105 transition-transform"
                >
                    <FiShoppingBag size={22} />
                    <span className="absolute !-top-1 !-right-1 bg-white text-primary text-[10px] font-bold !w-5 !h-5 rounded-full flex items-center justify-center shadow-md">
                        {cartItemCount}
                    </span>
                </button>
            )}

            {/* Cart Sidebar */}
            <CartSidebar
                isOpen={isCartOpen}
                onClose={() => setIsCartOpen(false)}
            />
        </div>
    );
};

export default RestaurantListingPage;
