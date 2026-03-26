import { useState, useEffect } from 'react';
import { FiX, FiPlus, FiMinus } from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';

const ItemModal = ({ item, restaurantId, onClose, onAddToCart }) => {
    const [quantity, setQuantity] = useState(1);
    const [selections, setSelections] = useState({});
    const [specialInstructions, setSpecialInstructions] = useState('');
    const [totalPrice, setTotalPrice] = useState(item.discountPrice || item.price);

    // Initialize defaults (e.g., first required radio options)
    useEffect(() => {
        if (item.customizations) {
            const initialSelections = {};
            let initialTotal = item.discountPrice || item.price;

            item.customizations.forEach(custGroup => {
                if (custGroup.maxSelect === 1 && custGroup.required && custGroup.options.length > 0) {
                    // Select first option by default
                    initialSelections[custGroup.title] = [custGroup.options[0]];
                    initialTotal += custGroup.options[0].price;
                } else {
                    initialSelections[custGroup.title] = [];
                }
            });

            setSelections(initialSelections);
            setTotalPrice(initialTotal);
        }
    }, [item]);

    // Handle Radio / Checkbox changes
    const handleSelectionChange = (custGroup, option) => {
        setSelections(prev => {
            const updated = { ...prev };
            const currentSelected = updated[custGroup.title] || [];

            if (custGroup.maxSelect === 1) {
                // Radio behavior
                updated[custGroup.title] = [option];
            } else {
                // Checkbox behavior
                const isSelected = currentSelected.some(o => o.name === option.name);
                if (isSelected) {
                    updated[custGroup.title] = currentSelected.filter(o => o.name !== option.name);
                } else {
                    // Allow selection if maxSelect is not reached, or if maxSelect is 0/undefined (infinite)
                    if (!custGroup.maxSelect || currentSelected.length < custGroup.maxSelect) {
                        updated[custGroup.title] = [...currentSelected, option];
                    }
                }
            }
            return updated;
        });
    };

    // Recalculate price whenever selections or quantity change
    useEffect(() => {
        let baseTotal = item.discountPrice || item.price;
        Object.values(selections).forEach(optsArray => {
            optsArray.forEach(opt => {
                baseTotal += opt.price;
            });
        });
        setTotalPrice(baseTotal * quantity);
    }, [selections, quantity, item.price]);

    const handleAddToCart = () => {
        // Validate required groups
        const missingRequired = item.customizations?.find(group =>
            group.required && (!selections[group.title] || selections[group.title].length === 0)
        );

        if (missingRequired) {
            alert(`Please select an option for ${missingRequired.title}`);
            return;
        }

        // Format selections for Redux
        const formattedSelections = Object.keys(selections)
            .filter(title => selections[title].length > 0)
            .map(title => ({
                title,
                options: selections[title]
            }));

        onAddToCart(item, { quantity, selections: formattedSelections }, specialInstructions);
        onClose();
    };

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4">
                <motion.div
                    initial={{ y: '100%' }}
                    animate={{ y: 0 }}
                    exit={{ y: '100%' }}
                    transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                    className="bg-white w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
                >
                    {/* Header Image (Optional) */}
                    {item.image?.url && (
                        <div className="relative h-48 w-full shrink-0">
                            <img src={item.image.url} alt={item.name} className="w-full h-full object-cover" />
                            <button
                                onClick={onClose}
                                className="absolute top-3 right-3 bg-white/50 backdrop-blur hover:bg-white text-gray-900 w-8 h-8 rounded-full flex items-center justify-center transition-colors"
                            >
                                <FiX size={18} />
                            </button>
                        </div>
                    )}

                    {/* Without Image Header */}
                    {!item.image?.url && (
                        <div className="flex justify-between items-start p-4 border-b border-gray-100">
                            <h2 className="text-xl font-bold text-gray-900">{item.name}</h2>
                            <button onClick={onClose} className="p-2 bg-gray-100 hover:bg-gray-200 rounded-full text-gray-600 transition-colors">
                                <FiX size={18} />
                            </button>
                        </div>
                    )}

                    <div className="flex-1 overflow-y-auto w-full no-scrollbar">
                        <div className={`p-5 ${item.image?.url ? 'border-b border-gray-100' : ''}`}>
                            {item.image?.url && <h2 className="text-2xl font-bold text-gray-900 mb-2">{item.name}</h2>}
                            {item.description && <p className="text-gray-500 text-sm">{item.description}</p>}
                            <div className="flex items-center gap-2 mt-3">
                                <span className="font-bold text-primary text-xl">Rs. {item.discountPrice || item.price}</span>
                                {item.discountPrice && (
                                    <span className="text-gray-400 text-sm line-through">Rs. {item.price}</span>
                                )}
                            </div>
                        </div>

                        {/* Customizations */}
                        <div className="px-5 py-2">
                            {item.customizations?.map((group, idx) => {
                                const isRadio = group.maxSelect === 1;
                                return (
                                    <div key={idx} className="py-4 border-b border-gray-100 last:border-0">
                                        <div className="flex justify-between items-baseline mb-3">
                                            <h3 className="font-bold text-gray-900 text-base">{group.title}</h3>
                                            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide bg-gray-100 px-2 py-1 rounded">
                                                {group.required ? 'Required' : 'Optional'}
                                                {group.maxSelect > 1 ? ` (Max ${group.maxSelect})` : ''}
                                            </span>
                                        </div>

                                        <div className="space-y-3">
                                            {group.options.map((opt, oIdx) => {
                                                const isSelected = selections[group.title]?.some(o => o.name === opt.name);
                                                return (
                                                    <label key={oIdx} className="flex items-center justify-between cursor-pointer group/opt">
                                                        <div className="flex items-center gap-3">
                                                            <div className="relative flex items-center justify-center w-5 h-5">
                                                                {isRadio ? (
                                                                    <>
                                                                        <input
                                                                            type="radio"
                                                                            name={`cust-${idx}`}
                                                                            checked={isSelected || false}
                                                                            onChange={() => handleSelectionChange(group, opt)}
                                                                            className="peer appearance-none w-5 h-5 border-2 border-gray-300 rounded-full checked:border-primary transition-colors cursor-pointer"
                                                                        />
                                                                        <div className="absolute w-2.5 h-2.5 rounded-full bg-primary opacity-0 peer-checked:opacity-100 transition-opacity"></div>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={isSelected || false}
                                                                            onChange={() => handleSelectionChange(group, opt)}
                                                                            className="peer appearance-none w-5 h-5 border-2 border-gray-300 rounded-md checked:bg-primary checked:border-primary transition-colors cursor-pointer"
                                                                        />
                                                                        <svg className="absolute w-3 h-3 text-white opacity-0 peer-checked:opacity-100 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                                                        </svg>
                                                                    </>
                                                                )}
                                                            </div>
                                                            <span className="text-gray-700 font-medium group-hover/opt:text-gray-900 transition-colors">
                                                                {opt.name}
                                                            </span>
                                                        </div>
                                                        {opt.price > 0 && (
                                                            <span className="text-gray-500 text-sm tracking-wide">+ Rs. {opt.price}</span>
                                                        )}
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Special Instructions */}
                        <div className="p-5 border-t border-gray-100 bg-gray-50 pb-8">
                            <label className="block text-sm font-bold text-gray-900 mb-2">Special Instructions</label>
                            <textarea
                                rows="3"
                                value={specialInstructions}
                                onChange={(e) => setSpecialInstructions(e.target.value)}
                                placeholder="E.g. No onions, extra spicy, etc."
                                className="w-full bg-white border border-gray-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all resize-none shadow-sm"
                            />
                        </div>
                    </div>

                    {/* Footer controls */}
                    <div className="p-4 border-t border-gray-100 bg-white shrink-0">
                        <div className="flex items-center gap-4">
                            {/* Quantity Selector */}
                            <div className="flex items-center border border-gray-200 rounded-full bg-gray-50">
                                <button
                                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                                    disabled={quantity <= 1}
                                    className="w-10 h-10 flex items-center justify-center text-gray-600 hover:text-gray-900 disabled:opacity-30 disabled:hover:text-gray-600"
                                >
                                    <FiMinus size={16} />
                                </button>
                                <span className="w-8 text-center font-bold text-gray-900">{quantity}</span>
                                <button
                                    onClick={() => setQuantity(quantity + 1)}
                                    className="w-10 h-10 flex items-center justify-center text-gray-600 hover:text-gray-900"
                                >
                                    <FiPlus size={16} />
                                </button>
                            </div>

                            {/* Add To Cart Button */}
                            <button
                                onClick={handleAddToCart}
                                className="flex-1 bg-primary text-white font-bold py-3 px-6 rounded-full hover:bg-primary-dark transition-colors shadow-sm flex items-center justify-between"
                            >
                                <span>Add to cart</span>
                                <span>Rs. {totalPrice}</span>
                            </button>
                        </div>
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
};

export default ItemModal;
