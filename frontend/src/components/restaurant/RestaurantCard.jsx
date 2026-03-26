// eslint-disable-next-line no-unused-vars
import React from 'react';
import { motion } from 'framer-motion';
import { FiStar, FiClock, FiTruck, FiArrowRight } from 'react-icons/fi';
import { Link } from 'react-router-dom';

const RestaurantCard = ({ restaurant }) => {
    // Format rating consistently (1 decimal place)
    const formatRating = (rating) => {
        return Number(rating).toFixed(1);
    };

    return (
        <Link to={`/restaurant/${restaurant._id}`} className="block h-full cursor-pointer">
            <motion.div
                whileHover={{ y: -5, scale: 1.02 }}
                transition={{ duration: 0.2 }}
                className="card overflow-hidden flex flex-col h-full bg-white shadow-sm hover:shadow-xl transition-all"
            >
                {/* Image Container with Badges */}
                <div className="relative h-48 w-full overflow-hidden shrink-0">
                    {restaurant.coverImage?.url ? (
                        <img
                            src={restaurant.coverImage.url}
                            alt={restaurant.name}
                            className="w-full h-full object-cover transition-transform duration-500 hover:scale-110"
                            loading="lazy"
                        />
                    ) : (
                        <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/40 flex items-center justify-center">
                            <span className="text-5xl font-black text-primary/30">{restaurant.name?.charAt(0) || '🍽️'}</span>
                        </div>
                    )}

                    {/* Top Badges */}
                    <div className="absolute top-3 left-3 flex flex-col gap-2">
                        {restaurant.isSponsored && (
                            <span className="bg-primary text-white text-[10px] font-bold px-2 py-1 rounded-md uppercase tracking-wide shadow-sm">
                                Sponsored
                            </span>
                        )}
                        {restaurant.tags && restaurant.tags.includes('Pure Veg') && (
                            <span className="bg-green-600 text-white text-[10px] font-bold px-2 py-1 rounded-md uppercase tracking-wide shadow-sm flex items-center gap-1">
                                <span className="w-2 h-2 rounded-full border border-white flex items-center justify-center p-[1px]"><span className="w-full h-full bg-white rounded-full"></span></span>
                                Pure Veg
                            </span>
                        )}
                    </div>

                    {/* Delivery Time Badge (Bottom Right over image) */}
                    <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-sm px-2.5 py-1 rounded-lg shadow-sm border border-gray-100 flex items-center gap-1.5">
                        <FiClock className="text-gray-600 text-xs" />
                        <span className="text-xs font-bold text-gray-800">{restaurant.deliveryTime || '30-45 min'}</span>
                    </div>
                </div>

                {/* Content Area */}
                <div className="p-4 flex flex-col flex-1">
                    <div className="flex justify-between items-start mb-1 gap-2">
                        <h3 className="font-bold text-lg text-gray-900 leading-tight line-clamp-1">{restaurant.name}</h3>

                        {/* Rating Pill */}
                        {restaurant.averageRating > 0 && (
                            <div className="bg-yellow-100 text-yellow-700 px-1.5 py-0.5 rounded flex items-center gap-1 shrink-0">
                                <FiStar className="fill-current text-xs" />
                                <span className="text-xs font-bold">{formatRating(restaurant.averageRating)}</span>
                            </div>
                        )}
                    </div>

                    {/* Cuisine & Price Range */}
                    <p className="text-sm text-gray-500 line-clamp-1 mb-3">
                        {restaurant.cuisine?.join(', ')} • {Array(restaurant.priceRange || 2).fill('$').join('')}
                    </p>

                    <div className="mt-auto pt-3 border-t border-gray-50 flex items-center gap-4 text-xs font-medium text-gray-600">
                        <div className="flex items-center gap-1.5">
                            <span className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center">
                                <FiTruck className="text-primary text-[10px]" />
                            </span>
                            Rs. {restaurant.deliveryFee || 50} delivery
                        </div>

                        {restaurant.minimumOrder && (
                            <div className="flex items-center gap-1 text-gray-400">
                                • Min. Rs {restaurant.minimumOrder}
                            </div>
                        )}
                    </div>
                </div>
            </motion.div>
        </Link>
    );
};

export default RestaurantCard;
