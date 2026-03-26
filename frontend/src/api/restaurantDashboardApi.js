import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

export const restaurantDashboardApi = createApi({
    reducerPath: 'restaurantDashboardApi',
    baseQuery: fetchBaseQuery({
        baseUrl: '/api',
        credentials: 'include',
        prepareHeaders: (headers, { getState }) => {
            // Try to get token from Redux state first, then localStorage
            const token = getState().auth?.token || localStorage.getItem('token');
            if (token) {
                headers.set('Authorization', `Bearer ${token}`);
            }
            return headers;
        }
    }),
    tagTypes: ['RestaurantStats', 'RestaurantOrders', 'RestaurantAnalytics'],
    endpoints: (builder) => ({
        // Dashboard Stats
        getDashboardStats: builder.query({
            query: () => '/restaurant/dashboard/stats',
            providesTags: ['RestaurantStats']
        }),

        // Sales Chart Data
        getSalesChartData: builder.query({
            query: () => '/restaurant/dashboard/sales-chart',
            providesTags: ['RestaurantAnalytics']
        }),

        // Top Selling Items
        getTopSellingItems: builder.query({
            query: (limit = 5) => `/restaurant/dashboard/top-items?limit=${limit}`,
            providesTags: ['RestaurantAnalytics']
        }),

        // Orders by Hour
        getOrdersByHour: builder.query({
            query: () => '/restaurant/dashboard/orders-by-hour',
            providesTags: ['RestaurantAnalytics']
        }),

        // Recent Orders
        getRecentOrders: builder.query({
            query: (limit = 10) => `/restaurant/dashboard/recent-orders?limit=${limit}`,
            providesTags: ['RestaurantOrders']
        }),

        // Weekly Comparison
        getWeeklyComparison: builder.query({
            query: () => '/restaurant/dashboard/weekly-comparison',
            providesTags: ['RestaurantAnalytics']
        }),

        // Live Orders (Kanban)
        getLiveOrders: builder.query({
            query: () => '/restaurant/orders/live',
            providesTags: ['RestaurantOrders']
        }),

        // Order Details
        getOrderDetails: builder.query({
            query: (id) => `/restaurant/orders/${id}`,
            providesTags: (_, __, id) => [{ type: 'RestaurantOrders', id }]
        }),

        // Accept Order
        acceptOrder: builder.mutation({
            query: ({ id, estimatedPrepTime }) => ({
                url: `/restaurant/order/${id}/accept`,
                method: 'PUT',
                body: { estimatedPrepTime }
            }),
            invalidatesTags: ['RestaurantOrders', 'RestaurantStats']
        }),

        // Reject Order
        rejectOrder: builder.mutation({
            query: ({ id, reason }) => ({
                url: `/restaurant/order/${id}/reject`,
                method: 'PUT',
                body: { reason }
            }),
            invalidatesTags: ['RestaurantOrders', 'RestaurantStats']
        }),

        // Start Preparing
        startPreparing: builder.mutation({
            query: (id) => ({
                url: `/restaurant/order/${id}/preparing`,
                method: 'PUT'
            }),
            invalidatesTags: ['RestaurantOrders']
        }),

        // Mark Ready
        markReady: builder.mutation({
            query: (id) => ({
                url: `/restaurant/order/${id}/ready`,
                method: 'PUT'
            }),
            invalidatesTags: ['RestaurantOrders']
        })
    })
});

export const {
    useGetDashboardStatsQuery,
    useGetSalesChartDataQuery,
    useGetTopSellingItemsQuery,
    useGetOrdersByHourQuery,
    useGetRecentOrdersQuery,
    useGetWeeklyComparisonQuery,
    useGetLiveOrdersQuery,
    useGetOrderDetailsQuery,
    useAcceptOrderMutation,
    useRejectOrderMutation,
    useStartPreparingMutation,
    useMarkReadyMutation
} = restaurantDashboardApi;
