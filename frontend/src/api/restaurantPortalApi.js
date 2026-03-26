import { apiSlice } from './apiSlice';

export const restaurantPortalApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        // Dashboard & Analytics
        getDashboardStats: builder.query({
            query: () => '/restaurant/dashboard',
            providesTags: ['RestaurantDashboard', 'Order'],
        }),
        getAnalytics: builder.query({
            query: (days) => `/restaurant/analytics?days=${days || 7}`,
            providesTags: ['RestaurantAnalytics', 'Order'],
        }),
        toggleRestaurantStatus: builder.mutation({
            query: (isOpen) => ({
                url: '/restaurant/status',
                method: 'PUT',
                body: { isOpen },
            }),
            invalidatesTags: ['RestaurantDashboard', 'RestaurantProfile'],
        }),

        // Orders Management
        getRestaurantOrders: builder.query({
            query: (params) => ({
                url: '/restaurant/orders',
                method: 'GET',
                params,
            }),
            providesTags: ['Order'],
        }),
        updateOrderStatus: builder.mutation({
            query: ({ id, status, reason }) => ({
                url: `/restaurant/orders/${id}/status`,
                method: 'PUT',
                body: { status, reason },
            }),
            invalidatesTags: ['Order', 'RestaurantDashboard', 'RestaurantAnalytics'],
        }),

        // Menu Management
        getRestaurantMenuAdmin: builder.query({
            query: () => '/restaurant/menu',
            providesTags: ['RestaurantMenuAdmin'],
        }),
        getCategories: builder.query({
            query: () => '/restaurant/menu/categories',
            providesTags: ['RestaurantMenuAdmin'],
        }),
        createCategory: builder.mutation({
            query: (data) => ({
                url: '/restaurant/menu/categories',
                method: 'POST',
                body: data,
            }),
            invalidatesTags: ['RestaurantMenuAdmin'],
        }),
        updateCategory: builder.mutation({
            query: ({ id, ...data }) => ({
                url: `/restaurant/menu/categories/${id}`,
                method: 'PUT',
                body: data,
            }),
            invalidatesTags: ['RestaurantMenuAdmin'],
        }),
        deleteCategory: builder.mutation({
            query: (id) => ({
                url: `/restaurant/menu/categories/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['RestaurantMenuAdmin'],
        }),

        createMenuItem: builder.mutation({
            query: ({ categoryId, ...data }) => ({
                url: `/restaurant/menu/categories/${categoryId}/items`,
                method: 'POST',
                body: data,
            }),
            invalidatesTags: ['RestaurantMenuAdmin'],
        }),
        updateMenuItem: builder.mutation({
            query: ({ categoryId, itemId, ...data }) => ({
                url: `/restaurant/menu/categories/${categoryId}/items/${itemId}`,
                method: 'PUT',
                body: data,
            }),
            invalidatesTags: ['RestaurantMenuAdmin'],
        }),
        deleteMenuItem: builder.mutation({
            query: ({ categoryId, itemId }) => ({
                url: `/restaurant/menu/categories/${categoryId}/items/${itemId}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['RestaurantMenuAdmin'],
        }),
        toggleMenuItemAvailability: builder.mutation({
            query: ({ categoryId, itemId }) => ({
                url: `/restaurant/menu/categories/${categoryId}/items/${itemId}/toggle`,
                method: 'PUT',
            }),
            invalidatesTags: ['RestaurantMenuAdmin'],
        }),

        // Profile Management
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
            invalidatesTags: ['RestaurantProfile', 'RestaurantDashboard'],
        }),

        // Restaurant Approval Status
        getRestaurantApprovalStatus: builder.query({
            query: () => '/restaurant/status',
            providesTags: ['RestaurantStatus'],
        }),

        // Menu Image Upload
        uploadMenuImage: builder.mutation({
            query: (formData) => ({
                url: '/restaurant/menu/upload-image',
                method: 'POST',
                body: formData,
                formData: true,
            }),
        }),
    }),
});

export const {
    useGetDashboardStatsQuery,
    useGetAnalyticsQuery,
    useToggleRestaurantStatusMutation,
    useGetRestaurantOrdersQuery,
    useUpdateOrderStatusMutation,
    useGetRestaurantMenuAdminQuery,
    useGetCategoriesQuery,
    useCreateCategoryMutation,
    useUpdateCategoryMutation,
    useDeleteCategoryMutation,
    useCreateMenuItemMutation,
    useUpdateMenuItemMutation,
    useDeleteMenuItemMutation,
    useToggleMenuItemAvailabilityMutation,
    useGetRestaurantProfileQuery,
    useUpdateRestaurantProfileMutation,
    useUploadMenuImageMutation,
    useGetRestaurantApprovalStatusQuery,
} = restaurantPortalApi;
