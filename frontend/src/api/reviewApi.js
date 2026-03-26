import { apiSlice } from './apiSlice';

export const reviewApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        // Get reviews for a restaurant
        getRestaurantReviews: builder.query({
            query: ({ restaurantId, page = 1, limit = 10 }) => ({
                url: `/reviews/restaurant/${restaurantId}`,
                params: { page, limit }
            }),
            providesTags: ['Reviews']
        }),
        // Create a review
        createReview: builder.mutation({
            query: (data) => ({
                url: '/reviews',
                method: 'POST',
                body: data
            }),
            invalidatesTags: ['Reviews', 'Order']
        }),
        // Respond to review (restaurant)
        respondToReview: builder.mutation({
            query: ({ reviewId, comment }) => ({
                url: `/reviews/${reviewId}/respond`,
                method: 'POST',
                body: { comment }
            }),
            invalidatesTags: ['Reviews']
        }),
        // Get my reviews
        getMyReviews: builder.query({
            query: () => '/reviews/my-reviews',
            providesTags: ['Reviews']
        }),
        // Delete review
        deleteReview: builder.mutation({
            query: (reviewId) => ({
                url: `/reviews/${reviewId}`,
                method: 'DELETE'
            }),
            invalidatesTags: ['Reviews']
        })
    })
});

export const {
    useGetRestaurantReviewsQuery,
    useCreateReviewMutation,
    useRespondToReviewMutation,
    useGetMyReviewsQuery,
    useDeleteReviewMutation
} = reviewApi;
