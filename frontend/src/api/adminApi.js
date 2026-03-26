import { apiSlice } from './apiSlice';

export const adminApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        // Dashboard Stats
        getDashboardStats: builder.query({
            query: () => '/admin/dashboard/stats',
            providesTags: ['AdminStats'],
        }),
        getDashboardCharts: builder.query({
            query: (period = 'week') => ({
                url: '/admin/dashboard/charts',
                params: { period }
            }),
            providesTags: ['AdminCharts'],
        }),
        getRecentActivity: builder.query({
            query: (params) => ({
                url: '/admin/dashboard/activity',
                params
            }),
            providesTags: ['AdminActivity'],
        }),
        getTopRestaurants: builder.query({
            query: (params) => ({
                url: '/admin/dashboard/top-restaurants',
                params
            }),
            providesTags: ['AdminTopRestaurants'],
        }),
        getTopRiders: builder.query({
            query: (params) => ({
                url: '/admin/dashboard/top-riders',
                params
            }),
            providesTags: ['AdminTopRiders'],
        }),
        getOrderDistribution: builder.query({
            query: () => '/admin/dashboard/order-distribution',
            providesTags: ['AdminOrderDist'],
        }),
        getSystemHealth: builder.query({
            query: () => '/admin/dashboard/health',
            providesTags: ['AdminHealth'],
        }),

        // Users
        getUsers: builder.query({
            query: (params) => ({
                url: '/admin/users',
                params, // role, status, page...
            }),
            providesTags: ['AdminUsers'],
        }),
        toggleUserStatus: builder.mutation({
            query: ({ id, status }) => ({
                url: `/admin/users/${id}/status`,
                method: 'PUT',
                body: { status },
            }),
            invalidatesTags: ['AdminUsers'],
        }),

        // Restaurants Onboarding
        getPendingRestaurants: builder.query({
            query: () => '/admin/restaurants/pending',
            providesTags: ['AdminRestaurants'],
        }),
        approveRestaurant: builder.mutation({
            query: (id) => ({
                url: `/admin/restaurants/${id}/approve`,
                method: 'PUT',
            }),
            invalidatesTags: ['AdminRestaurants', 'AdminStats'],
        }),
        rejectRestaurant: builder.mutation({
            query: ({ id, reason }) => ({
                url: `/admin/restaurants/${id}/reject`,
                method: 'PUT',
                body: { reason },
            }),
            invalidatesTags: ['AdminRestaurants', 'AdminStats'],
        }),
        updateApprovalStatus: builder.mutation({
            query: ({ id, data }) => ({
                url: `/admin/restaurants/${id}/approve`,
                method: 'PUT',
                body: data, // status, reason, commissionOverride
            }),
            invalidatesTags: ['AdminRestaurants', 'AdminStats'],
        }),

        // Riders
        getRiders: builder.query({
            query: (params) => ({
                url: '/admin/riders',
                params,
            }),
            providesTags: ['AdminRiders'],
        }),
        getPendingRiders: builder.query({
            query: () => '/admin/riders/pending',
            providesTags: ['PendingRiders', 'AdminRiders'],
        }),
        getVerifiedRiders: builder.query({
            query: ({ page = 1, limit = 20, search = '' } = {}) => 
                `/admin/riders/verified?page=${page}&limit=${limit}${search ? `&search=${search}` : ''}`,
            providesTags: ['VerifiedRiders'],
            // Always refetch when component mounts or args change
            refetchOnMountOrArgChange: true,
            refetchOnFocus: true,
        }),
        getRejectedRiders: builder.query({
            query: ({ page = 1, limit = 20 } = {}) => 
                `/admin/riders/rejected?page=${page}&limit=${limit}`,
            providesTags: ['RejectedRiders'],
        }),
        // Alias for backward compatibility
        getRidersQA: builder.query({
            query: (params) => ({
                url: '/admin/riders',
                params,
            }),
            providesTags: ['AdminRiders'],
        }),
        getRiderDocuments: builder.query({
            query: (id) => `/admin/riders/${id}/documents`,
            providesTags: (_, __, id) => [{ type: 'AdminRiderDocs', id }],
        }),
        approveRider: builder.mutation({
            query: (id) => ({
                url: `/admin/riders/${id}/approve`,
                method: 'PUT',
            }),
            // Optimistic update - remove rider from pending list immediately
            onQueryStarted: async (id, { dispatch, queryFulfilled }) => {
                try {
                    await queryFulfilled;
                    // Invalidate cache to refetch fresh data
                    dispatch(adminApi.util.invalidateTags(['PendingRiders', 'VerifiedRiders', 'AdminRiders', 'AdminStats']));
                } catch (err) {
                    console.error('Approve error:', err);
                }
            },
            invalidatesTags: ['PendingRiders', 'VerifiedRiders', 'AdminRiders', 'AdminStats'],
        }),
        rejectRider: builder.mutation({
            query: ({ id, ...data }) => ({
                url: `/admin/riders/${id}/reject`,
                method: 'PUT',
                body: data,
            }),
            // Optimistic update - remove rider from pending list immediately
            onQueryStarted: async ({ id }, { dispatch, queryFulfilled }) => {
                try {
                    await queryFulfilled;
                    // Invalidate cache to refetch fresh data
                    dispatch(adminApi.util.invalidateTags(['PendingRiders', 'AdminRiders', 'AdminStats']));
                } catch (err) {
                    console.error('Reject error:', err);
                }
            },
            invalidatesTags: ['PendingRiders', 'AdminRiders', 'AdminStats'],
        }),
        suspendRider: builder.mutation({
            query: ({ id, reason }) => ({
                url: `/admin/riders/${id}/suspend`,
                method: 'PUT',
                body: { reason },
            }),
            invalidatesTags: ['AdminRiders'],
        }),
        reactivateRider: builder.mutation({
            query: (id) => ({
                url: `/admin/riders/${id}/reactivate`,
                method: 'PUT',
            }),
            invalidatesTags: ['AdminRiders'],
        }),
        getRiderStats: builder.query({
            query: (id) => `/admin/riders/${id}/stats`,
            providesTags: (_, __, id) => [{ type: 'AdminRiderStats', id }],
        }),

        // Orders
        getAdminOrders: builder.query({
            query: (params) => ({
                url: '/admin/orders',
                params, // status, restaurant, page
            }),
            providesTags: ['AdminOrders'],
        }),
        updateOrderStatus: builder.mutation({
            query: ({ orderId, status, reason }) => ({
                url: `/admin/orders/${orderId}/status`,
                method: 'PUT',
                body: { status, reason },
            }),
            invalidatesTags: ['AdminOrders', 'AdminStats'],
        }),
        refundOrder: builder.mutation({
            query: ({ id, note }) => ({
                url: `/admin/orders/${id}/refund`,
                method: 'POST',
                body: { note },
            }),
            invalidatesTags: ['AdminOrders', 'AdminFinance'],
        }),

        // Finance
        getFinanceOverview: builder.query({
            query: () => '/admin/finance/overview',
            providesTags: ['AdminFinance'],
        }),
        getFinanceWaitlist: builder.query({
            query: () => '/admin/finance/payouts/pending',
            providesTags: ['AdminPayouts'],
        }),
        processPayouts: builder.mutation({
            query: (payoutIds) => ({
                url: '/admin/finance/payouts/process',
                method: 'POST',
                body: { payoutIds },
            }),
            invalidatesTags: ['AdminFinance', 'AdminPayouts'],
        }),

        // Content CMS - Banners
        getAdminBanners: builder.query({
            query: () => '/admin/banners',
            providesTags: ['AdminBanners'],
        }),
        getAdminBanner: builder.query({
            query: (id) => `/admin/banners/${id}`,
            providesTags: ['AdminBanners'],
        }),
        createBanner: builder.mutation({
            query: (data) => ({
                url: '/admin/banners',
                method: 'POST',
                body: data,
            }),
            invalidatesTags: ['AdminBanners'],
        }),
        updateBanner: builder.mutation({
            query: ({ id, ...data }) => ({
                url: `/admin/banners/${id}`,
                method: 'PUT',
                body: data,
            }),
            invalidatesTags: ['AdminBanners'],
        }),
        deleteBanner: builder.mutation({
            query: (id) => ({
                url: `/admin/banners/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['AdminBanners'],
        }),
        toggleBanner: builder.mutation({
            query: (id) => ({
                url: `/admin/banners/${id}/toggle`,
                method: 'PUT',
            }),
            invalidatesTags: ['AdminBanners'],
        }),
        uploadBannerImage: builder.mutation({
            query: (formData) => ({
                url: '/admin/banners/upload-image',
                method: 'POST',
                body: formData,
                formData: true,
            }),
        }),

        // Content CMS - Promotions
        getAdminPromotions: builder.query({
            query: () => '/admin/promos',
            providesTags: ['AdminPromotions'],
        }),
        getAdminPromotion: builder.query({
            query: (id) => `/admin/promos/${id}`,
            providesTags: ['AdminPromotions'],
        }),
        generatePromoCode: builder.query({
            query: () => '/admin/promos/generate-code',
        }),
        createPromotion: builder.mutation({
            query: (data) => ({
                url: '/admin/promos',
                method: 'POST',
                body: data,
            }),
            invalidatesTags: ['AdminPromotions'],
        }),
        updatePromotion: builder.mutation({
            query: ({ id, ...data }) => ({
                url: `/admin/promos/${id}`,
                method: 'PUT',
                body: data,
            }),
            invalidatesTags: ['AdminPromotions'],
        }),
        deletePromotion: builder.mutation({
            query: (id) => ({
                url: `/admin/promos/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['AdminPromotions'],
        }),
        togglePromotion: builder.mutation({
            query: (id) => ({
                url: `/admin/promos/${id}/toggle`,
                method: 'PUT',
            }),
            invalidatesTags: ['AdminPromotions'],
        }),

        // Verified Restaurants
        getVerifiedRestaurants: builder.query({
            query: ({ page = 1, limit = 20, search = '' } = {}) => 
                `/admin/restaurants/verified?page=${page}&limit=${limit}${search ? `&search=${search}` : ''}`,
            providesTags: ['VerifiedRestaurants'],
            refetchOnMountOrArgChange: true,
            refetchOnFocus: true,
        }),
        deleteRestaurant: builder.mutation({
            query: (id) => ({
                url: `/admin/restaurants/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['VerifiedRestaurants', 'AdminRestaurants', 'AdminStats'],
        }),
        
        // Delete Rider
        deleteRider: builder.mutation({
            query: (id) => ({
                url: `/admin/riders/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['PendingRiders', 'VerifiedRiders', 'AdminStats'],
        }),
    }),
});

