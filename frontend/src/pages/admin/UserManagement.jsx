import { useState, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useGetUsersQuery, useToggleUserStatusMutation } from '../../api/adminApi';
import Loader from '../../components/ui/Loader';
import { FiSearch, FiMoreVertical, FiCheck, FiX, FiFilter, FiChevronDown, FiX as FiClose } from 'react-icons/fi';
import toast from 'react-hot-toast';

const UserManagement = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const [activeTab, setActiveTab] = useState('customer');
    const [page, setPage] = useState(1);
    const [searchTerm, setSearchTerm] = useState(() => searchParams.get('search') || '');
    const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('search') || '');
    const [showFilters, setShowFilters] = useState(false);
    const [statusFilter, setStatusFilter] = useState('');
    const [dateRange, setDateRange] = useState({ from: '', to: '' });
    const filterRef = useRef(null);

    // Sync URL search param with local state
    useEffect(() => {
        const urlSearch = searchParams.get('search');
        if (urlSearch && urlSearch !== searchTerm) {
            setSearchTerm(urlSearch);
            setDebouncedSearch(urlSearch);
        }
    }, [searchParams]);

    // Debounce search
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchTerm);
            setPage(1);
            // Update URL params
            if (searchTerm) {
                setSearchParams({ search: searchTerm });
            } else {
                setSearchParams({});
            }
        }, 500);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    // Close filter dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (filterRef.current && !filterRef.current.contains(event.target)) {
                setShowFilters(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const { data: usersData, isLoading, refetch } = useGetUsersQuery({ 
        role: activeTab, 
        page, 
        limit: 12,
        ...(debouncedSearch && { search: debouncedSearch }),
        ...(statusFilter && { status: statusFilter })
    });
    const [toggleStatus, { isLoading: isToggling }] = useToggleUserStatusMutation();

    const clearFilters = () => {
        setStatusFilter('');
        setDateRange({ from: '', to: '' });
    };

    const hasActiveFilters = statusFilter || dateRange.from || dateRange.to;

    const handleToggleStatus = async (id, currentStatus) => {
        const newStatus = currentStatus === 'active' ? 'suspended' : 'active';
        try {
            await toggleStatus({ id, status: newStatus }).unwrap();
            toast.success(`User successfully ${newStatus}`);
        } catch (err) {
            toast.error(err?.data?.error || 'Failed to update status');
        }
    };

    if (isLoading) return <Loader fullScreen={false} />;

    const users = usersData?.data || [];
    const pagination = usersData?.pagination || {};

    const tabs = [
        { id: 'customer', label: 'Customers' },
        { id: 'restaurant', label: 'Restaurants' },
        { id: 'rider', label: 'Riders' }
    ];

    return (
        <div className="max-w-7xl !mx-auto !space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center !gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight">User Management</h1>
                    <p className="text-gray-500 !mt-1">Monitor, suspend, or activate platform accounts.</p>
                </div>
                
                {/* Filter Dropdown */}
                <div className="relative" ref={filterRef}>
                    <button 
                        onClick={() => setShowFilters(!showFilters)}
                        className={`bg-white !border text-gray-700 font-semibold !px-4 !py-2 rounded-lg flex items-center !gap-2 hover:bg-gray-50 transition-colors ${
                            hasActiveFilters ? '!border-primary bg-primary/5' : '!border-gray-200'
                        }`}
                    >
                        <FiFilter />
                        Filters
                        {hasActiveFilters && (
                            <span className="bg-primary text-white text-xs font-bold !px-1.5 !py-0.5 rounded-full min-w-[20px]">
                                {[statusFilter, dateRange.from, dateRange.to].filter(Boolean).length}
                            </span>
                        )}
                        <FiChevronDown className={`transition-transform ${showFilters ? 'rotate-180' : ''}`} />
                    </button>
                    
                    {/* Filter Dropdown Panel */}
                    {showFilters && (
                        <div className="absolute !right-0 !top-full !mt-2 w-72 bg-white rounded-xl shadow-xl !border !border-gray-100 !p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                            <div className="flex justify-between items-center !mb-4">
                                <h3 className="font-bold text-gray-900">Filters</h3>
                                {hasActiveFilters && (
                                    <button 
                                        onClick={clearFilters}
                                        className="text-xs text-primary font-semibold hover:underline"
                                    >
                                        Clear all
                                    </button>
                                )}
                            </div>
                            
                            {/* Status Filter */}
                            <div className="!mb-4">
                                <label className="block text-xs font-bold text-gray-600 !mb-2 uppercase tracking-wider">Status</label>
                                <select 
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="w-full !px-3 !py-2 !border !border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                >
                                    <option value="">All Statuses</option>
                                    <option value="active">Active</option>
                                    <option value="suspended">Suspended</option>
                                    <option value="pending">Pending</option>
                                </select>
                            </div>
                            
                            {/* Date Range */}
                            <div className="!mb-4">
                                <label className="block text-xs font-bold text-gray-600 !mb-2 uppercase tracking-wider">Joined Date Range</label>
                                <div className="flex !gap-2">
                                    <input 
                                        type="date"
                                        value={dateRange.from}
                                        onChange={(e) => setDateRange(prev => ({ ...prev, from: e.target.value }))}
                                        placeholder="From"
                                        className="flex-1 !px-2 !py-2 !border !border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                    />
                                    <input 
                                        type="date"
                                        value={dateRange.to}
                                        onChange={(e) => setDateRange(prev => ({ ...prev, to: e.target.value }))}
                                        placeholder="To"
                                        className="flex-1 !px-2 !py-2 !border !border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                    />
                                </div>
                            </div>
                            
                            {/* Apply Button */}
                            <button 
                                onClick={() => {
                                    setShowFilters(false);
                                    refetch();
                                }}
                                className="w-full bg-primary text-white font-bold !py-2 rounded-lg hover:bg-primary/90 transition-colors"
                            >
                                Apply Filters
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Tabs & Search */}
            <div className="bg-white rounded-xl shadow-sm !border !border-gray-100 !p-2 flex flex-col sm:flex-row justify-between !gap-4">
                <div className="flex !gap-1 !p-1 bg-gray-50 rounded-lg w-fit">
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => { setActiveTab(tab.id); setPage(1); }}
                            className={`!px-4 !py-1.5 rounded-md text-sm font-bold transition-colors ${
                                activeTab === tab.id ? 'bg-white text-gray-900 shadow-sm border border-gray-200/50' : 'text-gray-500 hover:text-gray-700'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="relative flex-1 max-w-md">
                    <FiSearch className="absolute !left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by name, email, phone..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full !pl-10 !pr-4 !py-2.5 bg-gray-50 !border !border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all placeholder:text-gray-400"
                    />
                    {searchTerm && (
                        <button 
                            onClick={() => setSearchTerm('')}
                            className="absolute !right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        >
                            <FiClose size={14} />
                        </button>
                    )}
                </div>
            </div>

            {/* Grid Wrapper */}
            <div className="bg-white rounded-xl shadow-sm !border !border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 !border-b !border-gray-100 text-xs uppercase tracking-wider text-slate-500 font-bold">
                                <th className="!p-4 pl-6">Identifier</th>
                                <th className="!p-4">Contact</th>
                                <th className="!p-4">Role</th>
                                <th className="!p-4">Status</th>
                                <th className="!p-4">Joined Date</th>
                                <th className="!p-4 !pr-6 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {users.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="!p-8 text-center text-gray-500 font-medium">
                                        No {activeTab}s found matching query.
                                    </td>
                                </tr>
                            ) : (
                                users.map((u) => (
                                    <tr key={u._id} className="hover:bg-gray-50/50 transition-colors">
                                        <td className="!p-4 !pl-6">
                                            <div className="flex items-center gap-3">
                                                <div className="!w-9 !h-9 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-600 border border-slate-200">
                                                    {u.name.charAt(0).toUpperCase()}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900">{u.name}</p>
                                                    <p className="text-xs font-mono text-gray-500">#{u._id.substring(u._id.length - 6)}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="!p-4">
                                            <p className="font-semibold text-gray-700 text-sm">{u.email}</p>
                                            <p className="text-gray-500 text-xs">{u.phone}</p>
                                        </td>
                                        <td className="!p-4">
                                            <span className="bg-gray-100 text-gray-600 !px-2.5 !py-1 !rounded text-xs font-bold uppercase tracking-wider">
                                                {u.role}
                                            </span>
                                        </td>
                                        <td className="!p-4">
                                            <span className={`!px-2.5 !py-1 rounded text-xs font-bold uppercase tracking-wider border flex items-center !gap-1.5 w-max ${u.status === 'active' ? 'bg-green-50 text-green-700 border-green-200' :
                                                    u.status === 'pending' ? 'bg-orange-50 text-orange-700 !border-orange-200' :
                                                        'bg-red-50 text-red-700 border-red-200'
                                                }`}>
                                                {u.status === 'active' ? <span className="!w-1.5 !h-1.5 bg-green-500 rounded-full"></span> : null}
                                                {u.status}
                                            </span>
                                        </td>
                                        <td className="!p-4 text-sm text-gray-600 font-medium">
                                            {new Date(u.createdAt).toLocaleDateString()}
                                        </td>
                                        <td className="!p-4 !pr-6 text-right">
                                            <div className="flex justify-end !gap-2">
                                                <button
                                                    disabled={isToggling}
                                                    onClick={() => handleToggleStatus(u._id, u.status)}
                                                    className={`!p-1.5 rounded-lg border transition-colors ${u.status === 'active'
                                                            ? 'bg-red-50 border-red-100 text-red-600 hover:bg-red-100 tooltip-trigger'
                                                            : 'bg-green-50 border-green-100 text-green-600 hover:bg-green-100'
                                                        }`}
                                                    title={u.status === 'active' ? 'Suspend User' : 'Activate User'}
                                                >
                                                    {u.status === 'active' ? <FiX size={16} /> : <FiCheck size={16} />}
                                                </button>
                                                
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {pagination.pages > 1 && (
                    <div className="!p-4 border-t border-gray-100 flex justify-between items-center bg-gray-50/50">
                        <p className="text-sm font-medium text-gray-500">Showing page {pagination.page} of {pagination.pages}</p>
                        <div className="flex gap-2">
                            <button
                                disabled={page === 1}
                                onClick={() => setPage(p => p - 1)}
                                className="!px-3 !py-1.5 text-sm font-bold bg-white !border !border-gray-200 rounded shadow-sm disabled:opacity-50"
                            >Prev</button>
                            <button
                                disabled={page === pagination.pages}
                                onClick={() => setPage(p => p + 1)}
                                className="!px-3 !py-1.5 text-sm font-bold bg-white border border-gray-200 rounded shadow-sm disabled:opacity-50"
                            >Next</button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default UserManagement;
