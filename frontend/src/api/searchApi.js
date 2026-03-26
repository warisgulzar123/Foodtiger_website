import { apiSlice } from './apiSlice';

export const searchApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        // Search restaurants and menu items
        search: builder.query({
            query: ({ q, lat, lng, radius, cuisine, minRating, sort }) => ({
                url: '/search',
                params: { q, lat, lng, radius, cuisine, minRating, sort }
            }),
        }),
        // Get search suggestions
        getSearchSuggestions: builder.query({
            query: (q) => ({
                url: '/search/suggestions',
                params: { q }
            }),
        }),
        // Get popular searches
        getPopularSearches: builder.query({
            query: () => '/search/popular'
        })
    })
});

export const {
    useLazySearchQuery,
    useLazyGetSearchSuggestionsQuery,
    useGetPopularSearchesQuery
} = searchApi;
