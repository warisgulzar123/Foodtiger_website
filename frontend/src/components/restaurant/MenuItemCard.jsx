import { useState } from 'react';
import { FiPlus, FiChevronRight } from 'react-icons/fi';

const MenuItemCard = ({ item, onAdd, onCustomize }) => {
    const [imageLoaded, setImageLoaded] = useState(false);

    const hasCustomizations = item.customizations && item.customizations.length > 0;

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-all !p-4 flex flex-col justify-between h-full group">
            <div className="flex gap-4">
                {/* Item Image */}
                {(item.image?.url || item.image) && (
                    <div className="flex-shrink-0 !w-24 !h-24 rounded-lg overflow-hidden bg-gray-50">
                        {!imageLoaded && (
                            <div className="!w-full !h-full bg-gray-200 animate-pulse" />
                        )}
                        <img
                            src={item.image?.url || item.image}
                            alt={item.name}
                            className={`!w-full !h-full object-cover transition-all duration-300 group-hover:scale-110 ${imageLoaded ? 'opacity-100' : 'opacity-0'
                                }`}
                            onLoad={() => setImageLoaded(true)}
                        />
                    </div>
                )}

                {/* Item Details */}
                <div className="flex-1 !min-w-0">
                    <div className="flex items-start justify-between !gap-2">
                        <div>
                            <h3 className="font-bold text-gray-900 leading-tight">{item.name}</h3>
                            {item.description && (
                                <p className="text-sm text-gray-500 !mt-1.5 line-clamp-2 leading-snug">
                                    {item.description}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Badges */}
                    <div className="flex flex-wrap !gap-2 !mt-2">
                        {item.isPopular && (
                            <span className="!px-2 !py-0.5 bg-orange-100 text-orange-700 text-[10px] font-bold uppercase rounded flex items-center !gap-1">
                                🔥 Popular
                            </span>
                        )}
                        {item.dietaryFlags?.isVeg && (
                            <span className="!w-4 !h-4 rounded-full border border-green-600 flex items-center justify-center !p-[2px]" title="Vegetarian">
                                <span className="!w-full !h-full bg-green-600 rounded-full"></span>
                            </span>
                        )}
                        {item.dietaryFlags?.isHalal && (
                            <span className="text-[10px] font-bold bg-green-50 text-green-700 border border-green-200 !px-1.5 !py-0.5 rounded">
                                Halal
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Price and Action - Pushed to bottom */}
            <div className="flex items-center justify-between !mt-4 !pt-3 border-t border-gray-50">
                <span className="font-bold text-gray-900">
                    Rs. {item.price}
                </span>

                {hasCustomizations ? (
                    <button
                        onClick={onCustomize}
                        className="flex items-center !gap-1 bg-white border border-primary text-primary px-3 py-1.5 rounded-full text-sm font-medium hover:bg-primary/5 transition-colors"
                    >
                        Customize
                        <FiChevronRight size={16} />
                    </button>
                ) : (
                    <button
                        onClick={onAdd}
                        className="flex items-center gap-1 bg-primary text-white !px-4 !py-1.5 rounded-full text-sm font-medium hover:bg-primary-dark transition-colors shadow-sm"
                    >
                        <FiPlus size={16} />
                        Add
                    </button>
                )}
            </div>
        </div>
    );
};

export default MenuItemCard;
