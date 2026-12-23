import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaSearch } from 'react-icons/fa';
import { UserService } from '../utils/api';
import { getTheme } from '../utils/theme';
import Modal from '../components/Modal';

const ITEMS_PER_PAGE = 10;

const TYPE_FILTERS = [
    { value: 'all', label: 'All' },
    { value: 'permit', label: 'Permits' },
    { value: 'metered', label: 'Metered' },
    { value: 'refund', label: 'Refunds' },
];

const SORT_OPTIONS = [
    { value: 'desc', label: 'Newest' },
    { value: 'asc', label: 'Oldest' },
];

// Format currency
const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(amount);
};

const isRefundBill = (bill) => bill.type === 'refund' || bill.description.includes('Refund');

const Billing = ({ darkMode, isAuthenticated }) => {
    const navigate = useNavigate();
    const t = getTheme(darkMode);

    // Redirect if not authenticated
    useEffect(() => {
        if (!isAuthenticated) {
            navigate('/');
        }
    }, [isAuthenticated, navigate]);

    // State management
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('all');
    const [sortDirection, setSortDirection] = useState('desc'); // 'asc' or 'desc'
    const [dateRange, setDateRange] = useState({ start: '', end: '' });
    const [showFilters, setShowFilters] = useState(false);
    const [selectedBill, setSelectedBill] = useState(null);
    const [showReceiptModal, setShowReceiptModal] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [billingHistory, setBillingHistory] = useState([]);
    const [expandedId, setExpandedId] = useState(null);
    const [downloadingId, setDownloadingId] = useState(null);
    const [downloadError, setDownloadError] = useState(null);
    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = ITEMS_PER_PAGE;

    // Defined outside useEffect so the Refresh button can call it too
    const fetchBillingHistory = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await UserService.getBillingHistory();
            console.log('Billing history response:', response);

            if (response.success && response.data.billingHistory) {
                // Apply client-side calculations for pricing adjustments
                const processedBillingHistory = response.data.billingHistory.map(item => {
                    let processedItem = { ...item };

                    // Determine the display status
                    if (item.description && item.description.includes('Refund')) {
                        // Items that are refunds should always show "Refunded"
                        processedItem.displayStatus = 'Refunded';
                    } else if (item._id && item._id.toString().includes('_refund')) {
                        // Items with ID containing "_refund" are refund transactions
                        processedItem.displayStatus = 'Refunded';
                    } else {
                        // Original purchases should show as "Paid"
                        processedItem.displayStatus = 'Paid';
                    }

                    // For reservation items, apply time-based pricing rules
                    if (item.type === 'reservation' && item.rawData) {
                        const { isMetered, startTime, endTime, hourlyRate } = item.rawData;

                        if (isMetered) {
                            // Calculate adjusted price based on time constraints (7am-7pm on weekdays)
                            const start = new Date(startTime);
                            const end = new Date(endTime);

                            // Check if it's a weekend (0 = Sunday, 6 = Saturday)
                            const isWeekend = start.getDay() === 0 || start.getDay() === 6;

                            if (isWeekend) {
                                // Free on weekends
                                processedItem.adjustedAmount = 0;
                                processedItem.priceInfo = "Free (weekend parking)";
                            } else {
                                // Calculate billable hours (only between 7am and 7pm)
                                const startHour = start.getHours() + (start.getMinutes() / 60);
                                const endHour = end.getHours() + (end.getMinutes() / 60);

                                // Billable window is 7am to 7pm (7.0 to 19.0 in decimal hours)
                                const billableStart = Math.max(startHour, 7.0);
                                const billableEnd = Math.min(endHour, 19.0);
                                const billableHours = Math.max(0, billableEnd - billableStart);

                                // Calculate adjusted price
                                const adjustedAmount = billableHours * (hourlyRate || 2.50);
                                processedItem.adjustedAmount = adjustedAmount;

                                if (adjustedAmount < item.amount) {
                                    processedItem.priceInfo = `Adjusted for time-based pricing (${billableHours.toFixed(1)} billable hours)`;
                                }
                            }
                        }
                    }

                    // For refund entries with rawData, apply time-based pricing adjustments
                    if (item.type === 'refund' && item.rawData) {
                        const { isMetered, startTime, endTime, hourlyRate } = item.rawData;

                        if (isMetered) {
                            // Calculate adjusted refund amount based on time constraints (7am-7pm on weekdays)
                            const start = new Date(startTime);
                            const end = new Date(endTime);

                            // Check if it's a weekend (0 = Sunday, 6 = Saturday)
                            const isWeekend = start.getDay() === 0 || start.getDay() === 6;

                            if (isWeekend) {
                                // Free on weekends, so refund should be $0
                                processedItem.adjustedAmount = 0;
                                processedItem.priceInfo = "No refund needed (weekend parking is free)";
                            } else {
                                // Calculate billable hours (only between 7am and 7pm)
                                const startHour = start.getHours() + (start.getMinutes() / 60);
                                const endHour = end.getHours() + (end.getMinutes() / 60);

                                // Billable window is 7am to 7pm (7.0 to 19.0 in decimal hours)
                                const billableStart = Math.max(startHour, 7.0);
                                const billableEnd = Math.min(endHour, 19.0);
                                const billableHours = Math.max(0, billableEnd - billableStart);

                                // Calculate adjusted refund amount (negative value for refunds)
                                const adjustedAmount = -1 * billableHours * (hourlyRate || 2.50);
                                processedItem.adjustedAmount = adjustedAmount;

                                if (Math.abs(adjustedAmount) < Math.abs(item.amount)) {
                                    processedItem.priceInfo = `Adjusted refund for time-based pricing (${billableHours.toFixed(1)} billable hours)`;
                                }
                            }
                        }
                    }

                    // Format for display
                    return {
                        id: item._id,
                        type: item.type,
                        date: new Date(item.date).toISOString().split('T')[0], // Format as YYYY-MM-DD
                        description: item.description || '',
                        amount: item.amount,
                        adjustedAmount: processedItem.adjustedAmount,
                        formattedAmount: formatCurrency(processedItem.adjustedAmount !== undefined ?
                            processedItem.adjustedAmount : item.amount),
                        status: item.status,
                        displayStatus: processedItem.displayStatus,
                        priceInfo: processedItem.priceInfo,
                        details: `${item.description} - Purchased on ${new Date(item.date).toLocaleDateString()}`,
                        receiptNumber: `REC-${new Date(item.date).getFullYear()}-${item._id?.substr(-4)}`,
                        rawData: item.rawData
                    };
                });

                setBillingHistory(processedBillingHistory);
            } else {
                throw new Error(response.error || 'Failed to fetch billing history');
            }
        } catch (error) {
            console.error('Error fetching billing history:', error);
            setError(error.message || 'An unexpected error occurred');
            // Set empty array to avoid undefined errors
            setBillingHistory([]);
        } finally {
            setLoading(false);
        }
    }, []);

    // Fetch billing history from backend on component mount
    useEffect(() => {
        fetchBillingHistory();
    }, [fetchBillingHistory]);

    // Go back to the first page whenever the filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, filterType, sortDirection, dateRange]);

    // Filter and sort billing history
    const filteredBillingHistory = useMemo(() => {
        return billingHistory
            .filter(bill => {
                // Apply search term filter
                const searchLower = searchTerm.toLowerCase();
                const matchesSearch =
                    bill.description.toLowerCase().includes(searchLower) ||
                    String(bill.amount ?? '').includes(searchLower) ||
                    bill.date.includes(searchLower) ||
                    (bill.status && bill.status.toLowerCase().includes(searchLower));

                // Apply type filter
                let matchesType = true;
                if (filterType !== 'all') {
                    if (filterType === 'permit') {
                        // Match direct permit type or description contains "Permit" but not "Refund"
                        matchesType = (bill.type === 'permit' ||
                            (bill.description.includes('Permit') && !bill.description.includes('Refund')));
                    } else if (filterType === 'refund') {
                        // Match refund type or description contains "Refund" or status is "refunded"
                        matchesType = (bill.type === 'refund' || bill.description.includes('Refund') || bill.status?.toLowerCase() === 'refunded');
                    } else if (filterType === 'metered') {
                        // Match metered type or description contains "Metered" or "Parking"
                        // Also include refunds of metered lots by checking for "Refund" and "Parking" together
                        matchesType = bill.type === 'metered' ||
                            bill.description.toLowerCase().includes('metered') ||
                            (bill.description.toLowerCase().includes('parking') && !bill.description.includes('Permit')) ||
                            (bill.description.includes('Refund') && bill.description.includes('Reservation') && !bill.description.includes('Permit'));
                    }
                }

                // Apply date range filter
                let matchesDateRange = true;
                if (dateRange.start || dateRange.end) {
                    const billDate = new Date(bill.date);

                    if (dateRange.start) {
                        const startDate = new Date(dateRange.start);
                        matchesDateRange = billDate >= startDate;
                    }

                    if (dateRange.end && matchesDateRange) {
                        const endDate = new Date(dateRange.end);
                        // Set to end of day for inclusive date range
                        endDate.setHours(23, 59, 59, 999);
                        matchesDateRange = billDate <= endDate;
                    }
                }

                return matchesSearch && matchesType && matchesDateRange;
            })
            .sort((a, b) => {
                // Sort by date
                const dateA = new Date(a.date);
                const dateB = new Date(b.date);
                return sortDirection === 'asc' ? dateA - dateB : dateB - dateA;
            });
    }, [billingHistory, searchTerm, filterType, sortDirection, dateRange]);

    // Calculate pagination
    const totalPages = Math.ceil(filteredBillingHistory.length / itemsPerPage);
    const paginatedBillingHistory = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage;
        return filteredBillingHistory.slice(startIndex, startIndex + itemsPerPage);
    }, [filteredBillingHistory, currentPage, itemsPerPage]);

    // Handle page changes
    const handlePageChange = (newPage) => {
        // Ensure the page is within valid range
        if (newPage < 1) newPage = 1;
        if (newPage > totalPages) newPage = totalPages;
        setCurrentPage(newPage);
    };

    // Whether a bill belongs to a permit switch (and so can show related transactions)
    const hasPermitSwitchRelations = (bill) =>
        bill.description.includes('Permit Switch') ||
        (bill.description.includes('Permit') &&
            billingHistory.some(b => b.description.includes('Refund') &&
                b.description.includes('Permit Switch')));

    // Find related permit switch transactions for grouping
    const findRelatedPermitSwitchTransactions = (bill) => {
        // Only look for related transactions if this is a permit switch transaction
        if (!hasPermitSwitchRelations(bill)) {
            return [];
        }

        // For permit switch transactions, find related transactions within a reasonable time frame (48 hours)
        const billDate = new Date(bill.date);
        const timeWindow = 48 * 60 * 60 * 1000; // 48 hours in milliseconds

        return billingHistory.filter(transaction => {
            if (transaction.id === bill.id) return false; // Skip the current transaction

            const transactionDate = new Date(transaction.date);
            const timeDiff = Math.abs(transactionDate - billDate);

            // Check if within time window
            if (timeDiff > timeWindow) return false;

            // Check if related to permits or contains "Permit Switch"
            return transaction.description.includes('Permit') ||
                transaction.description.includes('Permit Switch');
        });
    };

    // View receipt details
    const handleViewReceipt = (bill) => {
        setDownloadError(null);
        setSelectedBill(bill);
        setShowReceiptModal(true);
    };

    const closeReceiptModal = useCallback(() => setShowReceiptModal(false), []);

    // Handle receipt download
    const handleDownloadReceipt = async (bill) => {
        setDownloadError(null);
        setDownloadingId(bill.id);
        try {
            const result = await UserService.downloadReceiptPDF(bill.id);
            if (!result.success) {
                console.error('Error downloading receipt:', result.error);
                setDownloadError(result.error || 'Failed to download receipt');
            }
        } catch (error) {
            console.error('Error downloading receipt:', error);
            setDownloadError('Failed to download receipt');
        } finally {
            setDownloadingId(null);
        }
    };

    const resetFilters = () => {
        setFilterType('all');
        setDateRange({ start: '', end: '' });
        setSearchTerm('');
    };

    const segmented = (options, value, onChange, label) => (
        <div role="group" aria-label={label} className={`inline-flex rounded-md border p-0.5 ${t.border} ${t.surface}`}>
            {options.map(option => {
                const selected = value === option.value;
                return (
                    <button
                        key={option.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onChange(option.value)}
                        className={`rounded px-3 py-1 text-sm font-medium ${selected
                            ? (darkMode ? 'bg-gray-100 text-gray-900' : 'bg-gray-900 text-white')
                            : `${t.body} ${darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-100'}`}`}
                    >
                        {option.label}
                    </button>
                );
            })}
        </div>
    );

    // Amount, plus the original charge when the displayed amount was adjusted
    const amountCell = (bill) => (
        <>
            <span className={`font-medium tabular-nums ${t.heading}`}>{bill.formattedAmount}</span>
            {bill.adjustedAmount !== undefined && bill.adjustedAmount !== bill.amount && (
                <span className={`block text-xs line-through tabular-nums ${t.muted}`}>
                    {formatCurrency(bill.amount)}
                </span>
            )}
        </>
    );

    const sectionState = () => {
        if (loading) return <p className={`rounded-md border px-4 py-4 text-sm ${t.border} ${t.surface} ${t.muted}`}>Loading…</p>;
        if (error) return <p className={`rounded-md border px-4 py-4 text-sm text-red-600 ${t.border} ${t.surface}`} role="alert">{error}</p>;
        if (filteredBillingHistory.length === 0) {
            return (
                <p className={`rounded-md border px-4 py-4 text-sm ${t.border} ${t.surface} ${t.muted}`}>
                    {billingHistory.length === 0 ? 'No payments yet.' : 'No billing records match your filters.'}
                </p>
            );
        }
        return null;
    };

    const th = `px-4 py-2.5 text-xs font-medium ${t.muted}`;
    const pageStart = Math.min((currentPage - 1) * itemsPerPage + 1, filteredBillingHistory.length);
    const pageEnd = Math.min(currentPage * itemsPerPage, filteredBillingHistory.length);
    const filtersActive = filterType !== 'all' || dateRange.start || dateRange.end || searchTerm;

    return (
        <div className={`min-h-screen ${t.page}`}>
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
                <button
                    type="button"
                    onClick={() => navigate('/dashboard')}
                    className={`mb-3 text-sm hover:underline ${t.muted}`}
                >
                    ← Dashboard
                </button>

                <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
                    <div className="min-w-0">
                        <h1 className={`text-2xl md:text-3xl font-semibold tracking-tight ${t.heading}`}>Billing</h1>
                        <p className={`mt-1 ${t.body}`}>Payments, refunds, and receipts for your permits and reservations.</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => fetchBillingHistory()}
                        disabled={loading}
                        className={t.btn.secondary}
                    >
                        Refresh
                    </button>
                </header>

                {/* Search and filter controls */}
                <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
                    <div className="relative min-w-0 lg:w-72">
                        <label htmlFor="billing-search" className="sr-only">Search billing history</label>
                        <FaSearch className={`pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 ${t.muted}`} aria-hidden="true" />
                        <input
                            id="billing-search"
                            type="search"
                            placeholder="Search billing history"
                            className={`${t.input} pl-9`}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        {segmented(TYPE_FILTERS, filterType, setFilterType, 'Transaction type')}
                        {segmented(SORT_OPTIONS, sortDirection, setSortDirection, 'Sort order')}
                        <button
                            type="button"
                            onClick={() => setShowFilters(!showFilters)}
                            aria-expanded={showFilters}
                            aria-controls="billing-date-filters"
                            className={t.action}
                        >
                            {showFilters ? 'Hide date range' : 'Date range'}
                        </button>
                        {filtersActive && (
                            <button type="button" onClick={resetFilters} className={t.link}>
                                Reset filters
                            </button>
                        )}
                    </div>
                </div>

                {/* Date range filters */}
                {showFilters && (
                    <div id="billing-date-filters" className={`mb-4 grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-md border px-4 py-4 sm:max-w-md ${t.border} ${t.surface}`}>
                        <div className="min-w-0">
                            <label htmlFor="billing-from" className={t.label}>From</label>
                            <input
                                id="billing-from"
                                type="date"
                                value={dateRange.start}
                                onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                                className={t.input}
                            />
                        </div>
                        <div className="min-w-0">
                            <label htmlFor="billing-to" className={t.label}>To</label>
                            <input
                                id="billing-to"
                                type="date"
                                value={dateRange.end}
                                onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                                className={t.input}
                            />
                        </div>
                    </div>
                )}

                {downloadError && !showReceiptModal && (
                    <p className="mb-4 text-sm text-red-600" role="alert">{downloadError}</p>
                )}

                {/* Billing history */}
                {sectionState() || (
                    <div className={`rounded-md border ${t.border} ${t.surface}`}>
                        <div className="overflow-x-auto">
                            <table className="min-w-[640px] w-full text-sm">
                                <thead className={`border-b text-left ${t.border}`}>
                                    <tr>
                                        <th scope="col" className={th}>Date</th>
                                        <th scope="col" className={th}>Description</th>
                                        <th scope="col" className={`${th} text-right`}>Amount</th>
                                        <th scope="col" className={th}>Status</th>
                                        <th scope="col" className={`${th} text-right`}><span className="sr-only">Actions</span></th>
                                    </tr>
                                </thead>
                                <tbody className={`divide-y ${t.divide}`}>
                                    {paginatedBillingHistory.map((bill) => {
                                        const related = expandedId === bill.id ? findRelatedPermitSwitchTransactions(bill) : [];
                                        return (
                                            <React.Fragment key={bill.id}>
                                                <tr className={`align-top ${t.rowHover}`}>
                                                    <td className={`whitespace-nowrap px-4 py-3 tabular-nums ${t.body}`}>{bill.date}</td>
                                                    <td className="px-4 py-3">
                                                        <p className={`font-medium ${t.heading}`}>{bill.description}</p>
                                                        <p className={`text-xs ${t.muted}`}>
                                                            {[isRefundBill(bill) && 'Refund', bill.priceInfo, `ID ${bill.id}`].filter(Boolean).join(' · ')}
                                                        </p>
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-right">{amountCell(bill)}</td>
                                                    <td className={`whitespace-nowrap px-4 py-3 ${t.body}`}>{bill.displayStatus || bill.status}</td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-right">
                                                        <div className="flex justify-end gap-4">
                                                            {hasPermitSwitchRelations(bill) && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setExpandedId(expandedId === bill.id ? null : bill.id)}
                                                                    aria-expanded={expandedId === bill.id}
                                                                    className={t.action}
                                                                >
                                                                    {expandedId === bill.id ? 'Hide related' : 'Related'}
                                                                </button>
                                                            )}
                                                            <button type="button" onClick={() => handleViewReceipt(bill)} className={t.link}>
                                                                Receipt
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>

                                                {/* Related permit switch transactions */}
                                                {expandedId === bill.id && (
                                                    <tr>
                                                        <td colSpan="5" className={`px-4 py-3 ${darkMode ? 'bg-gray-900/40' : 'bg-gray-50'}`}>
                                                            <p className={`mb-2 text-xs font-medium ${t.muted}`}>Related permit switch transactions</p>
                                                            {related.length > 0 ? (
                                                                <ul className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                                                                    {related.map(relatedBill => (
                                                                        <li key={relatedBill.id} className="flex items-center justify-between gap-4 px-3 py-2">
                                                                            <div className="min-w-0">
                                                                                <p className={`truncate ${t.heading}`}>{relatedBill.description}</p>
                                                                                <p className={`text-xs tabular-nums ${t.muted}`}>{relatedBill.date}</p>
                                                                            </div>
                                                                            <div className="flex shrink-0 items-center gap-4">
                                                                                <span className={`font-medium tabular-nums ${t.heading}`}>{relatedBill.formattedAmount}</span>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handleViewReceipt(relatedBill)}
                                                                                    className={t.link}
                                                                                >
                                                                                    Receipt
                                                                                </button>
                                                                            </div>
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            ) : (
                                                                <p className={`text-sm ${t.muted}`}>No related transactions found.</p>
                                                            )}
                                                        </td>
                                                    </tr>
                                                )}
                                            </React.Fragment>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
                        <div className={`flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 ${t.border}`}>
                            <p className={`text-sm tabular-nums ${t.muted}`}>
                                {pageStart}–{pageEnd} of {filteredBillingHistory.length}
                            </p>
                            {totalPages > 1 && (
                                <div className="flex items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => handlePageChange(currentPage - 1)}
                                        disabled={currentPage === 1}
                                        className={`${t.btn.secondary} px-3 py-1`}
                                    >
                                        Previous
                                    </button>
                                    <span className={`text-sm tabular-nums ${t.body}`}>
                                        Page {currentPage} of {totalPages}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => handlePageChange(currentPage + 1)}
                                        disabled={currentPage === totalPages}
                                        className={`${t.btn.secondary} px-3 py-1`}
                                    >
                                        Next
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Receipt Modal */}
            {showReceiptModal && selectedBill && (
                <Modal
                    title="Receipt"
                    onClose={closeReceiptModal}
                    darkMode={darkMode}
                    footer={(
                        <>
                            <button type="button" className={t.btn.secondary} onClick={closeReceiptModal}>
                                Close
                            </button>
                            <button
                                type="button"
                                className={t.btn.primary}
                                onClick={() => handleDownloadReceipt(selectedBill)}
                                disabled={downloadingId === selectedBill.id}
                            >
                                {downloadingId === selectedBill.id ? 'Downloading…' : 'Download PDF'}
                            </button>
                        </>
                    )}
                >
                    <dl className="space-y-2 text-sm">
                        {[
                            ['Receipt number', <span className="tabular-nums">{selectedBill.receiptNumber}</span>],
                            ['Date', <span className="tabular-nums">{selectedBill.date}</span>],
                            [selectedBill.description.includes('Refund') ? 'Refund for' : 'Description', selectedBill.description],
                            ['Status', selectedBill.displayStatus || selectedBill.status],
                            ['Amount', amountCell(selectedBill)],
                        ].map(([label, value]) => (
                            <div key={label} className="flex justify-between gap-4">
                                <dt className={`shrink-0 ${t.muted}`}>{label}</dt>
                                <dd className={`min-w-0 text-right ${t.heading}`}>{value}</dd>
                            </div>
                        ))}
                    </dl>

                    {selectedBill.priceInfo && (
                        <p className={`mt-3 text-sm ${t.body}`}>{selectedBill.priceInfo}</p>
                    )}

                    {selectedBill.status === 'Refunded' && (
                        <p className={`mt-3 border-t pt-3 text-sm ${t.border} ${t.body}`}>This transaction is a refund.</p>
                    )}

                    {/* Special information for permit switch transactions */}
                    {selectedBill.description.includes('Permit Switch') && (
                        <div className={`mt-3 border-t pt-3 text-sm ${t.border}`}>
                            <p className={`font-medium ${t.heading}`}>Permit switch transaction</p>
                            <p className={`mt-1 ${t.body}`}>
                                This transaction is part of a permit switch. When switching permits,
                                you may see multiple related transactions including the initial purchase,
                                refund for the old permit, and purchase of the new permit.
                            </p>
                        </div>
                    )}

                    {downloadError && (
                        <p className="mt-3 text-sm text-red-600" role="alert">{downloadError}</p>
                    )}
                </Modal>
            )}
        </div>
    );
};

export default Billing;
