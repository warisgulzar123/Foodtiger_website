import { createApi } from '@reduxjs/toolkit/query/react';
import { fetchBaseQuery } from '@reduxjs/toolkit/query/react';

const baseQuery = fetchBaseQuery({
    baseUrl: '/api',
    prepareHeaders: (headers) => {
        const token = localStorage.getItem('token');
        if (token) {
            headers.set('Authorization', `Bearer ${token}`);
        }
        return headers;
    }
});

export const trackingApi = createApi({
    reducerPath: 'trackingApi',
    baseQuery,
    tagTypes: ['Tracking', 'Order'],
    endpoints: (builder) => ({
        // Get order tracking details
        getOrderTracking: builder.query({
            query: (orderId) => `/tracking/order/${orderId}`,
            providesTags: (_, __, id) => [{ type: 'Tracking', id }]
        }),

        // Get rider location
        getRiderLocation: builder.query({
            query: (riderId) => `/tracking/rider/${riderId}/location`,
            providesTags: (_, __, id) => [{ type: 'Tracking', id }]
        }),

        // Get directions between two points
        getDirections: builder.query({
            query: ({ originLat, originLng, destLat, destLng }) => 
                `/tracking/directions?originLat=${originLat}&originLng=${originLng}&destLat=${destLat}&destLng=${destLng}`
        }),

        // Validate location is within Karachi
        validateLocation: builder.mutation({
            query: (coords) => ({
                url: '/tracking/validate-location',
                method: 'POST',
                body: coords
            })
        }),

        // Reverse geocode - get area from coordinates
        reverseGeocode: builder.query({
            query: ({ lat, lng }) => `/tracking/reverse-geocode?lat=${lat}&lng=${lng}`
        }),

        // Get nearby riders (for restaurant/admin)
        getNearbyRiders: builder.query({
            query: ({ lat, lng, radius }) => 
                `/tracking/nearby-riders?lat=${lat}&lng=${lng}&radius=${radius || 5000}`
        }),

        // Update rider location (for rider app)
        updateRiderLocation: builder.mutation({
            query: (data) => ({
                url: '/tracking/rider/location',
                method: 'POST',
                body: data
            })
        })
    })
});

export const {
    useGetOrderTrackingQuery,
    useGetRiderLocationQuery,
    useGetDirectionsQuery,
    useValidateLocationMutation,
    useReverseGeocodeQuery,
    useGetNearbyRidersQuery,
    useUpdateRiderLocationMutation
} = trackingApi;
