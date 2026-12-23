import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FaSearch } from "react-icons/fa";
import { PermitService } from "../utils/api";
import { getTheme } from "../utils/theme";

const STATUS_FILTERS = [
    { value: "all", label: "All" },
    { value: "expired", label: "Expired" },
    { value: "inactive", label: "Inactive" },
];

const SORT_ORDERS = [
    { value: "desc", label: "Descending" },
    { value: "asc", label: "Ascending" },
];

const PastPermits = ({ darkMode }) => {
    const navigate = useNavigate();
    const t = getTheme(darkMode);
    const [searchTerm, setSearchTerm] = useState("");
    const [filter, setFilter] = useState("all");
    const [sortBy, setSortBy] = useState("validUntil");
    const [sortOrder, setSortOrder] = useState("desc");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [pastPermits, setPastPermits] = useState([]);

    // Fetch past permits from backend - always fetch all past permits
    useEffect(() => {
        const fetchPastPermits = async () => {
            setLoading(true);
            setError(null);
            try {
                // Get all past permits without server-side filtering
                const response = await PermitService.getUserPastPermits();

                if (response.success) {
                    const formattedPermits = response.permits.map(permit => ({
                        id: permit.permitNumber || permit._id,
                        type: permit.permitName || permit.permitType || 'Unknown Type',
                        lot: Array.isArray(permit.lots) && permit.lots.length > 0
                            ? permit.lots.map(lot => lot.lotName || lot.name).join(', ')
                            : 'N/A',
                        validFrom: permit.startDate,
                        validUntil: permit.endDate,
                        // Normalize status to either "Expired" or "Inactive"
                        status: new Date(permit.endDate) < new Date()
                            ? "Expired"
                            : (permit.status?.toLowerCase() === 'inactive' ? "Inactive" : permit.status || 'Unknown'),
                        rawStatus: permit.status, // Keep original status for debugging
                        price: permit.price
                    }));
                    setPastPermits(formattedPermits);
                } else {
                    throw new Error(response.error || 'Failed to fetch past permits');
                }
            } catch (error) {
                console.error('Error fetching past permits:', error);
                setError(error.message || 'An unexpected error occurred');
                setPastPermits([]);
            } finally {
                setLoading(false);
            }
        };
        fetchPastPermits();
    }, []);

    // Function to format date
    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        if (Number.isNaN(date.getTime())) return 'Invalid Date';
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    // Format currency
    const formatCurrency = (amount) => {
        if (amount === undefined || amount === null) return 'N/A';
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 2
        }).format(amount);
    };

    // Filter and sort permits
    const filteredPermits = pastPermits
        .filter(permit => {
            if (filter !== "all" && permit.status?.toLowerCase() !== filter.toLowerCase()) {
                return false;
            }
            if (searchTerm) {
                const searchLower = searchTerm.toLowerCase();
                return (
                    permit.type?.toLowerCase().includes(searchLower) ||
                    permit.lot?.toLowerCase().includes(searchLower) ||
                    String(permit.id ?? '').toLowerCase().includes(searchLower)
                );
            }
            return true;
        })
        .sort((a, b) => {
            let valueA, valueB;
            switch (sortBy) {
                case "validUntil":
                case "validFrom":
                    valueA = a[sortBy] ? new Date(a[sortBy]) : new Date(0);
                    valueB = b[sortBy] ? new Date(b[sortBy]) : new Date(0);
                    break;
                case "price":
                    valueA = a.price ?? 0;
                    valueB = b.price ?? 0;
                    break;
                default:
                    valueA = a[sortBy] ?? '';
                    valueB = b[sortBy] ?? '';
            }
            if (valueA < valueB) return sortOrder === "asc" ? -1 : 1;
            if (valueA > valueB) return sortOrder === "asc" ? 1 : -1;
            return 0;
        });

    // Toggle sort order for a given column
    const handleSort = (column) => {
        if (sortBy === column) {
            setSortOrder(prevOrder => prevOrder === 'asc' ? 'desc' : 'asc');
        } else {
            setSortBy(column);
            setSortOrder('desc'); // Default to descending for new column
        }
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

    const sectionState = () => {
        if (loading) return <p className={`rounded-md border px-4 py-4 text-sm ${t.border} ${t.surface} ${t.muted}`}>Loading…</p>;
        if (error) return <p className={`rounded-md border px-4 py-4 text-sm text-red-600 ${t.border} ${t.surface}`} role="alert">Error loading permits: {error}</p>;
        if (filteredPermits.length === 0) {
            return (
                <p className={`rounded-md border px-4 py-4 text-sm ${t.border} ${t.surface} ${t.muted}`}>
                    {searchTerm || filter !== 'all' ? 'No permits match your filters.' : 'You have no past permits.'}
                </p>
            );
        }
        return null;
    };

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

                <header className="mb-6">
                    <h1 className={`text-2xl md:text-3xl font-semibold tracking-tight ${t.heading}`}>Permit history</h1>
                    <p className={`mt-1 ${t.body}`}>Your expired and inactive parking permits.</p>
                </header>

                {/* Search, filter and sort controls */}
                <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
                    <div className="relative min-w-0 lg:w-72">
                        <label htmlFor="searchPermit" className="sr-only">Search permits</label>
                        <FaSearch className={`pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 ${t.muted}`} aria-hidden="true" />
                        <input
                            id="searchPermit"
                            type="search"
                            placeholder="Type, lot, or ID"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className={`${t.input} pl-9`}
                        />
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        {segmented(STATUS_FILTERS, filter, setFilter, 'Filter by status')}
                        <div className="flex items-center gap-2">
                            <label htmlFor="sortBy" className={`whitespace-nowrap text-sm ${t.muted}`}>Sort by</label>
                            <select
                                id="sortBy"
                                value={sortBy}
                                onChange={(e) => handleSort(e.target.value)}
                                className={`${t.input} w-auto py-1.5`}
                            >
                                <option value="validUntil">Expiry date</option>
                                <option value="validFrom">Start date</option>
                                <option value="type">Permit type</option>
                                <option value="lot">Parking lot</option>
                                <option value="price">Price</option>
                            </select>
                        </div>
                        {segmented(SORT_ORDERS, sortOrder, setSortOrder, 'Sort order')}
                    </div>
                </div>

                {/* Permits list */}
                {sectionState() || (
                    <ul className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                        {filteredPermits.map((permit) => (
                            <li key={permit.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 px-4 py-3">
                                <div className="min-w-0 flex-1">
                                    <p className={`flex flex-wrap items-center gap-2 text-sm font-medium ${t.heading}`}>
                                        {permit.type}
                                        <span className={t.pill}>{permit.status}</span>
                                    </p>
                                    <p className={`text-sm tabular-nums ${t.body}`}>
                                        {formatDate(permit.validFrom)} – {formatDate(permit.validUntil)}
                                    </p>
                                    <p className={`break-words text-xs ${t.muted}`}>
                                        {permit.lot} · ID {permit.id}
                                    </p>
                                </div>
                                <p className={`shrink-0 text-sm font-semibold tabular-nums ${t.heading}`}>
                                    {formatCurrency(permit.price)}
                                </p>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
};

export default PastPermits;
