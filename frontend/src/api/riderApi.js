import { apiSlice } from './apiSlice';

export const riderApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        // Auth - OTP Login
        sendOTP: builder.mutation({
            query: (data) => ({
                url: '/rider/send-otp',
                method: 'POST',
                body: data, // { phone }
            }),
        }),
        verifyOTP: builder.mutation({
            query: (data) => ({
                url: '/rider/verify-otp',
                method: 'POST',
                body: data, // { phone, otp }
            }),
        }),
        resendOTP: builder.mutation({
            query: (data) => ({
                url: '/rider/resend-otp',
                method: 'POST',
                body: data, // { phone }
            }),
        }),
        registerRider: builder.mutation({
            query: (data) => ({
                url: '/rider/register',
                method: 'POST',
                body: data,
            }),
        }),

        // Multi-step Registration
        registerStep1: builder.mutation({
            query: (data) => ({
                url: '/rider/register/step1',
                method: 'POST',
                body: data, // { name, email, phone, password }
            }),
        }),
        verifyPhone: builder.mutation({
            query: (data) => ({
                url: '/rider/register/verify-phone',
                method: 'POST',
                body: data, // { otp }
            }),
        }),
        resendRegistrationOTP: builder.mutation({
            query: () => ({
                url: '/rider/register/resend-otp',
                method: 'POST',
            }),
        }),
        registerStep2: builder.mutation({
            query: (data) => ({
                url: '/rider/register/step2',
                method: 'POST',
                body: data, // FormData with documents
                formData: true,
            }),
        }),
        registerStep3: builder.mutation({
            query: (data) => ({
                url: '/rider/register/step3',
                method: 'POST',
                body: data, // { preferredMethod, accountTitle, accountNumber, etc. }
            }),
        }),
        getRegistrationProgress: builder.query({
            query: () => '/rider/register/progress',
        }),

        // Status & Tracking
        toggleRiderStatus: builder.mutation({
            query: (data) => ({
                url: '/rider/status',
                method: 'POST',
                body: data, // { isOnline, lat, lng }
            }),
            invalidatesTags: ['RiderStatus'],
        }),
        updateRiderLocation: builder.mutation({
            query: (data) => ({
                url: '/rider/location',
                method: 'POST',
                body: data, // { lat, lng, heading, orderId }
            }),
        }),
        getRiderStats: builder.query({
            query: () => '/rider/stats',
            providesTags: ['RiderStats'],
        }),

        // Rider Status (for dashboard)
        getRiderStatus: builder.query({
            query: () => '/rider/status',
            providesTags: ['RiderStatus'],
        }),

        // Orders
        getAvailableOrders: builder.query({
            query: (params) => ({
                url: '/rider/available-orders',
                method: 'GET',
                params, // { lat, lng, radius }
            }),
            providesTags: ['RiderOrders'],
        }),
        getActiveDelivery: builder.query({
            query: () => '/rider/active-delivery',
            providesTags: ['RiderOrders'],
        }),
        getDeliveryHistory: builder.query({
            query: (params) => ({
                url: '/rider/history',
                params, // { page, limit }
            }),
            providesTags: ['RiderHistory'],
        }),
        getRiderOrder: builder.query({
            query: (orderId) => `/rider/order/${orderId}`,
            providesTags: (_, __, id) => [{ type: 'RiderOrder', id }],
        }),
        acceptOrder: builder.mutation({
            query: (orderId) => ({
                url: `/rider/order/${orderId}/accept`,
                method: 'POST',
            }),
            invalidatesTags: ['RiderOrders', 'RiderEarnings', 'RiderStats'],
        }),
        rejectOrder: builder.mutation({
            query: (orderId) => ({
                url: `/rider/order/${orderId}/reject`,
                method: 'POST',
            }),
            invalidatesTags: ['RiderOrders'],
        }),
        updateOrderStatus: builder.mutation({
            query: ({ orderId, ...data }) => ({
                url: `/rider/order/${orderId}/status`,
                method: 'PUT',
                body: data,
            }),
            invalidatesTags: ['RiderOrders', 'RiderEarnings', 'RiderStats'],
        }),
        uploadProof: builder.mutation({
            query: ({ orderId, formData }) => ({
                url: `/rider/order/${orderId}/proof`,
                method: 'POST',
                body: formData,
                formData: true,
            }),
        }),

        // Profile & Account
        updateRiderProfile: builder.mutation({
            query: (data) => ({
                url: '/rider/update-profile',
                method: 'PUT',
                body: data,
            }),
            invalidatesTags: ['RiderEarnings', 'RiderProfile'],
        }),
        submitForReview: builder.mutation({
            query: () => ({
                url: '/rider/submit-for-review',
                method: 'POST',
            }),
            invalidatesTags: ['RiderProfile', 'RiderStatus'],
        }),
        getFullRiderProfile: builder.query({
            query: () => '/rider/full-profile',
            providesTags: ['RiderProfile'],
        }),
        updateFullRiderProfile: builder.mutation({
            query: (data) => ({
                url: '/rider/update-profile',
                method: 'PUT',
                body: data,
            }),
            invalidatesTags: ['RiderProfile'],
        }),
        uploadRiderDocs: builder.mutation({
            query: ({ docType, body }) => ({
                url: `/rider/documents/${docType}`,
                method: 'POST',
                body,
                formData: true,
            }),
            invalidatesTags: ['RiderProfile', 'RiderStatus'],
        }),

        // Earnings
        getRiderEarnings: builder.query({
            query: () => '/rider/earnings',
            providesTags: ['RiderEarnings'],
        }),

        // Find nearby riders (for restaurant/system)
        findNearbyRiders: builder.mutation({
            query: (data) => ({
                url: '/rider/find-nearby',
                method: 'POST',
                body: data, // { lat, lng, radius }
            }),
        }),
    }),
});

export const {
    useSendOTPMutation,
    useVerifyOTPMutation,
    useResendOTPMutation,
    useRegisterRiderMutation,
    useRegisterStep1Mutation,
    useVerifyPhoneMutation,
    useResendRegistrationOTPMutation,
    useRegisterStep2Mutation,
    useRegisterStep3Mutation,
    useGetRegistrationProgressQuery,
    useToggleRiderStatusMutation,
    useUpdateRiderLocationMutation,
    useGetRiderStatsQuery,
    useGetRiderStatusQuery,
    useGetAvailableOrdersQuery,
    useGetActiveDeliveryQuery,
    useGetDeliveryHistoryQuery,
    useGetRiderOrderQuery,
    useAcceptOrderMutation,
    useRejectOrderMutation,
    useUpdateOrderStatusMutation,
    useUploadProofMutation,
    useGetRiderEarningsQuery,
    useGetFullRiderProfileQuery,
    useUpdateFullRiderProfileMutation,
    useUpdateRiderProfileMutation,
    useUploadRiderDocsMutation,
    useFindNearbyRidersMutation,
    useSubmitForReviewMutation,
} = riderApi;
