import { apiSlice } from './apiSlice';

export const paymentApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        createPaymentIntent: builder.mutation({
            query: (data) => ({
                url: '/payments/create-payment-intent',
                method: 'POST',
                body: data,
            }),
        }),
    }),
});

export const { useCreatePaymentIntentMutation } = paymentApi;
