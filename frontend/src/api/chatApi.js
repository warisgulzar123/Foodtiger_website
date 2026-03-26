import { apiSlice } from './apiSlice';

export const chatApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        // Get chat history for an order
        getChatHistory: builder.query({
            query: (orderId) => `/chat/${orderId}`,
            providesTags: (result, error, orderId) => [{ type: 'Chat', id: orderId }],
        }),

        // Send a message
        sendMessage: builder.mutation({
            query: ({ orderId, ...data }) => ({
                url: `/chat/${orderId}/message`,
                method: 'POST',
                body: data
            }),
            invalidatesTags: (result, error, { orderId }) => [{ type: 'Chat', id: orderId }],
        }),

        // Mark messages as read
        markAsRead: builder.mutation({
            query: (orderId) => ({
                url: `/chat/${orderId}/read`,
                method: 'PUT',
            }),
            invalidatesTags: (result, error, orderId) => [{ type: 'Chat', id: orderId }],
        }),

        // Send typing indicator
        sendTyping: builder.mutation({
            query: ({ orderId, isTyping }) => ({
                url: `/chat/${orderId}/typing`,
                method: 'POST',
                body: { isTyping }
            }),
        }),

        // Get unread message count
        getUnreadCount: builder.query({
            query: () => '/chat/unread-count',
            providesTags: ['Chat']
        }),

        // Get chat participants
        getChatParticipants: builder.query({
            query: (orderId) => `/chat/${orderId}/participants`,
            providesTags: (result, error, orderId) => [{ type: 'Chat', id: `${orderId}-participants` }],
        }),

        // Upload image for chat
        uploadChatImage: builder.mutation({
            query: ({ orderId, formData }) => ({
                url: `/chat/${orderId}/upload-image`,
                method: 'POST',
                body: formData,
                formData: true
            }),
        }),
    }),
});

export const {
    useGetChatHistoryQuery,
    useSendMessageMutation,
    useMarkAsReadMutation,
    useSendTypingMutation,
    useGetUnreadCountQuery,
    useGetChatParticipantsQuery,
    useUploadChatImageMutation,
} = chatApi;
