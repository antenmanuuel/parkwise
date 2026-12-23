import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ReservationService } from "../utils/api";
import { getTheme } from "../utils/theme";
import { lotCode } from "../utils/lots";
import Modal from "../components/Modal";

const PAGE_SIZE = 10;

const STATUS_OPTIONS = [
    { value: "all", label: "All" },
    { value: "completed", label: "Completed" },
    { value: "cancelled", label: "Cancelled" },
];

const PastReservations = ({ darkMode, isAuthenticated }) => {
    const navigate = useNavigate();
    const t = getTheme(darkMode);
    const [searchTerm, setSearchTerm] = useState("");
    const [filterStatus, setFilterStatus] = useState("all");
    const [filterDateRange, setFilterDateRange] = useState("all");
    const [sortBy, setSortBy] = useState("date-desc");
    const [selectedReservation, setSelectedReservation] = useState(null);
    const [showDetailsModal, setShowDetailsModal] = useState(false);
    const [showFilters, setShowFilters] = useState(false);
    const [dateRange, setDateRange] = useState({ start: '', end: '' });
    const [reservations, setReservations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [page, setPage] = useState(1);

    // Set up debounced search
    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearch(searchTerm);
        }, 500);

        return () => {
            clearTimeout(handler);
        };
    }, [searchTerm]);

    // Fetch reservations with current filters
    const fetchReservations = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            // Only use showPastOnly for server-side filtering
            // We'll filter by status on the client side
            const queryParams = { showPastOnly: true };

            // Search term (server-side filtering)
            if (debouncedSearch.trim()) {
                queryParams.search = debouncedSearch.trim();
            }

            // Date filters - explicit date range from inputs
            if (dateRange.start && dateRange.end) {
                queryParams.startDate = dateRange.start;
                queryParams.endDate = dateRange.end;
            }
            // Quick date range filters
            else if (filterDateRange !== "all") {
                const today = new Date();
                let startDate;

                // Convert quick date filters to actual dates
                if (filterDateRange === "last-week") {
                    startDate = new Date();
                    startDate.setDate(today.getDate() - 7);
                } else if (filterDateRange === "last-month") {
                    startDate = new Date();
                    startDate.setMonth(today.getMonth() - 1);
                } else if (filterDateRange === "last-year") {
                    startDate = new Date();
                    startDate.setFullYear(today.getFullYear() - 1);
                }

                if (startDate) {
                    queryParams.startDate = startDate.toISOString().split('T')[0]; // Format as YYYY-MM-DD
                    queryParams.endDate = today.toISOString().split('T')[0];
                }
            }

            const response = await ReservationService.getUserReservations(queryParams);

            if (response.success) {
                // Check different possible data structures
                const reservationsData = response.data?.data?.reservations || response.data?.reservations || [];

                if (Array.isArray(reservationsData) && reservationsData.length > 0) {
                    // Transform API data to match the component's expected format
                    const formattedReservations = reservationsData.map(reservation => {
                        const rawStatus = reservation.status || '';
                        const vehicle = reservation.vehicleInfo;
                        return {
                            id: reservation.reservationId || reservation._id,
                            lotName: reservation.lotId?.name || 'Unknown Lot',
                            permitType: reservation.permitType || '',
                            startTime: reservation.startTime,
                            endTime: reservation.endTime,
                            totalCost: reservation.totalPrice || 0,
                            // Convert status from database format to UI format - capitalize first letter
                            status: rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1),
                            rawStatus, // Keep the original status for filtering
                            paymentStatus: reservation.paymentStatus || '',
                            isFree: Boolean(reservation.isFreeReservation),
                            freeReason: reservation.freeReason || '',
                            usedExistingPermit: Boolean(reservation.usedExistingPermit),
                            receiptUrl: reservation.stripeReceiptUrl || '',
                            vehicle: vehicle && typeof vehicle === 'object'
                                ? [vehicle.make, vehicle.model].filter(Boolean).join(' ') + (vehicle.plateNumber ? ` (${vehicle.plateNumber})` : '')
                                : '',
                            createdAt: reservation.createdAt || null,
                            cancelReason: reservation.cancelReason || reservation.cancellationReason || '',
                            refundAmount: reservation.refundInfo?.amount
                        };
                    });

                    setReservations(formattedReservations);
                } else {
                    setReservations([]);
                }
            } else {
                throw new Error(response.error || 'Failed to fetch reservations');
            }
        } catch (error) {
            console.error('Error fetching past reservations:', error);
            setError(error.message || 'An unexpected error occurred while fetching reservations');
        } finally {
            setLoading(false);
        }
    }, [debouncedSearch, dateRange.start, dateRange.end, filterDateRange]);

    // Fetch on mount and whenever the search or date filters change (fetchReservations is rebuilt then)
    useEffect(() => {
        if (!isAuthenticated) {
            navigate("/login", { state: { from: '/past-reservations' } });
            return;
        }

        fetchReservations();
    }, [isAuthenticated, navigate, fetchReservations]);

    // Back to the first page whenever the visible set changes
    useEffect(() => {
        setPage(1);
    }, [filterStatus, sortBy, reservations]);

    // No need to refetch when filter status changes since we filter client-side now
    const handleSortChange = (e) => {
        setSortBy(e.target.value);
    };

    // Filter reservations by status
    const filteredReservations = useMemo(() => {
        return filterStatus === "all"
            ? reservations
            : reservations.filter(res => res.rawStatus.toLowerCase() === filterStatus.toLowerCase());
    }, [reservations, filterStatus]);

    // Then sort the filtered reservations
    const sortedReservations = useMemo(() => {
        return [...filteredReservations].sort((a, b) => {
            if (sortBy === "date-desc") {
                return new Date(b.startTime) - new Date(a.startTime);
            } else if (sortBy === "date-asc") {
                return new Date(a.startTime) - new Date(b.startTime);
            } else if (sortBy === "cost-desc") {
                return b.totalCost - a.totalCost;
            } else if (sortBy === "cost-asc") {
                return a.totalCost - b.totalCost;
            }
            return 0;
        });
    }, [filteredReservations, sortBy]);

    const totalPages = Math.max(1, Math.ceil(sortedReservations.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const pageReservations = sortedReservations.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

    const formatDateTime = (dateString) => {
        const options = {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        };
        return new Date(dateString).toLocaleString('en-US', options);
    };

    const formatTime = (dateString) => new Date(dateString).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

    const calculateDuration = (start, end) => {
        const startTime = new Date(start);
        const endTime = new Date(end);
        const durationMs = endTime - startTime;
        const hours = Math.floor(durationMs / (1000 * 60 * 60));
        const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
        return `${hours}h ${minutes}m`;
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
        }).format(amount);
    };

    // How the reservation was paid for, from the fields the server actually stores
    const paymentLabel = (reservation) => {
        if (reservation.isFree) return reservation.freeReason ? `Free (${reservation.freeReason})` : 'Free';
        if (reservation.usedExistingPermit) return 'Covered by permit';
        if (reservation.paymentStatus) return reservation.paymentStatus.charAt(0).toUpperCase() + reservation.paymentStatus.slice(1);
        return '—';
    };

    const handleViewDetails = (reservation) => {
        setSelectedReservation(reservation);
        setShowDetailsModal(true);
    };

    const closeDetails = useCallback(() => setShowDetailsModal(false), []);

    const handleQuickRangeChange = (e) => {
        setFilterDateRange(e.target.value);
        setDateRange({ start: '', end: '' }); // Clear custom date range when using preset
    };

    const handleCustomDateChange = (field) => (e) => {
        setDateRange(prev => ({ ...prev, [field]: e.target.value }));
        if (e.target.value) {
            setFilterDateRange('all'); // Clear preset when using custom range
        }
    };

    const boxState = (text, isError = false) => (
        <p
            className={`rounded-md border px-4 py-4 text-sm ${t.border} ${t.surface} ${isError ? 'text-red-600' : t.muted}`}
            role={isError ? 'alert' : undefined}
        >
            {text}
        </p>
    );

    const selectClass = `rounded-md border px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-sbu/40 ${darkMode
        ? 'bg-gray-900 text-white border-gray-600 [color-scheme:dark]'
        : 'bg-white text-gray-900 border-gray-300 [color-scheme:light]'}`;

    const detailRows = (rows) => (
        <dl className="space-y-2 text-sm">
            {rows.filter(Boolean).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                    <dt className={`shrink-0 ${t.muted}`}>{label}</dt>
                    <dd className={`min-w-0 break-words text-right ${t.heading}`}>{value}</dd>
                </div>
            ))}
        </dl>
    );

    return (
        <div className={`min-h-screen ${t.page}`}>
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
                <header className="mb-6">
                    <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        className={`mb-3 text-sm hover:underline ${t.muted}`}
                    >
                        ← Dashboard
                    </button>
                    <div className="flex flex-wrap items-end justify-between gap-4">
                        <div className="min-w-0">
                            <h1 className={`text-2xl md:text-3xl font-semibold tracking-tight ${t.heading}`}>Reservation history</h1>
                            <p className={`mt-1 ${t.body}`}>Your completed and cancelled parking reservations.</p>
                        </div>
                        <div className="flex items-center gap-4">
                            <button type="button" className={`text-sm hover:underline ${t.muted}`} onClick={fetchReservations}>
                                Refresh
                            </button>
                            <button type="button" className={t.btn.secondary} onClick={() => window.print()}>
                                Print list
                            </button>
                        </div>
                    </div>
                </header>

                {/* Toolbar */}
                <div className="mb-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                        <label className="min-w-0 flex-1 basis-full sm:basis-64">
                            <span className="sr-only">Search reservations</span>
                            <input
                                type="search"
                                placeholder="Search by ID, lot, permit, or vehicle"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className={t.input}
                            />
                        </label>

                        <div
                            role="group"
                            aria-label="Status"
                            className={`inline-flex rounded-md border p-0.5 ${t.border} ${t.surface}`}
                        >
                            {STATUS_OPTIONS.map(option => (
                                <button
                                    key={option.value}
                                    type="button"
                                    aria-pressed={filterStatus === option.value}
                                    onClick={() => setFilterStatus(option.value)}
                                    className={`rounded px-3 py-1 text-sm font-medium transition-colors ${filterStatus === option.value
                                        ? (darkMode ? 'bg-gray-100 text-gray-900' : 'bg-gray-900 text-white')
                                        : `${t.body} ${darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-100'}`
                                        }`}
                                >
                                    {option.label}
                                </button>
                            ))}
                        </div>

                        <label className="flex items-center gap-2">
                            <span className={`text-sm ${t.muted}`}>Sort</span>
                            <select value={sortBy} onChange={handleSortChange} className={selectClass}>
                                <option value="date-desc">Newest first</option>
                                <option value="date-asc">Oldest first</option>
                                <option value="cost-desc">Highest cost</option>
                                <option value="cost-asc">Lowest cost</option>
                            </select>
                        </label>

                        <label className="flex items-center gap-2">
                            <span className={`text-sm ${t.muted}`}>Dates</span>
                            <select value={filterDateRange} onChange={handleQuickRangeChange} className={selectClass}>
                                <option value="all">All time</option>
                                <option value="last-week">Last week</option>
                                <option value="last-month">Last month</option>
                                <option value="last-year">Last year</option>
                            </select>
                        </label>

                        <button
                            type="button"
                            className={t.action}
                            aria-expanded={showFilters}
                            onClick={() => setShowFilters(!showFilters)}
                        >
                            {showFilters ? 'Hide custom range' : 'Custom range'}
                        </button>
                    </div>

                    {showFilters && (
                        <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-md border px-4 py-3 sm:max-w-md ${t.border} ${t.surface}`}>
                            <div className="min-w-0">
                                <label htmlFor="past-res-from" className={t.label}>From</label>
                                <input
                                    id="past-res-from"
                                    type="date"
                                    value={dateRange.start}
                                    max={dateRange.end || undefined}
                                    onChange={handleCustomDateChange('start')}
                                    className={t.input}
                                />
                            </div>
                            <div className="min-w-0">
                                <label htmlFor="past-res-to" className={t.label}>To</label>
                                <input
                                    id="past-res-to"
                                    type="date"
                                    value={dateRange.end}
                                    min={dateRange.start || undefined}
                                    onChange={handleCustomDateChange('end')}
                                    className={t.input}
                                />
                            </div>
                            <p className={`text-xs sm:col-span-2 ${t.muted}`}>Pick both dates to apply the range.</p>
                        </div>
                    )}
                </div>

                {loading ? boxState('Loading…')
                    : error ? boxState(error, true)
                        : sortedReservations.length === 0 ? boxState('No reservations match these filters.')
                            : (
                                <>
                                    <ul className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                                        {pageReservations.map((reservation) => (
                                            <li key={reservation.id} className={`flex flex-wrap items-start gap-x-4 gap-y-2 px-4 py-3 ${t.rowHover}`}>
                                                <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-sm bg-sbu px-1 text-xs font-bold text-white" aria-hidden="true">
                                                    {lotCode(reservation.lotName)}
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <p className={`flex flex-wrap items-center gap-2 text-sm font-medium ${t.heading}`}>
                                                        {reservation.lotName}
                                                        <span className={t.pill} data-raw-status={reservation.rawStatus}>{reservation.status}</span>
                                                    </p>
                                                    <p className={`text-sm ${t.body}`}>
                                                        {formatDateTime(reservation.startTime)} – {formatTime(reservation.endTime)}
                                                    </p>
                                                    <p className={`truncate text-xs ${t.muted}`}>
                                                        {[
                                                            calculateDuration(reservation.startTime, reservation.endTime),
                                                            reservation.permitType,
                                                            reservation.id,
                                                        ].filter(Boolean).join(' · ')}
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-4 sm:pt-0.5">
                                                    <span className={`text-sm font-semibold tabular-nums ${t.heading}`}>
                                                        {formatCurrency(reservation.totalCost)}
                                                    </span>
                                                    <button type="button" className={t.action} onClick={() => handleViewDetails(reservation)}>
                                                        Details
                                                    </button>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>

                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                                        <p className={`text-sm tabular-nums ${t.muted}`}>
                                            {sortedReservations.length} reservation{sortedReservations.length === 1 ? '' : 's'}
                                        </p>
                                        {totalPages > 1 && (
                                            <div className="flex items-center gap-3">
                                                <button
                                                    type="button"
                                                    className={t.btn.secondary}
                                                    disabled={currentPage === 1}
                                                    onClick={() => setPage(currentPage - 1)}
                                                >
                                                    Previous
                                                </button>
                                                <span className={`text-sm tabular-nums ${t.muted}`}>Page {currentPage} of {totalPages}</span>
                                                <button
                                                    type="button"
                                                    className={t.btn.secondary}
                                                    disabled={currentPage === totalPages}
                                                    onClick={() => setPage(currentPage + 1)}
                                                >
                                                    Next
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
            </div>

            {/* Reservation Details Modal */}
            {showDetailsModal && selectedReservation && (
                <Modal
                    title="Reservation details"
                    onClose={closeDetails}
                    darkMode={darkMode}
                    footer={(
                        <button type="button" className={t.btn.secondary} onClick={closeDetails}>
                            Close
                        </button>
                    )}
                >
                    <div className="mb-4 flex items-start gap-3">
                        <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-sm bg-sbu px-1 text-xs font-bold text-white" aria-hidden="true">
                            {lotCode(selectedReservation.lotName)}
                        </span>
                        <div className="min-w-0">
                            <p className={`flex flex-wrap items-center gap-2 font-medium ${t.heading}`}>
                                {selectedReservation.lotName}
                                <span className={t.pill}>{selectedReservation.status}</span>
                            </p>
                            <p className={`break-all text-xs ${t.muted}`}>{selectedReservation.id}</p>
                        </div>
                    </div>

                    {detailRows([
                        ['Start', formatDateTime(selectedReservation.startTime)],
                        ['End', formatDateTime(selectedReservation.endTime)],
                        ['Duration', calculateDuration(selectedReservation.startTime, selectedReservation.endTime)],
                        selectedReservation.permitType && ['Permit type', selectedReservation.permitType],
                        selectedReservation.vehicle && ['Vehicle', selectedReservation.vehicle],
                        selectedReservation.createdAt && ['Booked', formatDateTime(selectedReservation.createdAt)],
                    ])}

                    <div className={`mt-4 border-t pt-4 ${t.border}`}>
                        {detailRows([
                            ['Total', <span className="font-semibold tabular-nums">{formatCurrency(selectedReservation.totalCost)}</span>],
                            ['Payment', paymentLabel(selectedReservation)],
                            selectedReservation.rawStatus === 'cancelled' && typeof selectedReservation.refundAmount === 'number'
                            && ['Refund', <span className="tabular-nums">{formatCurrency(selectedReservation.refundAmount)}</span>],
                        ])}
                        {selectedReservation.receiptUrl && (
                            <a
                                href={selectedReservation.receiptUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`mt-3 inline-block ${t.link}`}
                            >
                                View receipt
                            </a>
                        )}
                    </div>

                    {selectedReservation.rawStatus === 'cancelled' && selectedReservation.cancelReason && (
                        <div className={`mt-4 border-t pt-4 ${t.border}`}>
                            <p className={`text-sm font-medium ${t.heading}`}>Cancellation reason</p>
                            <p className={`mt-1 text-sm ${t.body}`}>{selectedReservation.cancelReason}</p>
                        </div>
                    )}
                </Modal>
            )}
        </div>
    );
};

export default PastReservations;
