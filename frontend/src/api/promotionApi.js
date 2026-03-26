import { apiSlice } from './apiSlice';

export const promotionApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        // Get active promotions (public)
        getActivePromotions: builder.query({
            query: () => '/promotions/active',
            providesTags: ['Promotions']
        }),
        // Validate promotion code
        validatePromotion: builder.mutation({
            query: (data) => ({
                url: '/promotions/validate',
                method: 'POST',
                body: data
            })
        }),
        // Get all promotions (admin)
        getAllPromotions: builder.query({
            query: (params) => ({
                url: '/promotions',
                params
            }),
            providesTags: ['Promotions']
        }),
        // Create promotion (admin)
        createPromotion: builder.mutation({
            query: (data) => ({
                url: '/promotions',
                method: 'POST',
                body: data
            }),
            invalidatesTags: ['Promotions']
        }),
        // Update promotion (admin)
        updatePromotion: builder.mutation({
            query: ({ id, ...data }) => ({
                url: `/promotions/${id}`,
                method: 'PUT',
                body: data
            }),
            invalidatesTags: ['Promotions']
        }),
        // Delete promotion (admin)
        deletePromotion: builder.mutation({
            query: (id) => ({
                url: `/promotions/${id}`,
                method: 'DELETE'
            }),
            invalidatesTags: ['Promotions']
        }),
        // Get promotion stats (admin)
        getPromotionStats: builder.query({
            query: (id) => `/promotions/${id}/stats`,
            providesTags: ['PromotionStats']
        })
    })
});

export const {
    useGetActivePromotionsQuery,
    useValidatePromotionMutation,
    useGetAllPromotionsQuery,
    useCreatePromotionMutation,
    useUpdatePromotionMutation,
    useDeletePromotionMutation,
    useGetPromotionStatsQuery
} = promotionApi;
