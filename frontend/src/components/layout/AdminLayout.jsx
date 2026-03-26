import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { logout } from '../../features/authSlice';
import { FiHome, FiUsers, FiShoppingBag, FiTruck, FiList, FiDollarSign, FiLayout, FiLogOut, FiMenu, FiBell, FiSearch, FiX } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useState, useEffect } from 'react';

const AdminLayout = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const [globalSearch, setGlobalSearch] = useState('');

    const handleLogout = () => {
        dispatch(logout());
        navigate('/login');
        toast.success('Admin logged out successfully');
    };

    // Handle global search - navigate to appropriate page
    const handleGlobalSearch = (e) => {
        e.preventDefault();
        if (!globalSearch.trim()) return;

        const searchQuery = globalSearch.trim();
        
        // Determine where to search based on current page or default to orders
        const currentPath = location.pathname;
        
        if (currentPath.includes('/users')) {
            // Already on users page, just update URL params
            navigate(`/admin/users?search=${encodeURIComponent(searchQuery)}`);
        } else if (currentPath.includes('/orders')) {
            // Already on orders page
            navigate(`/admin/orders?search=${encodeURIComponent(searchQuery)}`);
        } else if (currentPath.includes('/restaurants')) {
            navigate(`/admin/restaurants?search=${encodeURIComponent(searchQuery)}`);
        } else if (currentPath.includes('/riders')) {
            navigate(`/admin/riders?search=${encodeURIComponent(searchQuery)}`);
        } else {
            // Default to orders search
            navigate(`/admin/orders?search=${encodeURIComponent(searchQuery)}`);
        }
        
        setGlobalSearch('');
    };

    // Clear search
    const clearSearch = () => {
        setGlobalSearch('');
    };

    const navItems = [
        { to: '/admin/dashboard', icon: FiHome, label: 'Overview' },
        { to: '/admin/users', icon: FiUsers, label: 'Users' },
        { to: '/admin/restaurants', icon: FiShoppingBag, label: 'Restaurants' },
        { to: '/admin/restaurants/verified', icon: FiShoppingBag, label: '↳ Verified Restaurants' },
        { to: '/admin/riders', icon: FiTruck, label: 'Riders' },
        { to: '/admin/riders/verified', icon: FiTruck, label: '↳ Verified Riders' },
        { to: '/admin/orders', icon: FiList, label: 'Orders' },
        { to: '/admin/finance', icon: FiDollarSign, label: 'Finance & Payouts' },
        { to: '/admin/content', icon: FiLayout, label: 'Content CMS' }
    ];

    return (
        <div className="flex h-screen bg-gray-50 overflow-hidden font-sans">
            {/* Desktop Sidebar */}
            <aside className="!w-64 bg-slate-900 text-white flex flex-col transition-all duration-300 z-20 shrink-0 hidden md:flex">
                <div className="!h-16 flex items-center !px-6 border-b border-white/10 shrink-0">
                    <span className="text-xl font-black tracking-tight text-white flex items-center !gap-2">
                        <span className="text-primary">Food</span>Tiger <span className="text-xs bg-primary/20 text-primary border border-primary/30 !px-2 !py-0.5 rounded uppercase tracking-wider !ml-1">Admin</span>
                    </span>
                </div>

                <div className="flex-1 overflow-y-auto !py-6 !px-4 no-scrollbar space-y-1">
                    <p className="!px-2 text-xs font-bold text-slate-500 uppercase tracking-widest !mb-4">Command Center</p>
                    {navItems.map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            className={({ isActive }) =>
                                `flex items-center !gap-3 !px-3 !py-2.5 rounded-lg font-medium transition-colors ${isActive
                                    ? 'bg-primary text-white shadow-md shadow-primary/20'
                                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                                }`
                            }
                        >
                            <item.icon size={18} />
                            {item.label}
                        </NavLink>
                    ))}
                </div>

                <div className="!p-4 !border-t !border-white/10 shrink-0">
                    <button
                        onClick={handleLogout}
                        className="flex items-center !gap-3 !px-3 !py-2.5 w-full rounded-lg font-medium text-slate-400 hover:bg-red-500/10 hover:text-red-400 transition-colors"
                    >
                        <FiLogOut size={18} />
                        Sign Out
                    </button>
                </div>
            </aside>

            {/* Main Content Pane */}
            <div className="flex-1 flex flex-col relative min-w-0">
                {/* Topbar */}
                <header className="!h-16 bg-white border-b border-gray-200 flex items-center justify-between !px-4 !sm:px-6 shrink-0 z-10 transition-shadow">
                    <div className="flex items-center !gap-4 flex-1">
                        <button className="md:hidden !p-2 text-gray-500 hover:bg-gray-100 rounded-lg">
                            <FiMenu size={20} />
                        </button>

                        {/* Global Search */}
                        <form onSubmit={handleGlobalSearch} className="hidden sm:flex items-center bg-gray-100 !px-3 !py-2 rounded-lg w-full !max-w-sm border !border-transparent focus-within:border-primary/50 focus-within:bg-white focus-within:ring-2 focus-within:ring-primary/10 transition-all">
                            <FiSearch className="text-gray-400 !mr-2 shrink-0" />
                            <input 
                                type="text" 
                                placeholder="Search orders, users, ID..." 
                                value={globalSearch}
                                onChange={(e) => setGlobalSearch(e.target.value)}
                                className="bg-transparent !border-none outline-none w-full text-sm text-gray-700 placeholder:text-gray-400" 
                            />
                            {globalSearch && (
                                <button type="button" onClick={clearSearch} className="text-gray-400 hover:text-gray-600">
                                    <FiX size={14} />
                                </button>
                            )}
                        </form>
                    </div>

                    <div className="flex items-center !gap-3 !sm:gap-4 shrink-0">
                        <button className="relative !p-2 text-gray-500 hover:bg-gray-100 rounded-full transition-colors">
                            <FiBell size={20} />
                            <span className="absolute !top-1.5 !right-2 !w-2 !h-2 bg-red-500 rounded-full border-2 !border-white"></span>
                        </button>
                        <div className="!h-8 w-px bg-gray-200 hidden sm:block"></div>
                        <div className="flex items-center gap-3">
                            <div className="hidden sm:block text-right">
                                <p className="text-sm font-bold text-gray-900 leading-tight">Super Admin</p>
                                <p className="text-xs text-green-600 font-medium">Online</p>
                            </div>
                            <div className="!w-9 !h-9 rounded-full bg-slate-900 !border-2 !border-white shadow-sm flex items-center justify-center text-white font-bold select-none">
                                SA
                            </div>
                        </div>
                    </div>
                </header>

                {/* Scrolling Dashboard Content */}
                <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50/50 !p-4 !sm:p-6 !lg:p-8 relative">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default AdminLayout;
