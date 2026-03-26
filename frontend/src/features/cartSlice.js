import { createSlice } from '@reduxjs/toolkit';

import toast from 'react-hot-toast';



// Load cart from local storage if exists

const loadCart = () => {

    try {

        const serializedState = localStorage.getItem('cart');

        if (serializedState === null) {

            return undefined;

        }

        return JSON.parse(serializedState);

    } catch (err) {

        console.error('Could not load cart from local storage', err);

        return undefined;

    }

};



const initialState = loadCart() || {

    restaurant: null, // { _id, name, deliveryFee, minimumOrder }

    items: [],

    subtotal: 0,

    deliveryFee: 0,

    total: 0,

};



const calculateTotals = (state) => {

    state.subtotal = state.items.reduce((total, item) => total + item.itemTotal, 0);



    if (state.restaurant && state.subtotal > 0) {

        state.deliveryFee = state.restaurant.deliveryFee || 50;

        state.total = state.subtotal + state.deliveryFee;

    } else {

        state.deliveryFee = 0;

        state.total = 0;

    }

};



const saveCart = (state) => {

    try {

        const serializedState = JSON.stringify(state);

        localStorage.setItem('cart', serializedState);

    } catch (err) {

        console.error('Could not save cart to local storage', err);

    }

};



const cartSlice = createSlice({

    name: 'cart',

    initialState,

    reducers: {

        addToCart: (state, action) => {

            const { restaurant, newItem } = action.payload;



            // Check if adding from a different restaurant

            if (state.restaurant && state.restaurant._id !== restaurant._id && state.items.length > 0) {

                // Here we could throw an error or handle it in the UI component to prompt the user

                // We'll throw an error that the UI can catch

                throw new Error('CART_CONFLICT');

            }



            // If cart is empty or same restaurant

            if (!state.restaurant) {

                state.restaurant = restaurant;

            }



            // Generate a unique ID for the cart item based on customizations

            // This is crucial because "Pizza" + "Extra Cheese" is a different cart row than "Pizza" + "No Cheese"

            const itemHashId = `${newItem.menuItem}-${JSON.stringify(newItem.customizations || [])}-${newItem.specialInstructions || ''}`;



            const existingItemIndex = state.items.findIndex(item => item.cartItemId === itemHashId);



            if (existingItemIndex >= 0) {

                // Item exists with same customizations, increase quantity

                state.items[existingItemIndex].quantity += newItem.quantity;

                state.items[existingItemIndex].itemTotal = state.items[existingItemIndex].price * state.items[existingItemIndex].quantity; // need custom calc if cust exist



                // Accurate recalculation if custom prices exist on existing item

                let custTotal = 0;

                if (state.items[existingItemIndex].customizations) {

                    state.items[existingItemIndex].customizations.forEach(c => {

                        c.options.forEach(o => custTotal += o.price);

                    });

                }

                const basePrice = state.items[existingItemIndex].discountPrice || state.items[existingItemIndex].price;

                state.items[existingItemIndex].itemTotal = (basePrice + custTotal) * state.items[existingItemIndex].quantity;



                toast.success(`Increased quantity of ${newItem.name}`);

            } else {
                // New item configuration - calculate itemTotal
                let custTotal = 0;
                if (newItem.customizations) {
                    newItem.customizations.forEach(c => {
                        c.options.forEach(o => custTotal += o.price);
                    });
                }
                const basePrice = newItem.discountPrice || newItem.price;
                const itemTotal = (basePrice + custTotal) * newItem.quantity;

                state.items.push({
                    ...newItem,
                    cartItemId: itemHashId,
                    itemTotal: itemTotal,
                });
                toast.success(`Added ${newItem.name} to cart`);
            }



            calculateTotals(state);

            saveCart(state);

        },



        removeFromCart: (state, action) => {

            const cartItemId = action.payload;

            state.items = state.items.filter(item => item.cartItemId !== cartItemId);



            if (state.items.length === 0) {

                state.restaurant = null; // Clear restaurant if cart is empty

            }



            calculateTotals(state);

            saveCart(state);

            // toast removed silently to avoid spamming

        },



        updateQuantity: (state, action) => {

            const { cartItemId, quantity } = action.payload;

            const item = state.items.find(i => i.cartItemId === cartItemId);



            if (item) {

                if (quantity <= 0) {

                    state.items = state.items.filter(i => i.cartItemId !== cartItemId);

                } else {

                    item.quantity = quantity;

                    // Recalc itemTotal

                    let custTotal = 0;

                    if (item.customizations) {

                        item.customizations.forEach(c => {

                            c.options.forEach(o => custTotal += o.price);

                        });

                    }

                    const basePrice = item.discountPrice || item.price;

                    item.itemTotal = (basePrice + custTotal) * item.quantity;

                }

            }



            if (state.items.length === 0) {

                state.restaurant = null;

            }



            calculateTotals(state);

            saveCart(state);

        },



        clearCart: (state) => {

            state.items = [];

            state.restaurant = null;

            state.subtotal = 0;

            state.deliveryFee = 0;

            state.total = 0;

            localStorage.removeItem('cart');

        },



        // Explicit override action if user accepts clearing cart for new restaurant
        overrideCart: (state, action) => {
            const { restaurant, newItem } = action.payload;
            state.items = [];
            state.restaurant = restaurant;

            const itemHashId = `${newItem.menuItem}-${JSON.stringify(newItem.customizations || [])}-${newItem.specialInstructions || ''}`;

            // Calculate itemTotal for new item
            let custTotal = 0;
            if (newItem.customizations) {
                newItem.customizations.forEach(c => {
                    c.options.forEach(o => custTotal += o.price);
                });
            }
            const basePrice = newItem.discountPrice || newItem.price;
            const itemTotal = (basePrice + custTotal) * newItem.quantity;

            state.items.push({
                ...newItem,
                cartItemId: itemHashId,
                itemTotal: itemTotal,
            });

            calculateTotals(state);
            saveCart(state);
            toast.success(`Started new order with ${newItem.name}`);
        }

    },

});



export const { addToCart, removeFromCart, updateQuantity, clearCart, overrideCart } = cartSlice.actions;



export default cartSlice.reducer;

