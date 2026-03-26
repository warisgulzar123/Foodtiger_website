import { useState } from 'react';
import { useStripe, useElements, PaymentElement } from '@stripe/react-stripe-js';
import toast from 'react-hot-toast';

const PaymentForm = ({ amount, onPaymentSuccess, isProcessing, setIsProcessing }) => {
    const stripe = useStripe();
    const elements = useElements();
    const [message, setMessage] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!stripe || !elements) {
            return;
        }

        setIsProcessing(true);

        const { error, paymentIntent } = await stripe.confirmPayment({
            elements,
            redirect: 'if_required', // Avoid automatic redirect if using SPA flow
        });

        if (error) {
            setMessage(error.message);
            toast.error(error.message);
            setIsProcessing(false);
        } else if (paymentIntent && paymentIntent.status === 'succeeded') {
            setMessage('Payment Status: Succeeded');
            onPaymentSuccess(paymentIntent);
        } else {
            setMessage('An unexpected error occurred.');
            toast.error('An unexpected error occurred.');
            setIsProcessing(false);
        }
    };

    return (
        <form id="payment-form" onSubmit={handleSubmit} className="space-y-6">
            <PaymentElement id="payment-element" />

            {message && <div id="payment-message" className="text-red-500 text-sm mt-2">{message}</div>}

            <button
                disabled={isProcessing || !stripe || !elements}
                id="submit"
                className="w-full bg-primary text-white py-4 rounded-xl font-bold text-base hover:bg-primary-dark transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
                <span id="button-text">
                    {isProcessing ? 'Processing...' : `Pay Rs. ${amount}`}
                </span>
            </button>
        </form>
    );
};

export default PaymentForm;
