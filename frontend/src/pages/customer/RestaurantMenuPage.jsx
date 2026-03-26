import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { FiShoppingBag } from 'react-icons/fi';
import { useGetRestaurantByIdQuery, useGetRestaurantMenuQuery } from '../../api/restaurantApi';
import MenuItemCard from '../../components/restaurant/MenuItemCard';
import ItemModal from '../../components/restaurant/ItemModal';
import CartSidebar from '../../components/cart/CartSidebar';
import Loader from '../../components/ui/Loader';
import { addToCart } from '../../features/cartSlice';
import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import { Helmet } from 'react-helmet-async';

const RestaurantMenuPage = () => {
    const { id } = useParams();
    const dispatch = useDispatch();
    const { items } = useSelector((state) => state.cart);
    const [activeCategory, setActiveCategory] = useState(null);
    const [selectedItem, setSelectedItem] = useState(null);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const categoryRefs = useRef({});

    // Calculate total items in cart
    const cartItemCount = items.reduce((total, item) => total + item.quantity, 0);

    const { data: restaurantResponse, isLoading: restaurantLoading } = useGetRestaurantByIdQuery(id);
    const { data: menuResponse, isLoading: menuLoading } = useGetRestaurantMenuQuery(id);

    const restaurant = restaurantResponse?.data;
    const menu = menuResponse?.data;

    useEffect(() => {
        if (menu?.length > 0 && !activeCategory) {
            setActiveCategory(menu[0]._id);
        }
    }, [menu, activeCategory]);

    const scrollToCategory = (categoryId) => {
        setActiveCategory(categoryId);
        categoryRefs.current[categoryId]?.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });
    };

    const handleAddToCart = (item, customizations = {}, specialInstructions = '') => {
        // Map to the Redux addToCart payload structure
        const cartPayload = {
            restaurant: {
                _id: restaurant._id,
                name: restaurant.name,
                deliveryFee: restaurant.deliveryFee,
                minimumOrder: restaurant.minimumOrder
            },
            newItem: {
                menuItem: item._id, // the ID
                name: item.name,
                price: item.price,
                discountPrice: item.discountPrice,
                quantity: customizations.quantity || 1,
                customizations: customizations.selections || [],
                specialInstructions,
                image: item.image?.url
            }
        };

        dispatch(addToCart(cartPayload));
        // Auto-open cart sidebar when item is added
        setIsCartOpen(true);
    };

    if (restaurantLoading || menuLoading) {
        return <Loader fullScreen />;
    }

    if (!restaurant) {
        return <div className="min-h-screen !pt-24 text-center">Restaurant not found.</div>;
    }

    // Generate JSON-LD Structured Data
    const structuredData = {
        "@context": "https://schema.org",
        "@type": "Restaurant",
        "name": restaurant.name,
        "image": restaurant.coverImage?.url,
        "description": restaurant.description,
        "servesCuisine": restaurant.cuisine?.join(', '),
        "priceRange": Array(restaurant.priceRange || 2).fill('$').join(''),
        "address": {
            "@type": "PostalAddress",
            "streetAddress": restaurant.address,
            "addressLocality": restaurant.city,
            "addressCountry": "PK"
        },
        "telephone": restaurant.owner?.phone || "",
        "aggregateRating": {
            "@type": "AggregateRating",
            "ratingValue": restaurant.averageRating || "0",
            "reviewCount": restaurant.totalReviews || "0"
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Helmet>
                <title>{restaurant.name} Menu & Delivery | FoodTiger</title>
                <meta name="description" content={`Order online from ${restaurant.name} in ${restaurant.city}. View the full menu, prices, and get fast delivery.`} />
                <script type="application/ld+json">
                    {JSON.stringify(structuredData)}
                </script>
            </Helmet>

            <Navbar onCartClick={() => setIsCartOpen(true)} />

            {/* Restaurant Cover Image with Parallax */}
            <div className="relative !h-64 md:!h-80 overflow-hidden !mt-[72px]">
                {restaurant.coverImage?.url ? (
                    <img
                        src={restaurant.coverImage.url}
                        alt={restaurant.name}
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/40 flex items-center justify-center">
                        <span className="text-6xl font-black text-primary/30">{restaurant.name?.charAt(0) || '🍽️'}</span>
                    </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />

                {/* Restaurant Info Overlay */}
                <div className="absolute bottom-0 left-0 right-0 !p-6 md:!p-8 text-white max-w-7xl !mx-auto !px-4 sm:!px-6 lg:!px-8">
                    <h1 className="text-3xl md:text-5xl font-bold !mb-3">
                        {restaurant.name}
                    </h1>
                    <div className="flex flex-wrap items-center !gap-4 text-sm md:text-base opacity-90">
                        <span className="flex items-center font-semibold text-yellow-400">
                            ★ {restaurant.averageRating?.toFixed(1) || '0'}
                            <span className="text-white/80 font-normal !ml-1">({restaurant.totalReviews || 0} ratings)</span>
                        </span>
                        <span>•</span>
                        <span>{restaurant.cuisine?.join(', ')}</span>
                        <span>•</span>
                        <span className="flex items-center !gap-1">
                            <span>{restaurant.deliveryTime} mins</span>
                            <span className="text-white/50">|</span>
                            <span>Rs. {restaurant.deliveryFee} delivery</span>
                        </span>
                    </div>
                </div>
            </div>

            <main className="flex-1 max-w-7xl !mx-auto !px-4 sm:!px-6 lg:!px-8 !py-8 !w-full">
                <div className="flex flex-col lg:flex-row !gap-8">

                    {/* Categories Sidebar - Desktop */}
                    <div className="hidden lg:block !w-64 flex-shrink-0">
                        <div className="sticky !top-28 bg-white rounded-xl shadow-sm !border !border-gray-100 !p-5">
                            <h3 className="font-bold text-gray-900 !mb-4 text-lg">Menu</h3>
                            <nav className="!space-y-1">
                                {menu?.map((category) => (
                                    <button
                                        key={category._id}
                                        onClick={() => scrollToCategory(category._id)}
                                        className={`w-full text-left !px-4 !py-2.5 rounded-lg transition-colors text-sm font-medium ${activeCategory === category._id
                                            ? 'bg-primary/10 text-primary'
                                            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                            }`}
                                    >
                                        {category.name}
                                    </button>
                                ))}
                            </nav>
                        </div>
                    </div>

                    {/* Categories Bar - Mobile (Horizontal Scroll) */}
                    <div className="lg:hidden -mx-4 !px-4 sticky !top-[72px] z-30 bg-white shadow-sm !py-3 overflow-x-auto flex !gap-2 no-scrollbar">
                        {menu?.map((category) => (
                            <button
                                key={category._id}
                                onClick={() => scrollToCategory(category._id)}
                                className={`whitespace-nowrap !px-4 !py-2 rounded-full text-sm font-medium transition-colors ${activeCategory === category._id
                                    ? 'bg-primary text-white'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                    }`}
                            >
                                {category.name}
                            </button>
                        ))}
                    </div>

                    {/* Menu Items */}
                    <div className="flex-1">
                        {menu?.map((category) => (
                            <div
                                key={category._id}
                                ref={(el) => (categoryRefs.current[category._id] = el)}
                                className="!mb-10 lg:scroll-mt-32 scroll-mt-40"
                            >
                                <h2 className="text-2xl font-bold text-gray-900 !mb-5 !pb-2 !border-b !border-gray-100">
                                    {category.name}
                                </h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 !gap-4">
                                    {category.items?.map((item) => (
                                        <MenuItemCard
                                            key={item._id}
                                            item={item}
                                            onAdd={() => {
                                                if (item.customizations?.length > 0) {
                                                    setSelectedItem(item);
                                                } else {
                                                    handleAddToCart(item, { quantity: 1, selections: [] }, '');
                                                }
                                            }}
                                            onCustomize={() => setSelectedItem(item)}
                                        />
                                    ))}
                                    {(!category.items || category.items.length === 0) && (
                                        <p className="text-gray-500 text-sm italic !py-2">No items in this category.</p>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </main>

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

            {/* Item Customization Modal */}
            {selectedItem && (
                <ItemModal
                    item={selectedItem}
                    restaurantId={id}
                    onClose={() => setSelectedItem(null)}
                    onAddToCart={handleAddToCart}
                />
            )}

            {/* Cart Sidebar */}
            <CartSidebar
                isOpen={isCartOpen}
                onClose={() => setIsCartOpen(false)}
            />
        </div>
    );
};

export default RestaurantMenuPage;
