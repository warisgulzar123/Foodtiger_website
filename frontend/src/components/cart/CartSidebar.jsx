import { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiMinus, FiPlus, FiTrash2, FiShoppingBag } from 'react-icons/fi';
import { updateQuantity, removeFromCart, clearCart } from '../../features/cartSlice';

const CartSidebar = ({ isOpen, onClose }) => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { restaurant, items, subtotal, deliveryFee, total } = useSelector((state) => state.cart);

    // Prevent back body scrolling when open
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isOpen]);

    const handleCheckout = () => {
        onClose();
        navigate('/checkout');
    };



    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/50 z-50 backdrop-blur-sm"
                    />

                    {/* Sidebar */}
                    <motion.div
                        initial={{ x: '100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '100%' }}
                        transition={{ type: 'tween', duration: 0.3 }}
                        className="fixed inset-y-0 right-0 z-50 !w-full sm:!w-[400px] bg-white shadow-2xl flex flex-col"
                    >

                        {/* Header */}
                        <div className="flex items-center justify-between !p-5 !border-b !border-gray-100 bg-white">
                            <h2 className="text-xl font-bold text-gray-900 flex items-center !gap-2">
                                <FiShoppingBag /> Your Cart
                            </h2>
                            <button
                                onClick={onClose}
                                className="!p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500 hover:text-gray-900"
                            >
                                <FiX size={20} />
                            </button>
                        </div>



                        {/* Content body */}
                        <div className="flex-1 overflow-y-auto !w-full no-scrollbar bg-gray-50">
                            {items.length === 0 ? (
                                <div className="!h-full flex flex-col items-center justify-center text-center !p-8">
                                    <div className="!w-24 !h-24 bg-gray-100 rounded-full flex items-center justify-center !mb-6">
                                        <FiShoppingBag size={40} className="text-gray-300" />
                                    </div>
                                    <h3 className="text-lg font-bold text-gray-900 !mb-2">Cart is empty</h3>
                                    <p className="text-gray-500 text-sm">Add some delicious items to your cart</p>
                                    <button
                                        onClick={onClose}
                                        className="!mt-6 text-primary font-bold hover:underline"
                                    >
                                        Browse Restaurants
                                    </button>
                                </div>

                            ) : (
                                <div className="!p-5">
                                    <div className="flex justify-between items-start !mb-6">
                                        <div>
                                            <p className="text-xs font-bold text-gray-500 uppercase tracking-widest !mb-1">Ordering from</p>
                                            <h3 className="text-lg font-bold text-gray-900">{restaurant?.name}</h3>
                                        </div>
                                        <button
                                            onClick={() => dispatch(clearCart())}
                                            className="text-xs font-semibold text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 !px-3 !py-1.5 rounded transition-colors"
                                        >
                                            Clear
                                        </button>
                                    </div>



                                    <div className="!space-y-4">
                                        {items.map((item) => (
                                            <div key={item.cartItemId} className="bg-white !p-4 rounded-xl shadow-sm !border !border-gray-100">
                                                <div className="flex !gap-3">
                                                    {item.image && <img src={item.image} alt={item.name} className="!w-14 !h-14 object-cover rounded-lg shrink-0 bg-gray-100" />}
                                                    <div className="flex-1 !min-w-0">
                                                        <div className="flex justify-between items-start">
                                                            <h4 className="font-bold text-gray-900 text-sm leading-tight !pr-2">{item.name}</h4>
                                                            <span className="font-bold text-gray-900 text-sm shrink-0">Rs. {item.itemTotal}</span>
                                                        </div>



                                                        {/* Selected Customizations */}
                                                        {item.customizations?.length > 0 && (
                                                            <div className="!mt-1">
                                                                {item.customizations.map(c =>
                                                                    c.options.map(o => (
                                                                        <p key={`${c.title}-${o.name}`} className="text-[11px] text-gray-500 leading-tight">
                                                                            + {o.name} {o.price > 0 && `(Rs. ${o.price})`}
                                                                        </p>
                                                                    ))
                                                                )}
                                                            </div>
                                                        )}



                                                        {item.specialInstructions && (
                                                            <p className="text-[11px] text-orange-600 bg-orange-50 !px-2 !py-1 rounded inline-block !mt-1.5 italic line-clamp-1">
                                                                Note: {item.specialInstructions}
                                                            </p>
                                                        )}



                                                        {/* Quantity Controls */}
                                                        <div className="flex items-center !mt-3 !border !border-gray-200 rounded-lg w-max bg-gray-50 shrink-0 !h-8">
                                                            <button
                                                                onClick={() => {
                                                                    if (item.quantity === 1) {
                                                                        dispatch(removeFromCart(item.cartItemId));
                                                                    } else {
                                                                        dispatch(updateQuantity({ cartItemId: item.cartItemId, quantity: item.quantity - 1 }));
                                                                    }
                                                                }}
                                                                className="!w-8 !h-full flex items-center justify-center text-gray-600 hover:text-primary transition-colors"
                                                            >
                                                                {item.quantity === 1 ? <FiTrash2 size={13} /> : <FiMinus size={13} />}
                                                            </button>
                                                            <span className="!w-6 text-center text-xs font-bold">{item.quantity}</span>
                                                            <button
                                                                onClick={() => dispatch(updateQuantity({ cartItemId: item.cartItemId, quantity: item.quantity + 1 }))}
                                                                className="!w-8 !h-full flex items-center justify-center text-gray-600 hover:text-primary transition-colors"
                                                            >
                                                                <FiPlus size={13} />
                                                            </button>
                                                        </div>

                                                    </div>

                                                </div>

                                            </div>

                                        ))}

                                    </div>



                                    {/* Summary Box */}
                                    <div className="!mt-6 bg-white rounded-xl shadow-sm !border !border-gray-100 !p-4 !space-y-3">
                                        <div className="flex justify-between text-sm text-gray-600">
                                            <span>Subtotal</span>
                                            <span className="font-medium text-gray-900">Rs. {subtotal}</span>
                                        </div>
                                        <div className="flex justify-between text-sm text-gray-600">
                                            <span>Delivery Fee</span>
                                            <span className="font-medium text-gray-900">Rs. {deliveryFee}</span>
                                        </div>
                                        <div className="!pt-3 !border-t !border-gray-100 flex justify-between items-center">
                                            <span className="font-bold text-gray-900">Total</span>
                                            <span className="font-bold text-primary text-lg">Rs. {total}</span>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>



                        {/* Footer Checkout Button */}
                        {items.length > 0 && (
                            <div className="!p-5 bg-white !border-t !border-gray-100 shadow-[0_-4px_10px_rgba(0,0,0,0.02)]">
                                <button
                                    onClick={handleCheckout}
                                    className="!w-full bg-primary text-white !py-4 rounded-xl font-bold text-base hover:bg-primary-dark transition-colors shadow-sm flex items-center justify-between !px-6"
                                >
                                    <span>Checkout</span>
                                    <span>Rs. {total}</span>
                                </button>
                            </div>
                        )}
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};

export default CartSidebar;
