import { createApi, fetchBaseQuery, retry } from '@reduxjs/toolkit/query/react';

export const apiSlice = createApi({
    reducerPath: 'api',
    baseQuery: retry(fetchBaseQuery({
        baseUrl: '/api',
        credentials: 'include',
        prepareHeaders: (headers, { getState }) => {
            // Try Redux store first
            let token = getState().auth?.token;
            
            // Fallback to localStorage if not in Redux
            if (!token) {
                token = localStorage.getItem('token');
            }
            
            if (token) {
                headers.set('Authorization', `Bearer ${token}`);
            }
            return headers;
        },
    }), { maxRetries: 2 }), // Simple auto-retry on network drop
    tagTypes: ['User', 'Restaurant', 'Menu', 'Order', 'Review', 'Chat', 'RiderProfile', 'PendingRiders', 'VerifiedRiders', 'RejectedRiders', 'AdminRiders', 'AdminStats'],
    endpoints: () => ({}),
});
