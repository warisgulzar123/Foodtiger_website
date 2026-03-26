import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import {
    FiHome,
    FiList,
    FiShoppingBag,
    FiBarChart2,
    FiStar,
    FiLogOut,
    FiSettings,
    FiMenu,
    FiX
} from 'react-icons/fi';
import { useState } from 'react';
import { logout } from '../../features/authSlice';
import { useToggleRestaurantStatusMutation, useGetDashboardStatsQuery } from '../../api/restaurantPortalApi';
import toast from 'react-hot-toast';

const RestaurantLayout = () => {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const { user } = useSelector((state) => state.auth);
    const dispatch = useDispatch();
    const navigate = useNavigate();

    const { data: statsData } = useGetDashboardStatsQuery();
    const [toggleStatus] = useToggleRestaurantStatusMutation();

    const handleLogout = () => {
        dispatch(logout());
        navigate('/login');
        toast.success('Logged out successfully');
    };

    const handleToggleStatus = async () => {
        try {
            const newStatus = !statsData?.data?.isOpen;
            await toggleStatus(newStatus).unwrap();
            toast.success(`Restaurant is now ${newStatus ? 'Open' : 'Closed'}`);
        } catch (err) {
            toast.error(err.data?.error || 'Failed to update status');
        }
    };

    const navLinks = [
        { to: '/restaurant/dashboard', icon: FiHome, label: 'Dashboard' },
        { to: '/restaurant/orders', icon: FiShoppingBag, label: 'Live Orders' },
        { to: '/restaurant/menu', icon: FiList, label: 'Menu Builder' },
        { to: '/restaurant/analytics', icon: FiBarChart2, label: 'Analytics' },
        { to: '/restaurant/reviews', icon: FiStar, label: 'Reviews' },
    ];

    const Sidebar = ({ mobile }) => (
        <div className={`flex flex-col h-full bg-white border-r border-gray-100 ${mobile ? 'w-64' : 'w-64 hidden lg:flex'}`}>
            <div className="p-6">
                <h2 className="text-2xl font-bold text-primary pb-1">FoodTiger</h2>
                <p className="text-xs text-gray-500 uppercase tracking-widest font-semibold mt-1">Partner Portal</p>
            </div>

            <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
                {navLinks.map((link) => (
                    <NavLink
                        key={link.to}
                        to={link.to}
                        onClick={() => mobile && setIsMobileMenuOpen(false)}
                        className={({ isActive }) =>
                            `flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium ${isActive
                                ? 'bg-primary/10 text-primary'
                                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                            }`
                        }
                    >
                        <link.icon className="text-lg" />
                        {link.label}
                    </NavLink>
                ))}
            </nav>

            <div className="p-4 border-t border-gray-100">
                <NavLink
                    to="/restaurant/settings"
                    className="flex items-center gap-3 px-4 py-3 rounded-xl text-gray-600 hover:bg-gray-50 font-medium transition-colors"
                >
                    <FiSettings className="text-lg" />
                    Settings
                </NavLink>
                <button
                    onClick={handleLogout}
                    className="flex items-center gap-3 px-4 py-3 rounded-xl text-red-600 hover:bg-red-50 font-medium transition-colors w-full mt-1"
                >
                    <FiLogOut className="text-lg" />
                    Logout
                </button>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-gray-50 flex">
            {/* Desktop Sidebar */}
            <Sidebar />

            {/* Mobile Sidebar Overlay */}
            {isMobileMenuOpen && (
                <div className="fixed inset-0 z-50 lg:hidden flex">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="fixed inset-0 bg-black/50"
                    />
                    <motion.div
                        initial={{ x: '-100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '-100%' }}
                        transition={{ type: 'tween', duration: 0.3 }}
                        className="relative z-50 h-full"
                    >
                        <Sidebar mobile />
                    </motion.div>
                </div>
            )}

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                {/* Top Header */}
                <header className="bg-white border-b border-gray-100 h-16 flex items-center justify-between px-4 sm:px-6 z-10">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => setIsMobileMenuOpen(true)}
                            className="lg:hidden p-2 -ml-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                        >
                            <FiMenu className="text-xl" />
                        </button>
                        <h1 className="text-lg font-bold text-gray-900 hidden sm:block">
                            Welcome, {user?.name}
                        </h1>
                    </div>

                    <div className="flex items-center gap-4">
                        {/* Online Toggle */}
                        <div className={`flex items-center gap-3 bg-gray-50 px-3 py-1.5 rounded-full border border-gray-200 shadow-sm ${!statsData?.data?.isApproved ? 'opacity-50 cursor-not-allowed' : ''}`}>
                            <div className="flex flex-col text-right hidden sm:block">
                                <span className="text-xs font-bold text-gray-900 leading-tight">Accepting Orders</span>
                            </div>
                            <button
                                onClick={handleToggleStatus}
                                disabled={!statsData?.data?.isApproved}
                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${statsData?.data?.isOpen ? 'bg-green-500' : 'bg-gray-300'} ${!statsData?.data?.isApproved ? 'cursor-not-allowed' : ''}`}
                            >
                                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${statsData?.data?.isOpen ? 'translate-x-6' : 'translate-x-1'}`} />
                            </button>
                        </div>

                        {/* Profile Avatar */}
                        <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold overflow-hidden border-2 border-primary/20 shrink-0">
                            {user?.avatar?.url ? (
                                <img
                                    src={user.avatar.url}
                                    alt="Profile"
                                    className="w-full h-full object-cover"
                                    onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
                                />
                            ) : null}
                            <span className={user?.avatar?.url ? 'hidden' : ''}>
                                {user?.name?.charAt(0).toUpperCase()}
                            </span>
                        </div>
                    </div>
                </header>

                {/* Pending Approval Banner */}
                {statsData?.data?.status === 'pending' && (
                    <div className="bg-orange-50 border-b border-orange-100 px-6 py-3 flex items-center justify-between">
                        <div className="flex items-center gap-3 text-orange-800">
                            <FiClock className="shrink-0" />
                            <p className="text-sm font-medium">Your application is currently being reviewed. Most features will be available once approved.</p>
                        </div>
                        <NavLink to="/restaurant/signup" className="text-xs font-bold bg-orange-200 text-orange-800 px-3 py-1 rounded-full uppercase tracking-wider hover:bg-orange-300 transition-colors">
                            View Progress
                        </NavLink>
                    </div>
                )}

                {/* Rejected Banner */}
                {statsData?.data?.status === 'rejected' && (
                    <div className="bg-red-50 border-b border-red-100 px-6 py-3 flex items-center justify-between">
                        <div className="flex items-center gap-3 text-red-800">
                            <FiX className="shrink-0" />
                            <p className="text-sm font-medium">Your application was not approved. Please check your email for details or update your documents.</p>
                        </div>
                        <NavLink to="/restaurant/signup" className="text-xs font-bold bg-red-200 text-red-800 px-3 py-1 rounded-full uppercase tracking-wider hover:bg-red-300 transition-colors">
                            Update Info
                        </NavLink>
                    </div>
                )}

                {/* Page Content */}
                <main className="flex-1 overflow-y-auto w-full no-scrollbar">
                    <div className="p-4 sm:p-6 max-w-7xl mx-auto w-full">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    );
};

export default RestaurantLayout;
