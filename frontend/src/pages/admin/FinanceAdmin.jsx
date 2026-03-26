import { useState, useMemo } from 'react';
import { useGetFinanceOverviewQuery, useGetFinanceWaitlistQuery, useProcessPayoutsMutation } from '../../api/adminApi';
import Loader from '../../components/ui/Loader';
import { FiDollarSign, FiArrowUpRight, FiArrowDownRight, FiDownload, FiCheckCircle, FiTrendingUp, FiUsers, FiTruck, FiRefreshCw } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';

const FinanceAdmin = () => {
    const { data: overData, isLoading: isOverLoading, refetch: refetchOverview } = useGetFinanceOverviewQuery();
    const { data: waitData, isLoading: isWaitLoading, refetch: refetchWaitlist } = useGetFinanceWaitlistQuery();
    const [processPayouts, { isLoading: isProcessing }] = useProcessPayoutsMutation();
    const [activeTab, setActiveTab] = useState('all');

    // Group payouts by entity name and calculate totals
    const { groupedPayouts, totalGroupedAmount, entityBreakdown } = useMemo(() => {
        const payouts = waitData?.data || [];
        
        // Group by entity name
        const grouped = payouts.reduce((acc, payout) => {
            const key = payout.entityName;
            if (!acc[key]) {
                acc[key] = {
                    entityName: payout.entityName,
                    entityType: payout.entityType,
                    bankInfo: payout.bankInfo,
                    amount: 0,
                    count: 0,
                    ids: []
                };
            }
            acc[key].amount += payout.amount || 0;
            acc[key].count += payout.orderCount || 1;  // Use orderCount from backend
            acc[key].ids.push(payout._id);
            return acc;
        }, {});

        const groupedArray = Object.values(grouped).sort((a, b) => b.amount - a.amount);
        const total = groupedArray.reduce((sum, g) => sum + g.amount, 0);
        
        // Use summary from backend if available, otherwise calculate
        const summary = waitData?.summary || {};
        const breakdown = {
            restaurant: summary.totalRestaurantAmount || payouts.filter(p => p.entityType === 'restaurant').reduce((sum, p) => sum + (p.amount || 0), 0),
            rider: summary.totalRiderAmount || payouts.filter(p => p.entityType === 'rider').reduce((sum, p) => sum + (p.amount || 0), 0)
        };

        return { groupedPayouts: groupedArray, totalGroupedAmount: total, entityBreakdown: breakdown };
    }, [waitData]);

    const handleBulkProcess = async () => {
        if (!groupedPayouts.length) return toast.error('No pending payouts found.');

        const allIds = groupedPayouts.flatMap(g => g.ids);
        try {
            await processPayouts(allIds).unwrap();
            toast.success(`Successfully dispatched ${allIds.length} electronic transfers.`);
            refetchWaitlist();
            refetchOverview();
        } catch (err) {
            toast.error(err?.data?.error || 'Failed to process payouts');
        }
    };

    const handleExportCSV = () => {
        if (!groupedPayouts.length) {
            toast.error('No data to export');
            return;
        }

        // Create CSV content
        const headers = ['Beneficiary Entity', 'Type', 'Routing Info', 'Count', 'Clearing Amount (Rs.)'];
        const rows = groupedPayouts.map(p => [
            p.entityName,
            p.entityType,
            p.bankInfo,
            p.count,
            p.amount.toFixed(2)
        ]);

        // Add total row
        rows.push(['', '', '', 'TOTAL', totalGroupedAmount.toFixed(2)]);

        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
        ].join('\n');

        // Create and download file
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `payouts_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        toast.success('CSV exported successfully');
    };

    const handleRefresh = () => {
        refetchOverview();
        refetchWaitlist();
        toast.success('Data refreshed');
    };

    if (isOverLoading || isWaitLoading) return <Loader fullScreen={false} />;

    const overview = overData?.data || {};

    // Filter by tab
    const filteredPayouts = activeTab === 'all' 
        ? groupedPayouts 
        : groupedPayouts.filter(p => p.entityType === activeTab);

    // Stats cards data
    const stats = [
        {
            label: 'Gross Volume (GMV)',
            value: `Rs. ${(overview.totalGross || 0).toLocaleString()}`,
            icon: FiTrendingUp,
            color: 'text-green-500',
            bgColor: 'bg-green-500/10',
            trend: '+12.5%',
            trendUp: true
        },
        {
            label: 'Platform Revenue',
            value: `Rs. ${Math.floor(overview.totalPlatformNet || 0).toLocaleString()}`,
            icon: FiDollarSign,
            color: 'text-primary',
            bgColor: 'bg-primary/10',
            trend: '+8.2%',
            trendUp: true
        },
        {
            label: 'Vendor Payouts',
            value: `Rs. ${Math.floor(entityBreakdown.restaurant).toLocaleString()}`,
            icon: FiUsers,
            color: 'text-blue-500',
            bgColor: 'bg-blue-500/10',
            subtitle: `${groupedPayouts.filter(p => p.entityType === 'restaurant').length} vendors`
        },
        {
            label: 'Rider Payouts',
            value: `Rs. ${Math.floor(entityBreakdown.rider).toLocaleString()}`,
            icon: FiTruck,
            color: 'text-orange-500',
            bgColor: 'bg-orange-500/10',
            subtitle: `${groupedPayouts.filter(p => p.entityType === 'rider').length} riders`
        }
    ];

    return (
        <div className="max-w-7xl !mx-auto !space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center !gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Finance & Payouts</h1>
                    <p className="text-gray-500 !mt-1">Manage platform finances and vendor payouts</p>
                </div>
                <div className="flex !gap-2">
                    <button 
                        onClick={handleRefresh}
                        className="bg-white !border !border-gray-200 font-medium !px-4 !py-2 rounded-lg flex items-center !gap-2 hover:bg-gray-50 text-gray-700 shadow-sm transition-all"
                    >
                        <FiRefreshCw className="text-gray-500" /> Refresh
                    </button>
                    <button 
                        onClick={handleExportCSV}
                        className="bg-primary text-white font-bold !px-4 !py-2 rounded-lg flex items-center !gap-2 hover:bg-primary/90 shadow-sm transition-all"
                    >
                        <FiDownload /> Export CSV
                    </button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 !gap-4">
                {stats.map((stat, idx) => (
                    <motion.div
                        key={idx}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.1 }}
                        className="bg-white rounded-xl !border !border-gray-100 !p-5 shadow-sm hover:shadow-md transition-shadow"
                    >
                        <div className="flex items-start justify-between">
                            <div className={`!p-2 rounded-lg ${stat.bgColor}`}>
                                <stat.icon className={stat.color} size={20} />
                            </div>
                            {stat.trend && (
                                <span className={`text-xs font-bold ${stat.trendUp ? 'text-green-500' : 'text-red-500'}`}>
                                    {stat.trend}
                                </span>
                            )}
                        </div>
                        <p className="text-gray-500 text-sm !mt-3">{stat.label}</p>
                        <p className="text-xl font-bold text-gray-900 !mt-1">{stat.value}</p>
                        {stat.subtitle && (
                            <p className="text-xs text-gray-400 !mt-1">{stat.subtitle}</p>
                        )}
                    </motion.div>
                ))}
            </div>

            {/* Total Payout Card */}
            <div className="bg-gradient-to-r from-slate-900 to-slate-800 rounded-xl !p-6 text-white shadow-lg">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center !gap-4">
                    <div>
                        <div className="flex items-center !gap-2 text-orange-400 text-sm font-bold uppercase tracking-wider !mb-2">
                            <FiArrowDownRight /> Total Payouts Pending
                        </div>
                        <p className="text-4xl font-black">Rs. {totalGroupedAmount.toLocaleString()}</p>
                        <p className="text-slate-400 !mt-1 text-sm">
                            {groupedPayouts.length} beneficiaries • {groupedPayouts.reduce((sum, p) => sum + p.count, 0)} pending transactions
                        </p>
                    </div>
                    <button
                        onClick={handleBulkProcess}
                        disabled={isProcessing || groupedPayouts.length === 0}
                        className="bg-green-500 hover:bg-green-600 transition-colors text-white font-bold !px-6 !py-3 rounded-lg shadow-lg flex items-center !gap-2 disabled:bg-gray-500 disabled:cursor-not-allowed"
                    >
                        {isProcessing ? (
                            <>
                                <span className="animate-spin">⏳</span> Processing...
                            </>
                        ) : (
                            <>
                                <FiCheckCircle /> Execute All Transfers
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* Payout Table */}
            <div className="bg-white rounded-xl shadow-sm !border !border-gray-100 overflow-hidden">
                <div className="!p-5 border-b border-gray-100 flex flex-col sm:flex-row !justify-between !items-start !sm:items-center !gap-4 bg-gray-50/50">
                    <h2 className="font-bold text-gray-900 text-lg">Payout Queue</h2>
                    <div className="flex !gap-2">
                        {['all', 'restaurant', 'rider'].map(tab => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={`!px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                                    activeTab === tab 
                                        ? 'bg-primary text-white' 
                                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                            >
                                {tab === 'all' ? 'All' : tab === 'restaurant' ? 'Vendors' : 'Riders'}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="bg-slate-50 border-b border-gray-100">
                                <th className="text-left !p-4 pl-6 text-xs font-bold text-gray-500 uppercase tracking-wider">Beneficiary</th>
                                <th className="text-left !p-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Type</th>
                                <th className="text-left !p-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Bank Account</th>
                                <th className="text-center !p-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Orders</th>
                                <th className="text-right !p-4 pr-6 text-xs font-bold text-gray-500 uppercase tracking-wider">Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filteredPayouts.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="!p-12 text-center">
                                        <div className="text-gray-400">
                                            <FiDollarSign size={32} className="mx-auto !mb-2 opacity-50" />
                                            <p className="font-medium">No pending payouts</p>
                                            <p className="text-sm !mt-1">All caught up!</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filteredPayouts.map((payout, idx) => (
                                    <motion.tr
                                        key={`${payout.entityName}-${idx}`}
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: idx * 0.03 }}
                                        className="hover:bg-gray-50/80 transition-colors group"
                                    >
                                        <td className="!p-4 !pl-6">
                                            <div className="flex items-center !gap-3">
                                                <div className={`!w-10 !h-10 rounded-full flex items-center justify-center font-bold text-white ${
                                                    payout.entityType === 'restaurant' ? 'bg-blue-500' : 'bg-orange-500'
                                                }`}>
                                                    {payout.entityName.charAt(0)}
                                                </div>
                                                <span className="font-bold text-gray-900">{payout.entityName}</span>
                                            </div>
                                        </td>
                                        <td className="!p-4">
                                            <span className={`!px-2.5 !py-1 rounded-full text-xs font-bold ${
                                                payout.entityType === 'restaurant' 
                                                    ? 'bg-blue-100 text-blue-700' 
                                                    : 'bg-orange-100 text-orange-700'
                                            }`}>
                                                {payout.entityType === 'restaurant' ? 'Vendor' : 'Rider'}
                                            </span>
                                        </td>
                                        <td className="!p-4 font-mono text-sm text-gray-500">{payout.bankInfo}</td>
                                        <td className="!p-4 text-center">
                                            <span className="bg-gray-100 !px-2 !py-1 rounded text-xs font-bold text-gray-600">
                                                {payout.count}
                                            </span>
                                        </td>
                                        <td className="!p-4 !pr-6 text-right">
                                            <span className="font-bold text-gray-900 text-base">
                                                Rs. {payout.amount.toLocaleString()}
                                            </span>
                                        </td>
                                    </motion.tr>
                                ))
                            )}
                        </tbody>
                        
                        {/* Total Footer */}
                        {filteredPayouts.length > 0 && (
                            <tfoot className="bg-slate-50 !border-t-2 border-gray-200">
                                <tr>
                                    <td colSpan="4" className="!p-4 !pl-6 font-bold text-gray-600">
                                        Total ({filteredPayouts.length} beneficiaries)
                                    </td>
                                    <td className="!p-4 !pr-6 text-right font-black text-gray-900 text-lg">
                                        Rs. {filteredPayouts.reduce((sum, p) => sum + p.amount, 0).toLocaleString()}
                                    </td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>
        </div>
    );
};

export default FinanceAdmin;
