import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

export const restaurantOnboardingApi = createApi({
    reducerPath: 'restaurantOnboardingApi',
    baseQuery: fetchBaseQuery({
        baseUrl: '/api',
        prepareHeaders: (headers, { getState }) => {
            const token = getState().auth?.token;
            if (token) {
                headers.set('Authorization', `Bearer ${token}`);
            }
            return headers;
        }
    }),
    tagTypes: ['RestaurantApplication', 'PendingApplications'],
    endpoints: (builder) => ({
        // Create new application
        createApplication: builder.mutation({
            query: () => ({
                url: '/restaurant-application',
                method: 'POST'
            }),
            invalidatesTags: ['RestaurantApplication']
        }),

        // Get current application
        getCurrentApplication: builder.query({
            query: () => '/restaurant-application/current',
            providesTags: ['RestaurantApplication']
        }),

        // Get application status
        getApplicationStatus: builder.query({
            query: () => '/restaurant-application/status',
            providesTags: ['RestaurantApplication']
        }),

        // Save Step 1
        saveStep1: builder.mutation({
            query: (data) => ({
                url: '/restaurant-application/step1',
                method: 'PUT',
                body: data
            }),
            invalidatesTags: ['RestaurantApplication']
        }),

        // Upload document
        uploadDocument: builder.mutation({
            query: (formData) => ({
                url: '/restaurant-application/upload-document',
                method: 'POST',
                body: formData
            })
        }),

        // Save Step 2
        saveStep2: builder.mutation({
            query: (data) => ({
                url: '/restaurant-application/step2',
                method: 'PUT',
                body: data
            }),
            invalidatesTags: ['RestaurantApplication']
        }),

        // Save Step 3
        saveStep3: builder.mutation({
            query: (data) => ({
                url: '/restaurant-application/step3',
                method: 'PUT',
                body: data
            }),
            invalidatesTags: ['RestaurantApplication']
        }),

        // Save Step 4
        saveStep4: builder.mutation({
            query: (data) => ({
                url: '/restaurant-application/step4',
                method: 'PUT',
                body: data
            }),
            invalidatesTags: ['RestaurantApplication']
        }),

        // Submit application
        submitApplication: builder.mutation({
            query: () => ({
                url: '/restaurant-application/submit',
                method: 'POST'
            }),
            invalidatesTags: ['RestaurantApplication']
        }),

        // Resubmit after rejection
        resubmitApplication: builder.mutation({
            query: () => ({
                url: '/restaurant-application/resubmit',
                method: 'POST'
            }),
            invalidatesTags: ['RestaurantApplication']
        }),

        // ============ ADMIN ENDPOINTS ============

        // Get pending applications (admin)
        getPendingApplications: builder.query({
            query: ({ status, page = 1, limit = 20 }) => ({
                url: '/restaurant-application/admin',
                params: { status, page, limit }
            }),
            providesTags: ['PendingApplications']
        }),

        // Get application details (admin)
        getApplicationDetails: builder.query({
            query: (id) => `/restaurant-application/admin/${id}`,
            providesTags: (_, __, id) => [{ type: 'RestaurantApplication', id }]
        }),

        // Start review (admin)
        startReview: builder.mutation({
            query: (id) => ({
                url: `/restaurant-application/admin/${id}/review`,
                method: 'PUT'
            }),
            invalidatesTags: ['PendingApplications']
        }),

        // Approve application (admin)
        approveApplication: builder.mutation({
            query: ({ id, notes, commissionOverride }) => ({
                url: `/restaurant-application/admin/${id}/approve`,
                method: 'PUT',
                body: { notes, commissionOverride }
            }),
            invalidatesTags: ['PendingApplications']
        }),

        // Reject application (admin)
        rejectApplication: builder.mutation({
            query: ({ id, reason, documentFeedback }) => ({
                url: `/restaurant-application/admin/${id}/reject`,
                method: 'PUT',
                body: { reason, documentFeedback }
            }),
            invalidatesTags: ['PendingApplications']
        }),

        // Request document clarification (admin)
        requestDocumentClarification: builder.mutation({
            query: ({ id, document, message }) => ({
                url: `/restaurant-application/admin/${id}/request-document`,
                method: 'POST',
                body: { document, message }
            }),
            invalidatesTags: (_, __, { id }) => [{ type: 'RestaurantApplication', id }]
        })
    })
});

export const {
    useCreateApplicationMutation,
    useGetCurrentApplicationQuery,
    useGetApplicationStatusQuery,
    useSaveStep1Mutation,
    useUploadDocumentMutation,
    useSaveStep2Mutation,
    useSaveStep3Mutation,
    useSaveStep4Mutation,
    useSubmitApplicationMutation,
    useResubmitApplicationMutation,
    // Admin hooks
    useGetPendingApplicationsQuery,
    useGetApplicationDetailsQuery,
    useStartReviewMutation,
    useApproveApplicationMutation,
    useRejectApplicationMutation,
    useRequestDocumentClarificationMutation
} = restaurantOnboardingApi;
