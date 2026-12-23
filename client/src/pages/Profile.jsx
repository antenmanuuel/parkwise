import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserService, AuthService, PermitService, CarService, PaymentMethodService } from '../utils/api';
import { Elements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import StripeCardElement from '../components/StripeCardElement';
import { getTheme } from '../utils/theme';

// Load Stripe
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);

const dashboardPath = (userType) => {
    if (userType === 'admin') return '/admin-dashboard';
    if (userType === 'faculty') return '/faculty-dashboard';
    return '/dashboard';
};

const capitalize = (value) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : '');

// Login activity stores the raw user-agent ("Mozilla/5.0 (Macintosh…) … - Standard session (24 hours)");
// show it as "Chrome on macOS · Standard session (24 hours)"
const describeActivityDetails = (details) => {
    if (!/Mozilla\//.test(details)) return details;
    const [userAgent, ...rest] = details.split(' - ');
    const browser = /Edg\//.test(userAgent) ? 'Edge'
        : /Firefox\//.test(userAgent) ? 'Firefox'
            : /Chrome\//.test(userAgent) ? 'Chrome'
                : /Safari\//.test(userAgent) ? 'Safari' : 'A browser';
    const os = /iPhone|iPad/.test(userAgent) ? 'iOS'
        : /Android/.test(userAgent) ? 'Android'
            : /Mac OS X/.test(userAgent) ? 'macOS'
                : /Windows/.test(userAgent) ? 'Windows'
                    : /Linux/.test(userAgent) ? 'Linux' : 'an unknown device';
    return [`${browser} on ${os}`, ...rest].join(' · ');
};

const Profile = ({ darkMode }) => {
    const navigate = useNavigate();
    const t = getTheme(darkMode);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [profileData, setProfileData] = useState({
        user: null,
        permits: [],
        adminStats: {
            totalUsersManaged: 0,
            totalPermitsManaged: 0,
        }
    });
    const [userCars, setUserCars] = useState([]);
    const [loadingCars, setLoadingCars] = useState(false);
    const [activityHistory, setActivityHistory] = useState([]);
    const [activityLoading, setActivityLoading] = useState(true);
    const [activityError, setActivityError] = useState('');
    const [editingPhone, setEditingPhone] = useState(false);
    const [phoneNumber, setPhoneNumber] = useState('');
    const [phoneUpdateLoading, setPhoneUpdateLoading] = useState(false);
    const [phoneUpdateSuccess, setPhoneUpdateSuccess] = useState(false);
    const [phoneUpdateError, setPhoneUpdateError] = useState('');

    // Add state for payment methods
    const [savedPaymentMethods, setSavedPaymentMethods] = useState([]);
    const [loadingPaymentMethods, setLoadingPaymentMethods] = useState(false);
    const [paymentMethodsError, setPaymentMethodsError] = useState('');
    const [showAddCardForm, setShowAddCardForm] = useState(false);
    const [paymentActionSuccess, setPaymentActionSuccess] = useState('');

    // Check auth and load profile data
    useEffect(() => {
        const fetchProfileData = async () => {
            // Check if user is authenticated
            if (!AuthService.isAuthenticated()) {
                navigate('/login', { state: { from: '/profile' } });
                return;
            }

            try {
                setLoading(true);
                setError('');

                // Get user profile
                const profileResult = await UserService.getProfile();

                // Get user permits
                const permitsResult = await PermitService.getUserPermits();

                // Get user cars
                setLoadingCars(true);
                const carsResult = await CarService.getUserCars();
                setLoadingCars(false);

                if (carsResult.success && carsResult.cars) {
                    setUserCars(carsResult.cars);
                }

                if (profileResult.success) {
                    setProfileData({
                        user: profileResult.data.user,
                        permits: permitsResult.success ? permitsResult.permits : [],
                        adminStats: profileResult.data.adminStats || {
                            totalUsersManaged: 0,
                            totalPermitsManaged: 0,
                        }
                    });
                } else {
                    setError(profileResult.error || 'Failed to load profile data');
                }
            } catch (err) {
                console.error('Error fetching profile:', err);
                setError('An unexpected error occurred');
            } finally {
                setLoadingCars(false);
                setLoading(false);
            }
        };

        fetchProfileData();
    }, [navigate]);

    // Fetch user activity history
    useEffect(() => {
        const fetchActivityHistory = async () => {
            if (!AuthService.isAuthenticated()) {
                return;
            }

            try {
                setActivityLoading(true);
                setActivityError('');
                const result = await UserService.getActivityHistory();

                if (result.success) {
                    setActivityHistory(Array.isArray(result.data) ? result.data : []);
                } else {
                    setActivityError(result.error || 'Failed to load activity history');
                }
            } catch (err) {
                console.error('Error fetching activity history:', err);
                setActivityError('An unexpected error occurred');
            } finally {
                setActivityLoading(false);
            }
        };

        fetchActivityHistory();
    }, []);

    // Fetch saved payment methods
    useEffect(() => {
        const fetchSavedPaymentMethods = async () => {
            if (!AuthService.isAuthenticated()) {
                return;
            }

            try {
                setLoadingPaymentMethods(true);
                setPaymentMethodsError('');
                const response = await PaymentMethodService.getSavedPaymentMethods();

                if (response.success) {
                    setSavedPaymentMethods(response.paymentMethods || []);
                } else {
                    setPaymentMethodsError(response.error || 'Failed to load payment methods');
                }
            } catch (error) {
                console.error('Error fetching payment methods:', error);
                setPaymentMethodsError('An unexpected error occurred');
            } finally {
                setLoadingPaymentMethods(false);
            }
        };

        fetchSavedPaymentMethods();
    }, []);

    // Set phone number from profile data when it's loaded
    useEffect(() => {
        if (profileData.user?.phone) {
            setPhoneNumber(profileData.user.phone);
        }
    }, [profileData.user]);

    // Handle phone number update
    const handlePhoneUpdate = async (event) => {
        event?.preventDefault();
        try {
            setPhoneUpdateLoading(true);
            setPhoneUpdateError('');
            setPhoneUpdateSuccess(false);

            const result = await UserService.updateProfile({ phone: phoneNumber });

            if (result.success) {
                setPhoneUpdateSuccess(true);
                setEditingPhone(false);

                // Update the profile data with the new phone number
                setProfileData(prev => ({
                    ...prev,
                    user: {
                        ...prev.user,
                        phone: phoneNumber
                    }
                }));

                // Hide success message after 3 seconds
                setTimeout(() => {
                    setPhoneUpdateSuccess(false);
                }, 3000);
            } else {
                setPhoneUpdateError(result.error || 'Failed to update phone number');
            }
        } catch (err) {
            console.error('Error updating phone:', err);
            setPhoneUpdateError('An unexpected error occurred');
        } finally {
            setPhoneUpdateLoading(false);
        }
    };

    const flashPaymentSuccess = (message) => {
        setPaymentActionSuccess(message);
        // Clear success message after 3 seconds
        setTimeout(() => {
            setPaymentActionSuccess('');
        }, 3000);
    };

    // Handle deleting a payment method
    const handleDeletePaymentMethod = async (methodId) => {
        try {
            setPaymentMethodsError('');
            const response = await PaymentMethodService.deletePaymentMethod(methodId);
            if (response.success) {
                // Remove the deleted method from the state
                setSavedPaymentMethods(prev => prev.filter(pm => pm.id !== methodId));
                flashPaymentSuccess('Payment method deleted successfully');
            } else {
                setPaymentMethodsError('Failed to delete payment method');
            }
        } catch (error) {
            console.error('Error deleting payment method:', error);
            setPaymentMethodsError('An unexpected error occurred');
        }
    };

    // Handle setting a payment method as default
    const handleSetDefaultPaymentMethod = async (methodId) => {
        try {
            setPaymentMethodsError('');
            const response = await PaymentMethodService.setDefaultPaymentMethod(methodId);
            if (response.success) {
                // Update the saved payment methods to reflect the new default
                setSavedPaymentMethods(prev => prev.map(pm => ({
                    ...pm,
                    isDefault: pm.id === methodId
                })));
                flashPaymentSuccess('Default payment method updated');
            } else {
                setPaymentMethodsError('Failed to set default payment method');
            }
        } catch (error) {
            console.error('Error setting default payment method:', error);
            setPaymentMethodsError('An unexpected error occurred');
        }
    };

    // Handle adding a new payment method (always saved, since this is the payment methods section)
    const handlePaymentMethodCreated = async (paymentMethod) => {
        try {
            setPaymentMethodsError('');
            const response = await PaymentMethodService.savePaymentMethod(
                paymentMethod.id,
                savedPaymentMethods.length === 0 // Make it default if it's the first one
            );

            if (response.success) {
                // Refresh the list of saved payment methods
                const pmResponse = await PaymentMethodService.getSavedPaymentMethods();
                if (pmResponse.success) {
                    setSavedPaymentMethods(pmResponse.paymentMethods || []);
                    setShowAddCardForm(false);
                    flashPaymentSuccess('Payment method added successfully');
                }
            } else {
                setPaymentMethodsError('Failed to save payment method');
            }
        } catch (error) {
            console.error('Error handling payment method:', error);
            setPaymentMethodsError('Failed to process payment method');
        }
    };

    const startEditingPhone = () => {
        setPhoneNumber(profileData.user?.phone || '');
        setPhoneUpdateError('');
        setPhoneUpdateSuccess(false);
        setEditingPhone(true);
    };

    // Handle canceling phone editing
    const cancelEditingPhone = () => {
        setEditingPhone(false);
        setPhoneUpdateError('');
        setPhoneNumber(profileData.user?.phone || '');
    };

    // Check if user is admin
    const isAdmin = profileData.user?.userType === 'admin';
    const { user, permits, adminStats } = profileData;

    // Format activity date
    const formatActivityDate = (dateString) => {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return '';
        const now = new Date();

        // If today, show time
        if (date.toDateString() === now.toDateString()) {
            return `Today, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        }

        // If within last week, show day of week
        const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
        if (diffDays < 7) {
            return date.toLocaleDateString([], { weekday: 'long', hour: '2-digit', minute: '2-digit' });
        }

        // Otherwise show the date
        return date.toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' });
    };

    // Format date for display
    const formatDate = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return dateString;

        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const roleLabel = isAdmin
        ? 'Administrator'
        : capitalize(user?.userType) || 'User';

    const sectionHeader = (title, actions) => (
        <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className={`text-lg font-semibold ${t.heading}`}>{title}</h2>
            {actions && <div className="flex items-baseline gap-4">{actions}</div>}
        </div>
    );

    const sectionState = (isLoading, sectionError, emptyText, isEmpty) => {
        if (isLoading) return <p className={`rounded-md border px-4 py-4 text-sm ${t.border} ${t.surface} ${t.muted}`}>Loading…</p>;
        if (sectionError) return <p className={`rounded-md border px-4 py-4 text-sm text-red-600 ${t.border} ${t.surface}`} role="alert">{sectionError}</p>;
        if (isEmpty) return <p className={`rounded-md border px-4 py-4 text-sm ${t.border} ${t.surface} ${t.muted}`}>{emptyText}</p>;
        return null;
    };

    // One label/value row of the account details list
    const detailRow = (label, value, action) => (
        <div key={label} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-baseline sm:gap-4">
            <dt className={`text-sm sm:w-40 sm:shrink-0 ${t.muted}`}>{label}</dt>
            <dd className={`min-w-0 flex-1 break-words text-sm ${t.heading}`}>{value}</dd>
            {action && <dd className="shrink-0">{action}</dd>}
        </div>
    );

    const phoneValue = editingPhone ? (
        <form onSubmit={handlePhoneUpdate} className="space-y-2">
            <label htmlFor="profile-phone" className="sr-only">Phone number</label>
            <input
                id="profile-phone"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className={`${t.input} sm:max-w-xs`}
                placeholder="(123) 456-7890"
                aria-invalid={phoneUpdateError ? 'true' : undefined}
                aria-describedby={phoneUpdateError ? 'profile-phone-error' : undefined}
                autoFocus
            />
            {phoneUpdateError && (
                <p id="profile-phone-error" className="text-sm text-red-600" role="alert">{phoneUpdateError}</p>
            )}
            <div className="flex gap-2">
                <button type="submit" disabled={phoneUpdateLoading} className={t.btn.primary}>
                    {phoneUpdateLoading ? 'Saving…' : 'Save'}
                </button>
                <button type="button" onClick={cancelEditingPhone} className={t.btn.secondary}>
                    Cancel
                </button>
            </div>
        </form>
    ) : (
        <>
            {user?.phone || <span className={t.muted}>Not provided</span>}
            {phoneUpdateSuccess && (
                <span className={`ml-2 text-xs ${t.muted}`} role="status">Saved</span>
            )}
        </>
    );

    const accountRows = user ? [
        ['Email', user.email || <span className={t.muted}>Not provided</span>],
        isAdmin
            ? ['Role', adminStats?.role || 'Administrator']
            : [user.idLabel || (user.userType === 'visitor' ? 'Visitor ID' : 'SBU ID'), user.sbuId || <span className={t.muted}>Not provided</span>],
        typeof user.isApproved === 'boolean' && ['Account status', <span className={t.pill}>{user.isApproved ? 'Approved' : 'Pending approval'}</span>],
        user.createdAt && ['Member since', formatDate(user.createdAt)],
    ].filter(Boolean) : [];

    return (
        <div className={`min-h-screen ${t.page}`}>
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
                <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
                    <div className="min-w-0">
                        <button
                            type="button"
                            onClick={() => navigate(dashboardPath(user?.userType))}
                            className={`mb-2 text-sm hover:underline ${t.muted}`}
                        >
                            ← Dashboard
                        </button>
                        <h1 className={`text-2xl md:text-3xl font-semibold tracking-tight ${t.heading}`}>Profile</h1>
                        <p className={`mt-1 ${t.body}`}>
                            {isAdmin
                                ? 'Your account details and recent activity.'
                                : 'Your account details, permits, vehicles, and payment methods.'}
                        </p>
                    </div>
                    <button type="button" className={t.btn.secondary} onClick={() => navigate('/notifications')}>
                        Notifications
                    </button>
                </header>

                {error && (
                    <p className={`mb-6 rounded-md border px-4 py-3 text-sm text-red-600 ${t.border} ${t.surface}`} role="alert">
                        {error}
                    </p>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-8 items-start">
                    <div className="min-w-0 space-y-8">
                        {/* Account details */}
                        <section>
                            {sectionHeader('Account')}
                            {sectionState(loading, null, 'Profile details are unavailable.', !user) || (
                                <div className={`rounded-md border ${t.border} ${t.surface}`}>
                                    <div className={`flex flex-wrap items-baseline justify-between gap-2 border-b px-4 py-3 ${t.border}`}>
                                        <p className={`text-base font-semibold ${t.heading}`}>
                                            {[user.firstName, user.lastName].filter(Boolean).join(' ') || 'Your account'}
                                        </p>
                                        <span className={t.pill}>{roleLabel}</span>
                                    </div>
                                    <dl className={`divide-y ${t.divide}`}>
                                        {detailRow(accountRows[0][0], accountRows[0][1])}
                                        {detailRow(
                                            'Phone',
                                            phoneValue,
                                            !editingPhone && (
                                                <button type="button" className={t.action} onClick={startEditingPhone}>
                                                    {user.phone ? 'Edit' : 'Add'}
                                                </button>
                                            )
                                        )}
                                        {accountRows.slice(1).map(([label, value]) => detailRow(label, value))}
                                    </dl>
                                </div>
                            )}
                        </section>

                        {isAdmin ? (
                            <section>
                                {sectionHeader('Administration')}
                                <dl className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                                    {detailRow('Total users', <span className="tabular-nums">{adminStats?.totalUsersManaged ?? 0}</span>)}
                                    {detailRow('Total permits', <span className="tabular-nums">{adminStats?.totalPermitsManaged ?? 0}</span>)}
                                    {adminStats?.lastLogin && detailRow('Last login', adminStats.lastLogin)}
                                </dl>
                            </section>
                        ) : (
                            !loading && (
                                <>
                                    {/* Permits */}
                                    <section>
                                        {sectionHeader('Active permits')}
                                        {permits.length > 0 ? (
                                            <ul className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                                                {permits.map((permit) => (
                                                    <li key={permit._id || permit.id} className="flex items-start justify-between gap-3 px-4 py-3">
                                                        <span className="min-w-0">
                                                            <span className={`block text-sm font-medium ${t.heading}`}>
                                                                {permit.permitName || permit.permitType || 'Parking permit'}
                                                            </span>
                                                            <span className={`block text-xs ${t.muted}`}>
                                                                {[
                                                                    (permit.permitNumber || permit.id) && `#${permit.permitNumber || permit.id}`,
                                                                    (permit.startDate || permit.endDate) && `${formatDate(permit.startDate)} – ${formatDate(permit.endDate)}`,
                                                                ].filter(Boolean).join(' · ')}
                                                            </span>
                                                        </span>
                                                        {permit.status && <span className={`${t.pill} shrink-0`}>{permit.status}</span>}
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : (
                                            <div className={`flex flex-wrap items-center justify-between gap-3 rounded-md border px-4 py-4 ${t.border} ${t.surface}`}>
                                                <p className={`text-sm ${t.muted}`}>You don't have an active parking permit.</p>
                                                <button type="button" className={t.link} onClick={() => navigate('/find-parking')}>
                                                    Find parking
                                                </button>
                                            </div>
                                        )}
                                    </section>

                                    {/* Vehicles */}
                                    <section>
                                        {sectionHeader('Vehicles')}
                                        {sectionState(loadingCars, null, "You don't have any registered vehicles.", !userCars || userCars.length === 0) || (
                                            <ul className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                                                {userCars.map(car => (
                                                    <li key={car._id || car.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                                                        <span className="min-w-0">
                                                            <span className={`block text-sm font-medium ${t.heading}`}>
                                                                {[car.year, car.make, car.model].filter(Boolean).join(' ')}
                                                            </span>
                                                            <span className={`block text-xs ${t.muted}`}>
                                                                {[car.color, car.bodyType].filter(Boolean).join(' ')}
                                                            </span>
                                                        </span>
                                                        <span className={`shrink-0 rounded border px-2 py-0.5 font-mono text-xs ${t.border} ${t.heading}`}>
                                                            {[car.plateNumber, car.stateProv].filter(Boolean).join(' · ')}
                                                        </span>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </section>

                                    {/* Payment methods */}
                                    <section>
                                        {sectionHeader('Payment methods', !showAddCardForm && !loadingPaymentMethods && (
                                            <button type="button" className={t.link} onClick={() => setShowAddCardForm(true)}>
                                                Add card
                                            </button>
                                        ))}

                                        {paymentActionSuccess && (
                                            <p className={`mb-3 rounded-md border border-l-4 border-l-sbu px-4 py-2.5 text-sm ${t.border} ${t.surface} ${t.heading}`} role="status">
                                                {paymentActionSuccess}
                                            </p>
                                        )}
                                        {paymentMethodsError && (
                                            <p className="mb-3 text-sm text-red-600" role="alert">{paymentMethodsError}</p>
                                        )}

                                        {loadingPaymentMethods ? (
                                            sectionState(true)
                                        ) : showAddCardForm ? (
                                            <div className={`rounded-md border px-4 py-4 ${t.border} ${t.surface}`}>
                                                <div className="mb-3 flex items-baseline justify-between gap-3">
                                                    <h3 className={`text-sm font-semibold ${t.heading}`}>Add a card</h3>
                                                    <button type="button" className={t.action} onClick={() => setShowAddCardForm(false)}>
                                                        Cancel
                                                    </button>
                                                </div>
                                                <Elements stripe={stripePromise}>
                                                    <StripeCardElement
                                                        darkMode={darkMode}
                                                        onPaymentMethodCreated={handlePaymentMethodCreated}
                                                        buttonText="Save card"
                                                    />
                                                </Elements>
                                            </div>
                                        ) : savedPaymentMethods.length > 0 ? (
                                            <ul className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                                                {savedPaymentMethods.map(method => {
                                                    const cardName = `${capitalize(method.brand) || 'Card'} ending in ${method.last4}`;
                                                    return (
                                                        <li key={method.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
                                                            <span className="min-w-0">
                                                                <span className={`flex flex-wrap items-center gap-2 text-sm font-medium ${t.heading}`}>
                                                                    {cardName}
                                                                    {method.isDefault && <span className={t.pill}>Default</span>}
                                                                </span>
                                                                <span className={`block text-xs ${t.muted}`}>
                                                                    Expires {method.exp_month}/{method.exp_year}
                                                                </span>
                                                            </span>
                                                            <span className="flex items-center gap-4">
                                                                {!method.isDefault && (
                                                                    <button
                                                                        type="button"
                                                                        className={t.action}
                                                                        onClick={() => handleSetDefaultPaymentMethod(method.id)}
                                                                        aria-label={`Make ${cardName} the default`}
                                                                    >
                                                                        Make default
                                                                    </button>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    className={t.dangerLink}
                                                                    onClick={() => handleDeletePaymentMethod(method.id)}
                                                                    aria-label={`Remove ${cardName}`}
                                                                >
                                                                    Remove
                                                                </button>
                                                            </span>
                                                        </li>
                                                    );
                                                })}
                                            </ul>
                                        ) : (
                                            <p className={`rounded-md border px-4 py-4 text-sm ${t.border} ${t.surface} ${t.muted}`}>
                                                No saved cards. Saving one makes it faster to pay for citations and reservations.
                                            </p>
                                        )}
                                    </section>
                                </>
                            )
                        )}
                    </div>

                    {/* Recent activity */}
                    <aside className="min-w-0">
                        <section>
                            {sectionHeader('Recent activity')}
                            {sectionState(activityLoading, activityError, 'No activity yet.', activityHistory.length === 0) || (
                                <ul className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                                    {activityHistory.map((activity, index) => (
                                        <li key={activity._id || index} className="px-4 py-3">
                                            <p className={`text-sm font-medium ${t.heading}`}>{activity.description}</p>
                                            {activity.details && (
                                                <p className={`break-words text-xs ${t.body}`}>{describeActivityDetails(activity.details)}</p>
                                            )}
                                            <p className={`mt-0.5 text-xs ${t.muted}`}>{formatActivityDate(activity.created_at)}</p>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    </aside>
                </div>
            </div>
        </div>
    );
};

export default Profile;
