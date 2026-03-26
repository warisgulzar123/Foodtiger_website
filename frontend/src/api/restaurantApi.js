import { apiSlice } from './apiSlice';

export const restaurantApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        getRestaurants: builder.query({
            query: (params) => ({
                url: '/restaurants',
                method: 'GET',
                params,
            }),
            providesTags: ['Restaurant'],
        }),
        getNearbyRestaurants: builder.query({
            query: ({ lat, lng, radius }) => ({
                url: '/restaurants/nearby',
                method: 'GET',
                params: { lat, lng, radius },
            }),
            providesTags: ['Restaurant'],
        }),
        getRestaurantById: builder.query({
            query: (id) => `/restaurants/${id}`,
            providesTags: (result, error, id) => [{ type: 'Restaurant', id }],
        }),
        getRestaurantMenu: builder.query({
            query: (id) => `/restaurants/${id}/menu`,
            providesTags: (result, error, id) => [{ type: 'Menu', id }],
        }),
        getRestaurantReviews: builder.query({
            query: (id) => `/restaurants/${id}/reviews`,
            providesTags: (result, error, id) => [{ type: 'Review', id }],
        }),
        registerStep1: builder.mutation({
            query: (data) => ({
                url: '/restaurants/register/step1',
                method: 'POST',
                body: data,
            }),
            invalidatesTags: ['Restaurant'],
        }),
        uploadDocuments: builder.mutation({
            query: ({ id, formData }) => ({
                url: `/restaurants/${id}/documents`,
                method: 'PUT',
                body: formData,
            }),
            invalidatesTags: (result, error, { id }) => [{ type: 'Restaurant', id }],
        }),
        completeOnboarding: builder.mutation({
            query: ({ id, data }) => ({
                url: `/restaurants/${id}/onboarding/complete`,
                method: 'PUT',
                body: data,
            }),
            invalidatesTags: (result, error, { id }) => [{ type: 'Restaurant', id }],
        }),
        
        // Restaurant Portal endpoints
        getRestaurantProfile: builder.query({
            query: () => '/restaurant/profile',
            providesTags: ['RestaurantProfile'],
        }),
        updateRestaurantProfile: builder.mutation({
            query: (data) => ({
                url: '/restaurant/profile',
                method: 'PUT',
                body: data,
            }),
            invalidatesTags: ['RestaurantProfile'],
        }),
        toggleStoreStatus: builder.mutation({
            query: (isOpen) => ({
                url: '/restaurant/status',
                method: 'PUT',
                body: { isOpen },
            }),
            invalidatesTags: ['RestaurantProfile'],
        }),
        getRestaurantDashboard: builder.query({
            query: () => '/restaurant/dashboard',
            providesTags: ['RestaurantDashboard'],
        }),
        getRestaurantOrders: builder.query({
            query: (params) => ({
                url: '/restaurant/orders',
                params,
            }),
            providesTags: ['RestaurantOrders'],
        }),
        updateRestaurantOrderStatus: builder.mutation({
            query: ({ orderId, status, reason }) => ({
                url: `/restaurant/orders/${orderId}/status`,
                method: 'PUT',
                body: { status, reason },
            }),
            invalidatesTags: ['RestaurantOrders', 'RestaurantDashboard'],
        }),
    }),
});

export const {
    useGetRestaurantsQuery,
    useGetNearbyRestaurantsQuery,
    useGetRestaurantByIdQuery,
    useGetRestaurantMenuQuery,
    useGetRestaurantReviewsQuery,
    useRegisterStep1Mutation,
    useUploadDocumentsMutation,
    useCompleteOnboardingMutation,
    useGetRestaurantProfileQuery,
    useUpdateRestaurantProfileMutation,
    useToggleStoreStatusMutation,
    useGetRestaurantDashboardQuery,
    useGetRestaurantOrdersQuery,
    useUpdateRestaurantOrderStatusMutation,
} = restaurantApi;