export const {
    useGetDashboardStatsQuery,
    useGetDashboardChartsQuery,
    useGetRecentActivityQuery,
    useGetTopRestaurantsQuery,
    useGetTopRidersQuery,
    useGetOrderDistributionQuery,
    useGetSystemHealthQuery,
    useGetUsersQuery,
    useToggleUserStatusMutation,
    useGetPendingRestaurantsQuery,
    useGetVerifiedRestaurantsQuery,
    useApproveRestaurantMutation,
    useRejectRestaurantMutation,
    useUpdateApprovalStatusMutation,
    useDeleteRestaurantMutation,
    useGetRidersQuery,
    useGetPendingRidersQuery,
    useGetVerifiedRidersQuery,
    useGetRejectedRidersQuery,
    useGetRidersQAQuery,
    useGetRiderDocumentsQuery,
    useApproveRiderMutation,
    useRejectRiderMutation,
    useSuspendRiderMutation,
    useReactivateRiderMutation,
    useDeleteRiderMutation,
    useGetRiderStatsQuery,
    useGetAdminOrdersQuery,
    useUpdateOrderStatusMutation,
    useRefundOrderMutation,
    useGetFinanceOverviewQuery,
    useGetFinanceWaitlistQuery,
    useProcessPayoutsMutation,
    // Banners
    useGetAdminBannersQuery,
    useGetAdminBannerQuery,
    useCreateBannerMutation,
    useUpdateBannerMutation,
    useDeleteBannerMutation,
    useToggleBannerMutation,
    useUploadBannerImageMutation,
    // Promotions
    useGetAdminPromotionsQuery,
    useGetAdminPromotionQuery,
    useGeneratePromoCodeQuery,
    useLazyGeneratePromoCodeQuery,
    useCreatePromotionMutation,
    useUpdatePromotionMutation,
    useDeletePromotionMutation,
    useTogglePromotionMutation,
} = adminApi;
