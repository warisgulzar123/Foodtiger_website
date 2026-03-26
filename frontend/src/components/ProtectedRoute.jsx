import { useSelector } from 'react-redux';
import { Navigate, useLocation } from 'react-router-dom';
import { useGetRiderStatusQuery } from '../api/riderApi';
import Loader from './ui/Loader';

const ProtectedRoute = ({ children, roles = [], allowPending = false, requireActive = false }) => {
    const { isAuthenticated, user } = useSelector((state) => state.auth);
    const location = useLocation();

    // Fetch rider status if user is a rider
    const { data: riderStatusData, isLoading: isStatusLoading } = useGetRiderStatusQuery(undefined, {
        skip: !isAuthenticated || user?.role !== 'rider'
    });

    if (!isAuthenticated) {
        // Redirect to appropriate login page based on attempted route
        if (location.pathname.startsWith('/rider')) {
            return <Navigate to="/rider/login" state={{ from: location }} replace />;
        }
        if (location.pathname.startsWith('/restaurant')) {
            return <Navigate to="/login" state={{ from: location }} replace />;
        }
        if (location.pathname.startsWith('/admin')) {
            return <Navigate to="/login" state={{ from: location }} replace />;
        }
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (roles.length > 0 && !roles.includes(user?.role)) {
        // Redirect to appropriate dashboard based on role
        const roleRedirects = {
            admin: '/admin/dashboard',
            restaurant: '/restaurant/dashboard',
            rider: '/rider/dashboard',
            customer: '/',
        };
        return <Navigate to={roleRedirects[user?.role] || '/'} replace />;
    }

    // Handle rider status checks
    if (user?.role === 'rider') {
        if (isStatusLoading) {
            return <Loader fullScreen />;
        }

        const riderStatus = riderStatusData?.data?.status;

        // If requireActive is true, only allow active riders
        if (requireActive && riderStatus !== 'active') {
            const statusRedirects = {
                pending: '/rider/complete-profile',
                pending_verification: '/rider/waiting-for-approval',
                rejected: '/rider/rejected',
                suspended: '/rider/suspended',
            };
            return <Navigate to={statusRedirects[riderStatus] || '/rider/login'} replace />;
        }

        // If allowPending is true, allow all riders regardless of status
        // This is for complete-profile and waiting-for-approval pages
        if (!allowPending && riderStatus !== 'active') {
            // For regular protected routes, redirect non-active riders
            const statusRedirects = {
                pending: '/rider/complete-profile',
                pending_verification: '/rider/waiting-for-approval',
                rejected: '/rider/rejected',
                suspended: '/rider/suspended',
            };
            return <Navigate to={statusRedirects[riderStatus] || '/rider/login'} replace />;
        }
    }

    return children;
};

export default ProtectedRoute;
