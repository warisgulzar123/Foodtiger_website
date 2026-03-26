import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { FiHome, FiMapPin, FiDollarSign, FiUser, FiPower } from 'react-icons/fi';
import { useToggleRiderStatusMutation } from '../../api/riderApi';
import { logout } from '../../features/authSlice';
import RiderOrderNotification from '../../pages/rider/RiderOrderNotification';
import toast from 'react-hot-toast';

const RiderLayout = () => {
    const { user } = useSelector((state) => state.auth);
    // Optional: Read cached status from RTK or maintain local state
    const dispatch = useDispatch();
    const navigate = useNavigate();

    const handleLogout = () => {
        dispatch(logout());
        navigate('/login');
        toast.success('Logged out');
    };

    const navItems = [
        { to: '/rider/dashboard', icon: FiHome, label: 'Home' },
        { to: '/rider/orders', icon: FiMapPin, label: 'Map' },
        { to: '/rider/earnings', icon: FiDollarSign, label: 'Wallet' },
        { to: '/rider/profile', icon: FiUser, label: 'Profile' }
    ];

    return (
        <div className="flex flex-col min-h-screen bg-gray-50 pb-20 sm:pb-0">
            {/* Rider Order Notification Modal - Always listening for new orders */}
            <RiderOrderNotification />
            
            {/* Mobile Top Header */}
            <div className="bg-white border-b border-gray-100 px-4 py-3 sticky top-0 z-40 flex justify-between items-center sm:hidden shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold overflow-hidden">
                        {user?.avatar?.url ? (
                            <img
                                src={user.avatar.url}
                                alt="Profile"
                                className="w-full h-full object-cover"
                                onError={(e) => { 
                                    e.target.onerror = null;
                                    e.target.style.display = 'none';
                                    e.target.nextSibling.style.display = 'flex';
                                }}
                            />
                        ) : null}
                        <span 
                            className={`w-full h-full flex items-center justify-center bg-primary/20 text-primary font-bold ${user?.avatar?.url ? 'hidden' : ''}`}
                        >
                            {user?.name?.charAt(0) || 'R'}
                        </span>
                    </div>
                    <div>
                        <h1 className="font-bold text-gray-900 text-sm">{user?.name}</h1>
                        <span className="text-[10px] text-gray-500 uppercase font-bold tracking-wider">FoodTiger Rider</span>
                    </div>
                </div>
                <button onClick={handleLogout} className="p-2 text-gray-400 hover:text-red-500 transition-colors">
                    <FiPower size={18} />
                </button>
            </div>

            <div className="flex flex-1 sm:overflow-hidden h-full">
                {/* Desktop Sidebar (hidden on mobile, but exists for scale) */}
                <div className="hidden sm:flex flex-col w-64 bg-white border-r border-gray-100 p-4 sticky top-0 h-screen shrink-0">
                    <div className="px-4 py-6 border-b border-gray-100 mb-4 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold overflow-hidden">
                            {user?.avatar?.url ? (
                                <img
                                    src={user.avatar.url}
                                    alt="Profile"
                                    className="w-full h-full object-cover"
                                    onError={(e) => { 
                                        e.target.onerror = null;
                                        e.target.style.display = 'none';
                                        e.target.nextSibling.style.display = 'flex';
                                    }}
                                />
                            ) : null}
                            <span 
                                className={`w-full h-full flex items-center justify-center bg-primary/20 text-primary font-bold ${user?.avatar?.url ? 'hidden' : ''}`}
                            >
                                {user?.name?.charAt(0) || 'R'}
                            </span>
                        </div>
                        <div>
                            <h1 className="font-bold text-gray-900 leading-tight">{user?.name}</h1>
                            <span className="text-xs text-gray-500 uppercase font-bold tracking-wider">FoodTiger Rider</span>
                        </div>
                    </div>
                    <nav className="flex-1 space-y-2 relative">
                        {navItems.map((item) => (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                className={({ isActive }) =>
                                    `flex items-center gap-4 px-4 py-3.5 rounded-xl font-medium transition-all ${isActive
                                        ? 'bg-primary text-white shadow-md shadow-primary/20'
                                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                    }`
                                }
                            >
                                <item.icon size={20} />
                                {item.label}
                            </NavLink>
                        ))}
                    </nav>
                    <button onClick={handleLogout} className="mt-4 flex items-center gap-4 px-4 py-3.5 rounded-xl font-medium text-red-600 hover:bg-red-50 transition-colors">
                        <FiPower size={20} /> Logout
                    </button>
                </div>

                {/* Main Content Area */}
                <div className="flex-1 w-full max-w-md mx-auto sm:max-w-none bg-gray-50 flex flex-col relative sm:overflow-y-auto no-scrollbar pb-env(safe-area-inset-bottom)">
                    <Outlet />
                </div>
            </div>

            {/* Mobile Bottom Navigation Bar (PWA Style) */}
            <nav className="sm:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 flex justify-around items-center p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] z-50 shadow-[0_-4px_10px_rgba(0,0,0,0.02)]">
                {navItems.map((item) => (
                    <NavLink
                        key={item.to}
                        to={item.to}
                        className={({ isActive }) =>
                            `flex flex-col items-center justify-center w-16 h-12 rounded-lg transition-colors ${isActive ? 'text-primary font-bold' : 'text-gray-400 font-medium hover:text-gray-600'
                            }`
                        }
                    >
                        <item.icon size={20} className={({ isActive }) => isActive ? 'mb-0.5 animate-bounce-sm' : 'mb-0.5'} />
                        <span className="text-[10px] tracking-wide">{item.label}</span>
                    </NavLink>
                ))}
            </nav>
        </div>
    );
};

export default RiderLayout;
