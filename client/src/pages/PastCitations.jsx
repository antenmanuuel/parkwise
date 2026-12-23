import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { TicketService, AuthService } from "../utils/api";
import { getTheme } from "../utils/theme";

const PAGE_SIZE = 10;

const STATUS_OPTIONS = [
    { value: "all", label: "All" },
    { value: "unpaid", label: "Unpaid" },
    { value: "paid", label: "Paid" },
];

const PastCitations = ({ darkMode }) => {
    const navigate = useNavigate();
    const t = getTheme(darkMode);
    const [searchTerm, setSearchTerm] = useState("");
    const [filter, setFilter] = useState("all");
    const [sortBy, setSortBy] = useState("date");
    const [sortOrder, setSortOrder] = useState("desc");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [tickets, setTickets] = useState([]);
    const [page, setPage] = useState(1);

    // Check authentication and fetch tickets on component mount
    useEffect(() => {
        const fetchTickets = async () => {
            if (!AuthService.isAuthenticated()) {
                navigate('/login', { state: { from: '/past-citations' } });
                return;
            }

            try {
                setLoading(true);
                const response = await TicketService.getUserTickets();
                if (response.success) {
                    setTickets(Array.isArray(response.data) ? response.data : []);
                } else {
                    setError(response.error || 'Failed to fetch tickets');
                }
            } catch {
                setError('Failed to fetch tickets');
            } finally {
                setLoading(false);
            }
        };

        fetchTickets();
    }, [navigate]);

    // Back to the first page whenever the visible set changes
    useEffect(() => {
        setPage(1);
    }, [searchTerm, filter, sortBy, sortOrder]);

    // Function to format date
    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    // Format amount as currency
    const formatAmount = (amount) => new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
    }).format(Number(amount) || 0);

    // Filter and sort tickets
    const filteredTickets = tickets
        .filter(ticket => {
            // Filter by status
            if (filter !== "all") {
                const isPaid = ticket.isPaid;
                if (
                    (filter === "paid" && !isPaid) ||
                    (filter === "unpaid" && isPaid)
                ) {
                    return false;
                }
            }

            // Filter by search term
            if (searchTerm) {
                const searchLower = searchTerm.toLowerCase();
                return (
                    (ticket.name || '').toLowerCase().includes(searchLower) ||
                    (ticket._id || '').toLowerCase().includes(searchLower)
                );
            }

            return true;
        })
        .sort((a, b) => {
            // Sort by selected field
            let valueA, valueB;

            switch (sortBy) {
                case "date":
                    valueA = new Date(a.date_posted);
                    valueB = new Date(b.date_posted);
                    break;
                case "amount":
                    valueA = a.amount;
                    valueB = b.amount;
                    break;
                default:
                    valueA = (a[sortBy] || "").toString().toLowerCase();
                    valueB = (b[sortBy] || "").toString().toLowerCase();
            }

            if (valueA > valueB) return sortOrder === "asc" ? 1 : -1;
            if (valueA < valueB) return sortOrder === "asc" ? -1 : 1;
            return 0;
        });

    const totalPages = Math.max(1, Math.ceil(filteredTickets.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const pageTickets = filteredTickets.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

    const unpaidTickets = tickets.filter(ticket => !ticket.isPaid);
    const balanceDue = unpaidTickets.reduce((sum, ticket) => sum + (Number(ticket.amount) || 0), 0);

    // Sort field and direction share one select so the option labels can describe both
    const handleSortChange = (e) => {
        const [field, order] = e.target.value.split(':');
        setSortBy(field);
        setSortOrder(order);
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
                    <h1 className={`text-2xl md:text-3xl font-semibold tracking-tight ${t.heading}`}>Citations</h1>
                    <p className={`mt-1 ${t.body}`}>
                        {loading || error
                            ? 'Every parking citation issued to your account.'
                            : unpaidTickets.length > 0
                                ? (
                                    <>
                                        <span className="font-medium text-red-600">
                                            {unpaidTickets.length} unpaid · <span className="tabular-nums">{formatAmount(balanceDue)}</span> due
                                        </span>
                                        {' '}of {tickets.length} citation{tickets.length === 1 ? '' : 's'} on your account.
                                    </>
                                )
                                : `${tickets.length} citation${tickets.length === 1 ? '' : 's'} on your account, none unpaid.`}
                    </p>
                </header>

                {/* Toolbar */}
                <div className="mb-4 flex flex-wrap items-center gap-3">
                    <label className="min-w-0 flex-1 basis-full sm:basis-64">
                        <span className="sr-only">Search citations</span>
                        <input
                            type="search"
                            placeholder="Search by violation or ID"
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
                                aria-pressed={filter === option.value}
                                onClick={() => setFilter(option.value)}
                                className={`rounded px-3 py-1 text-sm font-medium transition-colors ${filter === option.value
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
                        <select value={`${sortBy}:${sortOrder}`} onChange={handleSortChange} className={selectClass}>
                            <option value="date:desc">Newest first</option>
                            <option value="date:asc">Oldest first</option>
                            <option value="amount:desc">Highest amount</option>
                            <option value="amount:asc">Lowest amount</option>
                            <option value="name:asc">Violation A–Z</option>
                            <option value="name:desc">Violation Z–A</option>
                        </select>
                    </label>
                </div>

                {loading ? boxState('Loading…')
                    : error ? boxState(typeof error === 'string' ? error : 'Failed to fetch tickets', true)
                        : filteredTickets.length === 0 ? boxState(tickets.length === 0 ? 'You have no citations.' : 'No citations match these filters.')
                            : (
                                <>
                                    <ul className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                                        {pageTickets.map((ticket) => (
                                            <li key={ticket._id} className={`flex items-start justify-between gap-4 px-4 py-3 ${t.rowHover}`}>
                                                <div className="min-w-0">
                                                    <p className={`break-words text-sm font-medium ${t.heading}`}>{ticket.name}</p>
                                                    <p className={`text-xs ${t.muted}`}>
                                                        {formatDate(ticket.date_posted)}
                                                        {' · '}
                                                        <span title={ticket._id}>#{(ticket._id || '').substring(0, 8)}</span>
                                                        {ticket.isPaid && ticket.paidAt && ` · Paid ${formatDate(ticket.paidAt)}`}
                                                    </p>
                                                </div>
                                                <div className="flex shrink-0 flex-col items-end gap-1">
                                                    <span className={`text-sm font-semibold tabular-nums ${ticket.isPaid ? t.heading : 'text-red-600'}`}>
                                                        {formatAmount(ticket.amount)}
                                                    </span>
                                                    <span className={t.pill}>{ticket.isPaid ? 'Paid' : 'Unpaid'}</span>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>

                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                                        <p className={`text-sm tabular-nums ${t.muted}`}>
                                            {filteredTickets.length} citation{filteredTickets.length === 1 ? '' : 's'}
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
        </div>
    );
};

export default PastCitations;
