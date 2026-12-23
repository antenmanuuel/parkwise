import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { NotificationService, AuthService } from '../utils/api';
import { getTheme } from '../utils/theme';

const FILTERS = [
    { value: 'all', label: 'All' },
    { value: 'unread', label: 'Unread' },
    { value: 'fine', label: 'Fines' },
    { value: 'permit', label: 'Permits' },
    { value: 'reservation', label: 'Reservations' },
    { value: 'system', label: 'System' },
];
const TYPE_FILTERS = ['fine', 'permit', 'reservation', 'system'];
// The API can't filter by type, so type filters fetch this many recent notifications and page through them locally
const TYPE_FILTER_FETCH_LIMIT = 500;

const TYPE_LABELS = { fine: 'Fine', permit: 'Permit', reservation: 'Reservation', system: 'System' };

const Notifications = ({ darkMode }) => {
    const navigate = useNavigate();
    const t = getTheme(darkMode);
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [unreadCount, setUnreadCount] = useState(0);
    const [totalCount, setTotalCount] = useState(0);
    const [successMessage, setSuccessMessage] = useState('');
    const [filter, setFilter] = useState('all'); // all, unread, type: (fine, permit, reservation, system)
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const notificationsPerPage = 10;

    // Check auth and load notifications
    useEffect(() => {
        const fetchNotifications = async () => {
            // Check if user is authenticated
            if (!AuthService.isAuthenticated()) {
                navigate('/login', { state: { from: '/notifications' } });
                return;
            }

            try {
                setLoading(true);
                setError('');

                const isTypeFilter = TYPE_FILTERS.includes(filter);
                const unreadOnly = filter === 'unread';
                const skip = (currentPage - 1) * notificationsPerPage;

                const result = isTypeFilter
                    ? await NotificationService.getNotifications(TYPE_FILTER_FETCH_LIMIT, false, 0)
                    : await NotificationService.getNotifications(notificationsPerPage, unreadOnly, skip);

                if (result.success) {
                    const fetched = result.data.notifications || [];
                    setUnreadCount(result.data.unreadCount);
                    setTotalCount(result.data.totalCount);

                    if (isTypeFilter) {
                        // Filter by type client-side, then paginate the filtered list
                        const ofType = fetched.filter(note => note.type === filter);
                        setNotifications(ofType.slice(skip, skip + notificationsPerPage));
                        setTotalPages(Math.ceil(ofType.length / notificationsPerPage));
                    } else {
                        setNotifications(fetched);
                        const total = unreadOnly ? result.data.unreadCount : result.data.totalCount;
                        setTotalPages(Math.ceil(total / notificationsPerPage));
                    }
                } else {
                    setError(result.error || 'Failed to load notifications');
                }
            } catch (err) {
                console.error('Error fetching notifications:', err);
                setError('An unexpected error occurred');
            } finally {
                setLoading(false);
            }
        };

        fetchNotifications();
    }, [navigate, filter, currentPage]);

    const flashSuccess = (message) => {
        setSuccessMessage(message);
        // Clear success message after 3 seconds
        setTimeout(() => {
            setSuccessMessage('');
        }, 3000);
    };

    const flashError = (message) => {
        setError(message);
        // Clear error message after 3 seconds
        setTimeout(() => {
            setError('');
        }, 3000);
    };

    // Handle marking notification as read
    const handleMarkAsRead = async (notificationId) => {
        try {
            const result = await NotificationService.markAsRead(notificationId);
            if (result.success) {
                // Update the notification in the list
                setNotifications(prev => prev.map(note =>
                    note._id === notificationId ? { ...note, isRead: true } : note
                ));
                setUnreadCount(prev => Math.max(0, prev - 1));
                flashSuccess('Notification marked as read');
            } else {
                flashError(result.error || 'Failed to mark notification as read');
            }
        } catch (error) {
            console.error('Error marking notification as read:', error);
            flashError('Failed to mark notification as read');
        }
    };

    // Handle marking all notifications as read
    const handleMarkAllAsRead = async () => {
        try {
            const result = await NotificationService.markAllAsRead();
            if (result.success) {
                // Update all notifications in the list
                setNotifications(prev => prev.map(note => ({ ...note, isRead: true })));
                setUnreadCount(0);
                const count = result.data?.count ?? 0;
                flashSuccess(`${count} notification${count === 1 ? '' : 's'} marked as read`);
            } else {
                flashError(result.error || 'Failed to mark all notifications as read');
            }
        } catch (error) {
            console.error('Error marking all notifications as read:', error);
            flashError('Failed to mark all notifications as read');
        }
    };

    // Handle deleting a notification
    const handleDeleteNotification = async (notificationId) => {
        try {
            const result = await NotificationService.deleteNotification(notificationId);
            if (result.success) {
                // Remove the notification from the list
                const deletedNote = notifications.find(note => note._id === notificationId);
                const remaining = notifications.filter(note => note._id !== notificationId);
                setNotifications(remaining);

                // Update counts
                if (deletedNote && !deletedNote.isRead) {
                    setUnreadCount(prev => Math.max(0, prev - 1));
                }
                setTotalCount(prev => Math.max(0, prev - 1));

                // If that emptied this page, step back to the previous one
                if (remaining.length === 0 && currentPage > 1) {
                    setCurrentPage(page => Math.max(1, page - 1));
                }

                flashSuccess('Notification deleted');
            } else {
                flashError(result.error || 'Failed to delete notification');
            }
        } catch (error) {
            console.error('Error deleting notification:', error);
            flashError('Failed to delete notification');
        }
    };

    // Handle clicking on a notification (navigate to action URL if available)
    const handleNotificationClick = (notification) => {
        // First mark as read if not already
        if (!notification.isRead) {
            handleMarkAsRead(notification._id);
        }

        // Navigate to action URL if available
        if (notification.actionUrl) {
            navigate(notification.actionUrl);
        }
    };

    const changeFilter = (value) => {
        setFilter(value);
        setCurrentPage(1); // Reset to first page on filter change
    };

    // Format date
    const formatDate = (dateString) => {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return '';
        return date.toLocaleString([], {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
        });
    };

    const emptyText = filter === 'all'
        ? 'No notifications yet.'
        : filter === 'unread'
            ? 'No unread notifications.'
            : `No ${FILTERS.find(f => f.value === filter)?.label.toLowerCase() || filter} notifications.`;

    // Page buttons: first, current ±1, last, with gaps between
    const pageItems = [];
    for (let page = 1; page <= totalPages; page++) {
        if (page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1) {
            if (pageItems.length && page - pageItems[pageItems.length - 1] > 1) pageItems.push('gap');
            pageItems.push(page);
        }
    }
    const pageBtn = (active) => `min-w-8 rounded-md border px-2.5 py-1 text-sm tabular-nums ${active
        ? 'border-sbu bg-sbu text-white'
        : `${t.border} ${t.heading} ${t.rowHover}`}`;
    const pageNavBtn = `rounded-md border px-3 py-1 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${t.border} ${t.heading} ${t.rowHover}`;

    return (
        <div className={`min-h-screen ${t.page}`}>
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
                <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
                    <div className="min-w-0">
                        <button
                            type="button"
                            onClick={() => navigate('/profile')}
                            className={`mb-2 text-sm hover:underline ${t.muted}`}
                        >
                            ← Profile
                        </button>
                        <h1 className={`text-2xl md:text-3xl font-semibold tracking-tight ${t.heading}`}>Notifications</h1>
                        <p className={`mt-1 ${t.body}`}>
                            {unreadCount} unread of {totalCount} total.
                        </p>
                    </div>
                    <div className="flex items-center gap-4">
                        <button
                            type="button"
                            className={t.action}
                            onClick={() => navigate('/settings', { state: { activeSection: 'notifications' } })}
                        >
                            Notification settings
                        </button>
                        {unreadCount > 0 && (
                            <button type="button" className={t.btn.secondary} onClick={handleMarkAllAsRead}>
                                Mark all as read
                            </button>
                        )}
                    </div>
                </header>

                {/* Filters */}
                <div className={`mb-4 flex flex-wrap gap-x-1 gap-y-2 border-b ${t.border}`} role="group" aria-label="Filter notifications">
                    {FILTERS.map(option => {
                        const active = filter === option.value;
                        return (
                            <button
                                key={option.value}
                                type="button"
                                aria-pressed={active}
                                onClick={() => changeFilter(option.value)}
                                className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${active
                                    ? `border-sbu ${t.heading}`
                                    : `border-transparent ${t.muted} ${darkMode ? 'hover:text-gray-200' : 'hover:text-gray-800'}`}`}
                            >
                                {option.label}
                            </button>
                        );
                    })}
                </div>

                {/* Success/Error Messages */}
                {successMessage && (
                    <p className={`mb-4 rounded-md border border-l-4 border-l-sbu px-4 py-2.5 text-sm ${t.border} ${t.surface} ${t.heading}`} role="status">
                        {successMessage}
                    </p>
                )}
                {error && !loading && (
                    <p className={`mb-4 rounded-md border px-4 py-3 text-sm text-red-600 ${t.border} ${t.surface}`} role="alert">
                        {error}
                    </p>
                )}

                {/* Notifications List */}
                {loading ? (
                    <p className={`rounded-md border px-4 py-4 text-sm ${t.border} ${t.surface} ${t.muted}`}>Loading…</p>
                ) : notifications.length === 0 ? (
                    <p className={`rounded-md border px-4 py-4 text-sm ${t.border} ${t.surface} ${t.muted}`}>{emptyText}</p>
                ) : (
                    <ul className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                        {notifications.map((notification) => (
                            <li
                                key={notification._id}
                                className={`flex flex-col gap-2 border-l-2 px-4 py-3 sm:flex-row sm:items-start sm:gap-4 ${notification.isRead ? 'border-l-transparent' : 'border-l-sbu'}`}
                            >
                                <button
                                    type="button"
                                    onClick={() => handleNotificationClick(notification)}
                                    className="min-w-0 flex-1 text-left"
                                >
                                    <span className={`flex flex-wrap items-center gap-2 text-sm ${t.heading} ${notification.isRead ? 'font-medium' : 'font-semibold'}`}>
                                        <span className={notification.actionUrl ? 'hover:underline' : ''}>{notification.title}</span>
                                        <span className={t.pill}>{TYPE_LABELS[notification.type] || 'System'}</span>
                                        {!notification.isRead && <span className="sr-only">(unread)</span>}
                                    </span>
                                    <span className={`mt-0.5 block break-words text-sm ${t.body}`}>{notification.message}</span>
                                    <span className={`mt-0.5 block text-xs ${t.muted}`}>{formatDate(notification.createdAt)}</span>
                                </button>
                                <span className="flex shrink-0 items-center gap-4 sm:pt-0.5">
                                    {!notification.isRead && (
                                        <button
                                            type="button"
                                            className={t.action}
                                            onClick={() => handleMarkAsRead(notification._id)}
                                            aria-label={`Mark "${notification.title}" as read`}
                                        >
                                            Mark read
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        className={t.dangerLink}
                                        onClick={() => handleDeleteNotification(notification._id)}
                                        aria-label={`Delete "${notification.title}"`}
                                    >
                                        Delete
                                    </button>
                                </span>
                            </li>
                        ))}
                    </ul>
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                    <nav className="mt-6 flex flex-wrap items-center justify-center gap-2" aria-label="Pagination">
                        <button
                            type="button"
                            onClick={() => setCurrentPage(page => Math.max(1, page - 1))}
                            disabled={currentPage === 1}
                            className={pageNavBtn}
                        >
                            Previous
                        </button>
                        {pageItems.map((item, index) => (
                            item === 'gap' ? (
                                <span key={`gap-${index}`} className={`px-1 text-sm ${t.muted}`} aria-hidden="true">…</span>
                            ) : (
                                <button
                                    key={item}
                                    type="button"
                                    onClick={() => setCurrentPage(item)}
                                    aria-current={item === currentPage ? 'page' : undefined}
                                    aria-label={`Page ${item}`}
                                    className={pageBtn(item === currentPage)}
                                >
                                    {item}
                                </button>
                            )
                        ))}
                        <button
                            type="button"
                            onClick={() => setCurrentPage(page => Math.min(totalPages, page + 1))}
                            disabled={currentPage === totalPages}
                            className={pageNavBtn}
                        >
                            Next
                        </button>
                    </nav>
                )}
            </div>
        </div>
    );
};

export default Notifications;
