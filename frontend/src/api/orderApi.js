import { apiSlice } from './apiSlice';

export const orderApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        validateCart: builder.mutation({
            query: (cartData) => ({
                url: '/orders/validate-cart',
                method: 'POST',
                body: cartData,
            }),
        }),
        createOrder: builder.mutation({
            query: (orderData) => ({
                url: '/orders',
                method: 'POST',
                body: orderData,
            }),
            invalidatesTags: ['Order'],
        }),
        getMyOrders: builder.query({
            query: () => '/orders',
            providesTags: ['Order'],
        }),
        getOrderById: builder.query({
            query: (id) => `/orders/${id}`,
            providesTags: (result, error, id) => [{ type: 'Order', id }],
        }),
        cancelOrder: builder.mutation({
            query: ({ id, reason }) => ({
                url: `/orders/${id}/cancel`,
                method: 'PUT',
                body: { reason },
            }),
            invalidatesTags: (result, error, { id }) => [{ type: 'Order', id }, 'Order'],
        }),
    }),
});

export const {
    useValidateCartMutation,
    useCreateOrderMutation,
    useGetMyOrdersQuery,
    useGetOrderByIdQuery,
    useCancelOrderMutation,
} = orderApi;
