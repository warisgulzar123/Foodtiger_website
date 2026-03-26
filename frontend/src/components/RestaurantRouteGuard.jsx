import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useGetRestaurantApprovalStatusQuery } from '../api/restaurantPortalApi';
import Loader from './ui/Loader';

const RestaurantRouteGuard = ({ children }) => {
    const { user } = useSelector((state) => state.auth);
    const { data, isLoading } = useGetRestaurantApprovalStatusQuery();

    if (isLoading) return <Loader />;

    // Not logged in or not restaurant role
    if (!user || user.role !== 'restaurant') {
        return <Navigate to="/login" replace />;
    }

    const status = data?.data?.status || user.status;
    const onboardingCompleted = data?.data?.onboardingCompleted ?? false;

    // If draft or onboarding not complete, redirect to signup wizard
    if (status === 'draft' || !onboardingCompleted) {
        return <Navigate to="/restaurant/signup" replace />;
    }

    // If pending (submitted for review), redirect to waiting page
    if (status === 'pending') {
        return <Navigate to="/restaurant/waiting-for-approval" replace />;
    }

    // If rejected, redirect to rejection page
    if (status === 'rejected') {
        return <Navigate to="/restaurant/waiting-for-approval" replace />;
    }

    // If suspended, redirect to waiting page with message
    if (status === 'suspended') {
        return <Navigate to="/restaurant/waiting-for-approval" replace />;
    }

    // If approved/active, allow access
    if (status === 'approved' || status === 'active') {
        return children;
    }

    // Default fallback - redirect to waiting
    return <Navigate to="/restaurant/waiting-for-approval" replace />;
};

export default RestaurantRouteGuard;
