import { useState, useEffect } from 'react';

import { useNavigate } from 'react-router-dom';

import { useSelector, useDispatch } from 'react-redux';

import { loadStripe } from '@stripe/stripe-js';

import { Elements } from '@stripe/react-stripe-js';

import toast from 'react-hot-toast';



import { useValidateCartMutation, useCreateOrderMutation } from '../../api/orderApi';

import { useCreatePaymentIntentMutation } from '../../api/paymentApi';

import { clearCart } from '../../features/cartSlice';

import PaymentForm from '../../components/checkout/PaymentForm';
import PakistanLocationPicker from '../../components/location/PakistanLocationPicker';
import { isWithinPakistan, PAKISTAN_CITIES } from '../../utils/pakistanLocations';

import { FiAlertCircle, FiMapPin } from 'react-icons/fi';



// Initialize Stripe (Outside component to avoid recreation)

const stripePromise = loadStripe('pk_test_TYooMQauvdEDq54NiTphI7jx'); // Test key placeholder



const CheckoutPage = () => {

    const navigate = useNavigate();

    const dispatch = useDispatch();

    const cart = useSelector((state) => state.cart);

    const { user } = useSelector((state) => state.auth);



    const [validateCart] = useValidateCartMutation();

    const [createOrder] = useCreateOrderMutation();

    const [createPaymentIntent] = useCreatePaymentIntentMutation();



    const [isProcessing, setIsProcessing] = useState(false);

    const [clientSecret, setClientSecret] = useState('');

    

    // Location state

    const [selectedLocation, setSelectedLocation] = useState(null);

    const [deliveryAddress, setDeliveryAddress] = useState('');

    const [addressError, setAddressError] = useState(null);



    const [formData, setFormData] = useState({
        paymentMethod: 'cod',
        address: user?.address || '',
        city: user?.city || '',
        area: '',
        label: 'Home',
        specialInstructions: '',
    });

    

    // Delivery fee breakdown from validation

    const [deliveryBreakdown, setDeliveryBreakdown] = useState(null);



    // Guard removed: We now render an empty state UI below



    // Handle intent creation when user switches to card

    useEffect(() => {

        const fetchIntent = async () => {

            if (formData.paymentMethod === 'card' && cart.total > 0 && !clientSecret) {

                try {

                    const res = await createPaymentIntent({ amount: cart.total }).unwrap();

                    setClientSecret(res.clientSecret);

                } catch (err) {

                    toast.error('Failed to initialize payment gateway.');

                }

            }

        };

        fetchIntent();

    }, [formData.paymentMethod, cart.total, createPaymentIntent, clientSecret]);



    const handleChange = (e) => {

        setFormData({ ...formData, [e.target.name]: e.target.value });

    };



    const handleLocationSelect = (location) => {
        setSelectedLocation(location);
        setFormData(prev => ({
            ...prev,
            city: location.city || prev.city,
            area: location.area || '',
            lat: location.lat,
            lng: location.lng,
        }));
        setAddressError(null);
    };



    const handlePlaceOrder = async (e, paymentIntentResult = null) => {

        if (e) e.preventDefault();



        // Validate location is selected and within Pakistan
        if (!selectedLocation || !selectedLocation.lat || !selectedLocation.lng) {
            setAddressError('Please select a delivery location within Pakistan');
            toast.error('Please select your delivery location on the map');
            return;
        }

        if (!isWithinPakistan(selectedLocation.lat, selectedLocation.lng)) {
            setAddressError('FoodTiger is available across Pakistan. Please select a location within Pakistan.');
            toast.error('Delivery location must be within Pakistan');
            return;
        }



        if (!formData.address) {

            return toast.error('Please provide your street address');

        }



        setIsProcessing(true);



        try {

            // Guard: Check cart has restaurant

            if (!cart.restaurant || !cart.restaurant._id) {

                toast.error('Your cart is empty. Please add items first.');

                setIsProcessing(false);

                return;

            }



            // 1. Re-validate cart with backend

            const validationRes = await validateCart({

                restaurantId: cart.restaurant._id,

                items: cart.items.map(item => ({

                    itemId: item.menuItem,

                    quantity: item.quantity,

                    customizations: item.customizations || [],

                    specialInstructions: item.specialInstructions || ''

                })),

                deliveryAddress: {
                    address: formData.address,
                    city: selectedLocation.city || formData.city,
                    lat: selectedLocation.lat,
                    lng: selectedLocation.lng,
                    label: formData.label,
                    area: selectedLocation.area || ''
                }

            }).unwrap();



            if (!validationRes.data.isValid) {

                throw new Error('Cart validation failed. Items might be unavailable.');

            }



            // Store delivery breakdown for display

            if (validationRes.data.deliveryFeeBreakdown) {

                setDeliveryBreakdown(validationRes.data.deliveryFeeBreakdown);

            }



            // 2. Place Order

            console.log('📦 Creating order with data:', {

                restaurantId: cart.restaurant._id,

                items: validationRes.data.items,

                subtotal: validationRes.data.subtotal,

                deliveryFee: validationRes.data.deliveryFee,

                total: validationRes.data.total,

                deliveryAddress: validationRes.data.address,

                paymentMethod: formData.paymentMethod,

                deliveryFeeBreakdown: validationRes.data.deliveryFeeBreakdown,

            });

            const orderRes = await createOrder({

                restaurantId: cart.restaurant._id,

                items: validationRes.data.items,

                subtotal: validationRes.data.subtotal,

                deliveryFee: validationRes.data.deliveryFee,

                total: validationRes.data.total,

                deliveryAddress: validationRes.data.address,

                paymentMethod: formData.paymentMethod,

                deliveryFeeBreakdown: validationRes.data.deliveryFeeBreakdown,

            }).unwrap();



            dispatch(clearCart());

            toast.success('Order placed successfully!');

            navigate(`/order-tracking/${orderRes.data._id}`);



        } catch (err) {

            toast.error(err?.data?.error || err.message || 'Failed to place order.');

        } finally {

            setIsProcessing(false);

        }

    };



    // Callback from Stripe Elements child

    const handleStripeSuccess = (paymentIntent) => {

        // Now call handlePlaceOrder knowing Stripe successfully captured funds

        handlePlaceOrder(null, paymentIntent);

    };



    if (!cart.items || cart.items.length === 0) {

        return (

            <div className="min-h-screen bg-gray-50 flex items-center justify-center !pt-24">

                <div className="text-center">

                    <h2 className="text-2xl font-bold !mb-2 text-gray-800">Your Cart is Empty</h2>

                    <p className="text-gray-500 !mb-6">Looks like you haven't added anything to your cart yet.</p>

                    <button onClick={() => navigate('/restaurants')} className="btn-primary !py-2 !px-6">

                        Browse Restaurants

                    </button>

                </div>

            </div>

        );

    }



    return (

        <div className="min-h-screen bg-gray-50 !py-12 !px-4 sm:!px-6 lg:!px-8 !pt-24">

            <div className="max-w-4xl !mx-auto grid grid-cols-1 md:grid-cols-2 !gap-8">



                {/* Left Form Side */}

                <div className="bg-white !p-6 rounded-2xl shadow-sm !border !border-gray-100">

                    <h2 className="text-2xl font-bold !mb-6">Checkout details</h2>



                    {/* Delivery Location - Pakistan */}
                    <div className="!space-y-4 !mb-8">
                        <h3 className="text-lg font-semibold text-gray-800 !border-b !pb-2 flex items-center !gap-2">
                            <FiMapPin className="text-primary" />
                            1. Delivery Location
                        </h3>
                        
                        <PakistanLocationPicker
                            onLocationSelect={handleLocationSelect}
                            initialLocation={selectedLocation}
                            showMap={true}
                        />



                        {addressError && (

                            <div className="flex items-center !gap-2 text-red-500 text-sm !mt-2">

                                <FiAlertCircle />

                                <span>{addressError}</span>

                            </div>

                        )}



                        {/* Street Address */}

                        <div className="!mt-4">

                            <label className="block text-sm font-medium text-gray-700 !mb-1">

                                Street Address / Building Details

                            </label>

                            <input

                                type="text"

                                name="address"

                                value={formData.address}

                                onChange={handleChange}

                                className="w-full !px-4 !py-3 !border !border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"

                                placeholder="House #, Street #, Building Name, Floor..."

                            />

                        </div>



                        {/* Label Selection */}

                        <div className="flex !gap-2 !mt-3">

                            {['Home', 'Office', 'Other'].map(label => (

                                <button

                                    key={label}

                                    type="button"

                                    onClick={() => setFormData(prev => ({ ...prev, label }))}

                                    className={`!px-4 !py-2 rounded-lg text-sm font-medium transition-all ${

                                        formData.label === label

                                            ? 'bg-primary text-white'

                                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'

                                    }`}

                                >

                                    {label}

                                </button>

                            ))}

                        </div>



                        {/* Special Instructions */}

                        <div className="!mt-4">

                            <label className="block text-sm font-medium text-gray-700 !mb-1">

                                Delivery Instructions (Optional)

                            </label>

                            <textarea

                                name="specialInstructions"

                                value={formData.specialInstructions}

                                onChange={handleChange}

                                rows={2}

                                className="w-full !px-4 !py-3 !border !border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all resize-none"

                                placeholder="e.g., Ring the bell twice, Leave at door..."

                            />

                        </div>

                    </div>



                    {/* Payment Method */}

                    <div className="!space-y-4">

                        <h3 className="text-lg font-semibold text-gray-800 !border-b !pb-2">2. Payment Method</h3>



                        <div className="flex !gap-4">

                            <label className={`flex-1 flex flex-col items-center justify-center !p-4 !border-2 rounded-xl cursor-pointer transition-all ${formData.paymentMethod === 'cod' ? '!border-primary bg-orange-50' : '!border-gray-200 hover:!border-orange-200'}`}>

                                <input type="radio" name="paymentMethod" value="cod" checked={formData.paymentMethod === 'cod'} onChange={handleChange} className="hidden" />

                                <span className="font-bold text-gray-800">Cash on Delivery</span>

                                <span className="text-sm text-gray-500">Pay when you receive</span>

                            </label>



                            <label className={`flex-1 flex flex-col items-center justify-center p-4 border-2 rounded-xl cursor-pointer transition-all ${formData.paymentMethod === 'card' ? 'border-primary bg-orange-50' : 'border-gray-200 hover:border-orange-200'}`}>

                                <input type="radio" name="paymentMethod" value="card" checked={formData.paymentMethod === 'card'} onChange={handleChange} className="hidden" />

                                <span className="font-bold text-gray-800">Credit / Debit Card</span>

                                <span className="text-sm text-gray-500">Provided by Stripe</span>

                            </label>

                        </div>



                        {/* Payment Execution Block */}

                        <div className="pt-6">

                            {formData.paymentMethod === 'cod' ? (

                                <button

                                    onClick={(e) => handlePlaceOrder(e)}

                                    disabled={isProcessing}

                                    className="!w-full bg-primary text-white !py-4 rounded-xl font-bold text-base hover:bg-primary-dark transition-colors shadow-sm disabled:opacity-50"

                                >

                                    {isProcessing ? 'Processing...' : `Place Order (Rs. ${cart.total})`}

                                </button>

                            ) : (

                                clientSecret && (

                                    <div className="bg-gray-50 !p-4 rounded-xl !border !border-gray-100">

                                        <Elements stripe={stripePromise} options={{ clientSecret }}>

                                            <PaymentForm amount={cart.total} onPaymentSuccess={handleStripeSuccess} isProcessing={isProcessing} setIsProcessing={setIsProcessing} />

                                        </Elements>

                                    </div>

                                )

                            )}

                        </div>

                    </div>

                </div>



                {/* Right Summary Side */}

                <div className="bg-white !p-6 rounded-2xl shadow-sm !border !border-gray-100 h-fit sticky !top-24">

                    <h2 className="text-xl font-bold !mb-4">Order Summary</h2>

                    <p className="text-sm text-gray-500 !mb-6">From <span className="font-bold text-primary">{cart.restaurant?.name}</span></p>



                    <div className="!space-y-4 !mb-6">

                        {cart.items.map(_item => (

                            <div key={_item.cartItemId} className="flex justify-between items-start text-sm">

                                <div>

                                    <span className="font-bold text-gray-800">{_item.quantity}x</span> {_item.name}

                                </div>

                                <span className="font-medium">Rs. {_item.itemTotal}</span>

                            </div>

                        ))}

                    </div>



                    <div className="!border-t !pt-4 !space-y-2 text-sm text-gray-600">

                        <div className="flex justify-between">

                            <span>Subtotal</span>

                            <span>Rs. {cart.subtotal}</span>

                        </div>

                        

                        {/* Delivery Fee Breakdown */}

                        {deliveryBreakdown ? (

                            <div className="space-y-1">

                                <div className="flex justify-between items-center">

                                    <span className="flex items-center !gap-1">

                                        Delivery Fee

                                        {deliveryBreakdown.isFirstOrder && (

                                            <span className="bg-green-100 text-green-700 text-xs !px-1.5 !py-0.5 rounded-full font-medium">

                                                FREE 🎉

                                            </span>

                                        )}

                                    </span>

                                    <span className={deliveryBreakdown.isFirstOrder ? 'line-through text-gray-400' : ''}>

                                        Rs. {deliveryBreakdown.baseFee + deliveryBreakdown.distanceFee}

                                    </span>

                                </div>

                                {!deliveryBreakdown.isFirstOrder && (

                                    <div className="text-xs text-gray-400 !pl-2">

                                        <div>Base: Rs. {deliveryBreakdown.baseFee}</div>

                                        <div>Distance ({deliveryBreakdown.distance}km): Rs. {deliveryBreakdown.distanceFee}</div>

                                    </div>

                                )}

                                {deliveryBreakdown.isFirstOrder && (

                                    <div className="flex justify-between text-green-600 font-medium">

                                        <span>First Order Discount</span>

                                        <span>-Rs. {deliveryBreakdown.baseFee + deliveryBreakdown.distanceFee}</span>

                                    </div>

                                )}

                            </div>

                        ) : (

                            <div className="flex justify-between">

                                <span>Delivery Fee</span>

                                <span>Rs. {cart.deliveryFee}</span>

                            </div>

                        )}

                        

                        <div className="flex justify-between !border-t !border-dashed !mt-2 !pt-2 text-lg font-bold text-gray-900">

                            <span>Total</span>

                            <span className="text-primary">Rs. {cart.total}</span>

                        </div>

                        

                        {/* First Order Badge */}

                        {deliveryBreakdown?.isFirstOrder && (

                            <div className="!mt-3 bg-gradient-to-r from-green-50 to-emerald-50 !border !border-green-200 rounded-lg !p-3 text-center">

                                <p className="text-green-700 font-bold text-sm">🎉 FREE DELIVERY on your first order!</p>

                                <p className="text-green-600 text-xs">You saved Rs. {deliveryBreakdown.baseFee + deliveryBreakdown.distanceFee}</p>

                            </div>

                        )}

                    </div>

                </div>



            </div>

        </div>

    );

};



export default CheckoutPage;

