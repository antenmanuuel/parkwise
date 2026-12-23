// TP: this .jsx file's code was heavily manipulated, optimized, and contributed to by ChatGPT (after the initial was written by Students via Pair Programming) to provide clarity on bugs, modularize, and optimize/provide better solutions during the coding process. 
// It was given context for stripe docs and prompted to take the initial student iteration/changes and modify/optimize it to adapt for more concise techniques to achieve the desired functionalities.
// It was also prompted to explain all changes in detail (completely studied/understood by the student) before the AI's optimized/modified version of the student written code was added to the code file. 
// Additionally, ChatGPT (with project and code context) modified the initial/previous iteration of code to be maximized for code readability as well as descriptive comments (for Instructor understanding). 
// It can be credited that AI played a crucial role in heavily contributing/modifying/optimizing this entire file's code (after the initial changes were written by Student). 
// Commits and pushes are executed after the final version have been made for the specific implementation changes during that coding session. 

import React, { useState, useEffect } from 'react';
import { FaCreditCard, FaUniversity, FaIdCard } from 'react-icons/fa';
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { PaymentMethodService } from '../utils/api';
import BookingSteps from './BookingSteps';

/* ============================================================================
      Initialize Stripe once, outside of any component, to avoid re-creating
      the Stripe instance on every render. Replace the env var with your own
      Stripe publishable key in VITE_STRIPE_PUBLISHABLE_KEY.
   ============================================================================ */
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);

/* ============================================================================
      PaymentPage: Top-level wrapper that injects the Stripe context into our
      app via <Elements>.  All child components (PaymentForm) can use
      useStripe() and useElements() hooks once this is present. (referenced/implemented via stripe docs example)  
   ============================================================================ */
// The wrapper component that provides Stripe context
const PaymentPage = ({
    darkMode,
    lotName,
    price,
    vehicleInfo,
    onBackClick,
    onCompletePayment,
    hasValidPermit,
    validPermitDetails,
    hasReservationError = false,
    checkingForExistingPermits = false,
    isSwitchingPermitType = false,
    permitToReplace = null,
    // New props for time-based free parking
    startDateTime,
    endDateTime,
    lotType,
    isMeteredLot
}) => {
    return (
        <Elements stripe={stripePromise}>
            <PaymentForm
                darkMode={darkMode}
                lotName={lotName}
                price={price}
                vehicleInfo={vehicleInfo}
                onBackClick={onBackClick}
                onCompletePayment={onCompletePayment}
                hasValidPermit={hasValidPermit}
                validPermitDetails={validPermitDetails}
                hasReservationError={hasReservationError}
                checkingForExistingPermits={checkingForExistingPermits}
                isSwitchingPermitType={isSwitchingPermitType}
                permitToReplace={permitToReplace}
                startDateTime={startDateTime}
                endDateTime={endDateTime}
                lotType={lotType}
                isMeteredLot={isMeteredLot}
            />
        </Elements>
    );
};

/* ============================================================================
      PaymentForm: Contains all state, handlers, and JSX for selecting payment
      methods, displaying saved cards, new card entry, and submitting payment.
   ============================================================================ */

const PaymentForm = ({
    darkMode,
    lotName,
    price,
    vehicleInfo,
    onBackClick,
    onCompletePayment,
    hasValidPermit,
    validPermitDetails,
    hasReservationError = false,
    checkingForExistingPermits = false,
    isSwitchingPermitType = false,
    permitToReplace = null,
    // New props for time-based free parking
    startDateTime,
    endDateTime,
    lotType,
    isMeteredLot
}) => {
    const stripe = useStripe();
    const elements = useElements();

    /* ----------------------------------------------------------------------------
       Component state: 
       - paymentMethod: dedicated to hold the payment method chosen by the user: 'existingPermit', 'card', or 'solar'
       - isProcessing: whether a payment flow is in progress
       - paymentStatus: tracks 'success' or 'error' after submitting
       - cardError: validation message from Stripe CardElement
       - savedPaymentMethods: array of user's stored cards
       - loadingSavedCards: spinner while we fetch saved cards
       - selectedSavedCard: which stores the card the user clicked
       - showNewCardForm: toggles between saved-card list vs. new-card input
       - isParkingFree: whether parking is free due to time-based rules
       - freeReason: explanation of why parking is free
  ---------------------------------------------------------------------------- */

    // Determine if parking is free due to time-based rules
    const [isParkingFree, setIsParkingFree] = useState(price === '$0.00');
    const [freeReason, setFreeReason] = useState('');

    useEffect(() => {
        let isFree = price === '$0.00';
        let reason = '';

        if (isFree && startDateTime) {
            const date = new Date(startDateTime);
            const day = date.getDay();
            const hour = date.getHours();
            const isWeekend = day === 0 || day === 6; // 0 = Sunday, 6 = Saturday
            const isAfter4PM = hour >= 16; // 4 PM = 16 in 24-hour format
            const isAfter7PM = hour >= 19; // 7 PM = 19 in 24-hour format
            const isBefore7AM = hour < 7;  // Before 7 AM

            if (isWeekend) {
                reason = 'Free parking on weekends';
            } else if (lotType === 'Permit-based') {
                if (isAfter4PM) {
                    reason = 'Free parking after 4 PM with permit';
                } else if (isBefore7AM) {
                    reason = 'Free parking before 7 AM with permit';
                } else if (hasValidPermit) {
                    reason = 'Free with valid permit';
                }
            } else if (lotType === 'Hourly' && isMeteredLot) {
                if (isAfter7PM) {
                    reason = 'Free parking after 7 PM (metered)';
                } else if (isBefore7AM) {
                    reason = 'Free parking before 7 AM (metered)';
                }
            }
        } else if (hasValidPermit) {
            reason = 'Free with valid permit';
        }

        setIsParkingFree(isFree);
        setFreeReason(reason);
    }, [price, startDateTime, lotType, lotName, hasValidPermit, isMeteredLot]);

    const [paymentMethod, setPaymentMethod] = useState(isParkingFree ? 'existingPermit' : (hasValidPermit ? 'existingPermit' : 'card'));
    const [isProcessing, setIsProcessing] = useState(false);
    const [paymentStatus, setPaymentStatus] = useState(null);
    const [cardError, setCardError] = useState('');
    const [savedPaymentMethods, setSavedPaymentMethods] = useState([]);
    const [loadingSavedCards, setLoadingSavedCards] = useState(false);
    const [selectedSavedCard, setSelectedSavedCard] = useState(null);
    const [showNewCardForm, setShowNewCardForm] = useState(true);

    /* ----------------------------------------------------------------------------
      Sync with incoming props:
      - If the parent tells us there's a valid permit, auto-select that method.
      - If parking is free due to time-based rules, auto-select existingPermit
  ---------------------------------------------------------------------------- */

    // Update payment method when the hasValidPermit prop or isParkingFree changes
    useEffect(() => {
        if (isParkingFree || hasValidPermit) {
            setPaymentMethod('existingPermit');
        }
    }, [hasValidPermit, validPermitDetails, isParkingFree]);


    /* ----------------------------------------------------------------------------
              Reset the status if a reservation error comes from parent.
   ---------------------------------------------------------------------------- */
    // Reset payment status when reservation error appears
    useEffect(() => {
        if (hasReservationError) {
            setPaymentStatus(null);
        }
    }, [hasReservationError]);

    /* ----------------------------------------------------------------------------
          Get the saved payment methods from the backend when the user switches to the card option:
         - Show loading spinner
         - Save methods or log errors
         - Pre-select the default card
         - Retry once after 2s in case of a race condition
   ---------------------------------------------------------------------------- */
    // Fetch saved payment methods
    useEffect(() => {
        const fetchSavedPaymentMethods = async () => {
            // Skip fetching payment methods if parking is free
            if (isParkingFree) return;

            setLoadingSavedCards(true);
            try {
                console.log('Attempting to fetch saved payment methods...');
                const response = await PaymentMethodService.getSavedPaymentMethods();
                console.log('Saved payment methods response:', response);

                if (response.success) {
                    // Check if response data is correct
                    if (!response.paymentMethods) {
                        console.error('Missing paymentMethods array in successful response');
                    }

                    setSavedPaymentMethods(response.paymentMethods || []);
                    setShowNewCardForm(response.paymentMethods.length === 0);

                    // Select the default payment method if available
                    const defaultMethod = response.paymentMethods.find(pm => pm.isDefault);
                    if (defaultMethod) {
                        setSelectedSavedCard(defaultMethod);
                    }

                    // Log all payment methods for debugging
                    if (response.paymentMethods && response.paymentMethods.length > 0) {
                        console.log(`Found ${response.paymentMethods.length} payment methods:`);
                        response.paymentMethods.forEach((method, i) => {
                            console.log(`Method ${i + 1}:`, {
                                id: method.id,
                                brand: method.brand,
                                last4: method.last4,
                                isDefault: method.isDefault
                            });
                        });
                    } else {
                        console.log('No saved payment methods found');
                    }
                } else {
                    console.error('Failed to fetch payment methods:', response.error);
                }
            } catch (error) {
                console.error('Error fetching saved payment methods:', error);
            } finally {
                setLoadingSavedCards(false);
            }
        };

        if (paymentMethod === 'card' && !isParkingFree) {
            fetchSavedPaymentMethods();

            // Try again after a short delay in case there was a timing issue
            const retryTimer = setTimeout(() => {
                console.log('Retrying payment method fetch...');
                fetchSavedPaymentMethods();
            }, 2000);

            return () => clearTimeout(retryTimer);
        }
    }, [paymentMethod, isParkingFree]);

    // Handle live validation errors from Stripe CardElement
    const handleCardChange = (event) => {
        if (event.error) {
            setCardError(event.error.message);
        } else {
            setCardError('');
        }
    };

    /* ----------------------------------------------------------------------------
        Form submit handler:
       - Prevent default form behavior
       - Branch by the chosen payment method:
         - existingPermit means that they should get a free reservation
         - solar means thet we should simulate a Solar payment
         - card means it should access real Stripe API and continue with the flow (new or saved card)
   ---------------------------------------------------------------------------- */
    const handleSubmit = async (e) => {
        e.preventDefault();

        // If using existing permit or parking is free, process free reservation
        if (paymentMethod === 'existingPermit' || isParkingFree) {
            setIsProcessing(true);
            try {
                // Call onCompletePayment immediately without setting success state first
                onCompletePayment({
                    paymentMethod: 'existingPermit',
                    transactionId: 'FREE-' + Math.floor(Math.random() * 1000000000),
                    timestamp: new Date().toISOString()
                });
            } finally {
                setIsProcessing(false);
            }
            return;
        }

        // For SOLAR payment method, just simulate a successful transaction
        if (paymentMethod === 'solar') {
            setIsProcessing(true);
            try {
                // Call onCompletePayment immediately without setting success state first
                onCompletePayment({
                    paymentMethod: 'solar',
                    transactionId: 'SOLAR-' + Math.floor(Math.random() * 1000000000),
                    timestamp: new Date().toISOString()
                });
            } finally {
                setIsProcessing(false);
            }
            return;
        }

        // For card payment method, use Stripe
        if (!stripe || !elements) {
            // Stripe.js has not loaded yet. Make sure to disable form submission until Stripe.js has loaded.
            return;
        }

        setIsProcessing(true);

        try {
            // If using a saved card, use its payment method ID
            if (selectedSavedCard && !showNewCardForm) {
                console.log('Using saved payment method:', selectedSavedCard.id);

                // Call onCompletePayment immediately without setting success state first
                onCompletePayment({
                    paymentMethod: 'card',
                    paymentMethodId: selectedSavedCard.id,
                    customerId: selectedSavedCard.customerId,
                    transactionId: 'TRX-' + Math.floor(Math.random() * 1000000000),
                    timestamp: new Date().toISOString()
                });
                return;
            }

            // Create a payment method using the Card Element
            const cardElement = elements.getElement(CardElement);
            const { error, paymentMethod: stripePaymentMethod } = await stripe.createPaymentMethod({
                type: 'card',
                card: cardElement,
            });

            if (error) {
                console.error('Error creating payment method:', error);
                setCardError(error.message);
                setPaymentStatus('error');
                setIsProcessing(false);
                return;
            }

            // Payment method created successfully
            console.log('Payment method created:', stripePaymentMethod);

            // Call onCompletePayment immediately without setting success state first
            onCompletePayment({
                paymentMethod: 'card',
                paymentMethodId: stripePaymentMethod.id,
                transactionId: 'TRX-' + Math.floor(Math.random() * 1000000000),
                timestamp: new Date().toISOString()
            });

        } catch (err) {
            console.error('Payment processing error:', err);
            setCardError('An unexpected error occurred. Please try again later.');
            setPaymentStatus('error');
        } finally {
            setIsProcessing(false);
        }
    };

    // Format date to be more readable
    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    // Handle selecting a saved card
    const handleSelectSavedCard = (card) => {
        setSelectedSavedCard(card);
        setShowNewCardForm(false);
        setCardError('');
    };

    // Handle showing the new card form
    const handleShowNewCardForm = () => {
        setSelectedSavedCard(null);
        setShowNewCardForm(true);
    };

    // Hide success message if there's a reservation error
    const showPaymentStatus = !hasReservationError && paymentStatus;

    const t = {
        heading: darkMode ? 'text-white' : 'text-gray-900',
        body: darkMode ? 'text-gray-300' : 'text-gray-600',
        muted: darkMode ? 'text-gray-400' : 'text-gray-500',
        border: darkMode ? 'border-gray-700' : 'border-gray-200',
        divide: darkMode ? 'divide-gray-700' : 'divide-gray-200',
        surface: darkMode ? 'bg-gray-800' : 'bg-white',
        input: darkMode ? 'bg-gray-900 text-white border-gray-600' : 'bg-white text-gray-900 border-gray-300',
    };

    const isFreeReservation = isParkingFree || paymentMethod === 'existingPermit';
    const formatTime = (value) => value && !isNaN(new Date(value))
        ? new Date(value).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
        : '—';

    const methodOptions = [
        hasValidPermit && { value: 'existingPermit', label: 'Use my permit', icon: FaIdCard },
        { value: 'card', label: 'Card', icon: FaCreditCard },
        { value: 'solar', label: 'SOLAR account', icon: FaUniversity },
    ].filter(Boolean);

    // A single notice explaining why no payment (or a refund) applies
    const notice = hasValidPermit && validPermitDetails
        ? { title: 'Covered by your permit', text: `Permit #${validPermitDetails.permitNumber} is valid until ${formatDate(validPermitDetails.endDate)}. No payment needed.` }
        : isParkingFree
            ? { title: 'No charge for this reservation', text: freeReason || 'Parking is free at this time.' }
            : isSwitchingPermitType && permitToReplace
                ? { title: "You're switching permit types", text: `Your ${permitToReplace.permitType} permit will be refunded and replaced. New permit: ${price}.` }
                : null;

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
            <header className="mb-6 space-y-3">
                <button type="button" onClick={onBackClick} disabled={isProcessing} className={`text-sm hover:underline disabled:opacity-50 ${t.muted}`}>
                    ← Back to vehicle
                </button>
                <BookingSteps current={2} darkMode={darkMode} />
                <h1 className={`text-2xl md:text-3xl font-semibold tracking-tight ${t.heading}`}>
                    {isParkingFree ? 'Confirm your reservation' : 'Payment'}
                </h1>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
                <div className="min-w-0 space-y-4">
                    {notice && (
                        <div className={`rounded-md border border-l-4 border-l-sbu px-4 py-3 ${t.border} ${t.surface}`}>
                            <p className={`font-medium ${t.heading}`}>{notice.title}</p>
                            <p className={`text-sm ${t.body}`}>{notice.text}</p>
                        </div>
                    )}

                    {checkingForExistingPermits && (
                        <p className={`text-sm ${t.muted}`} aria-live="polite">Checking your permits…</p>
                    )}

                    {showPaymentStatus && (
                        <div className={`rounded-md border px-4 py-3 ${paymentStatus === 'success' ? t.border : 'border-red-300'} ${t.surface}`} role="alert">
                            <p className={`font-medium ${paymentStatus === 'success' ? t.heading : 'text-red-600'}`}>
                                {paymentStatus === 'success' ? 'Payment received' : "Payment didn't go through"}
                            </p>
                            <p className={`text-sm ${t.body}`}>
                                {paymentStatus === 'success'
                                    ? 'Your reservation is confirmed.'
                                    : cardError || 'Check your card details and try again.'}
                            </p>
                        </div>
                    )}

                    {!paymentStatus && (
                        <form onSubmit={handleSubmit} className={`rounded-md border p-5 ${t.border} ${t.surface}`}>
                            {!isParkingFree && (
                                <fieldset>
                                    <legend className={`mb-2 text-sm font-medium ${t.heading}`}>Pay with</legend>
                                    <div className={`inline-flex flex-wrap rounded-md border p-0.5 ${t.border}`}>
                                        {methodOptions.map(option => (
                                            <button
                                                key={option.value}
                                                type="button"
                                                aria-pressed={paymentMethod === option.value}
                                                onClick={() => {
                                                    setPaymentMethod(option.value);
                                                    setCardError('');
                                                }}
                                                className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium transition-colors ${paymentMethod === option.value
                                                    ? (darkMode ? 'bg-gray-100 text-gray-900' : 'bg-gray-900 text-white')
                                                    : `${t.body} ${darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-100'}`
                                                    }`}
                                            >
                                                <option.icon className="size-3.5" aria-hidden="true" />
                                                {option.label}
                                            </button>
                                        ))}
                                    </div>

                                    {paymentMethod === 'card' && (
                                        <div className="mt-5 space-y-4">
                                            {loadingSavedCards && savedPaymentMethods.length === 0 && (
                                                <p className={`text-sm ${t.muted}`}>Loading saved cards…</p>
                                            )}

                                            {savedPaymentMethods.length > 0 && (
                                                <div>
                                                    <div className="mb-2 flex items-baseline justify-between">
                                                        <span className={`text-sm font-medium ${t.heading}`}>Saved cards</span>
                                                        <button
                                                            type="button"
                                                            onClick={showNewCardForm ? () => handleSelectSavedCard(selectedSavedCard || savedPaymentMethods[0]) : handleShowNewCardForm}
                                                            className="text-sm font-medium text-sbu hover:underline"
                                                        >
                                                            {showNewCardForm ? 'Use a saved card' : 'Use a new card'}
                                                        </button>
                                                    </div>
                                                    {!showNewCardForm && (
                                                        <ul className={`divide-y rounded-md border ${t.border} ${t.divide}`} role="radiogroup" aria-label="Saved cards">
                                                            {savedPaymentMethods.map(card => {
                                                                const selected = selectedSavedCard?.id === card.id;
                                                                return (
                                                                    <li key={card.id}>
                                                                        <button
                                                                            type="button"
                                                                            role="radio"
                                                                            aria-checked={selected}
                                                                            onClick={() => handleSelectSavedCard(card)}
                                                                            className={`flex w-full items-center gap-3 border-l-2 px-4 py-3 text-left ${selected
                                                                                ? `border-l-sbu ${darkMode ? 'bg-gray-700/40' : 'bg-gray-50'}`
                                                                                : `border-l-transparent ${darkMode ? 'hover:bg-gray-700/30' : 'hover:bg-gray-50'}`
                                                                                }`}
                                                                        >
                                                                            <span className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${selected ? 'border-sbu' : darkMode ? 'border-gray-500' : 'border-gray-400'}`}>
                                                                                {selected && <span className="size-2 rounded-full bg-sbu" />}
                                                                            </span>
                                                                            <span className={`flex-1 text-sm font-medium ${t.heading}`}>
                                                                                {card.brand.charAt(0).toUpperCase() + card.brand.slice(1)} •••• {card.last4}
                                                                            </span>
                                                                            <span className={`text-xs ${t.muted}`}>
                                                                                {card.isDefault && 'Default · '}Exp. {card.exp_month}/{card.exp_year}
                                                                            </span>
                                                                        </button>
                                                                    </li>
                                                                );
                                                            })}
                                                        </ul>
                                                    )}
                                                </div>
                                            )}

                                            {showNewCardForm && (
                                                <div>
                                                    <label htmlFor="card-element" className={`mb-1.5 block text-sm font-medium ${t.heading}`}>
                                                        Card details
                                                    </label>
                                                    <div className={`rounded-md border px-3 py-2.5 ${t.input} ${cardError ? 'border-red-500' : ''}`}>
                                                        <CardElement
                                                            id="card-element"
                                                            options={{
                                                                style: {
                                                                    base: {
                                                                        color: darkMode ? '#ffffff' : '#111827',
                                                                        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
                                                                        fontSmoothing: 'antialiased',
                                                                        fontSize: '15px',
                                                                        '::placeholder': { color: darkMode ? '#9ca3af' : '#9ca3af' }
                                                                    },
                                                                    invalid: { color: '#dc2626', iconColor: '#dc2626' }
                                                                }
                                                            }}
                                                            onChange={handleCardChange}
                                                        />
                                                    </div>
                                                    {cardError && <p className="mt-1 text-sm text-red-600" role="alert">{cardError}</p>}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {paymentMethod === 'solar' && (
                                        <div className="mt-5">
                                            <label htmlFor="solar-id" className={`mb-1.5 block text-sm font-medium ${t.heading}`}>SOLAR ID</label>
                                            <input
                                                type="text"
                                                id="solar-id"
                                                inputMode="numeric"
                                                placeholder="e.g. 112345678"
                                                className={`w-full max-w-xs rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sbu/40 ${t.input}`}
                                            />
                                            <p className={`mt-1 text-xs ${t.muted}`}>The charge is added to your student account bill.</p>
                                        </div>
                                    )}
                                </fieldset>
                            )}

                            <div className={`flex flex-col-reverse sm:flex-row sm:justify-end gap-3 ${isParkingFree ? '' : `mt-6 border-t pt-5 ${t.border}`}`}>
                                <button
                                    type="button"
                                    onClick={onBackClick}
                                    disabled={isProcessing}
                                    className={`rounded-md border px-4 py-2.5 text-sm font-medium disabled:opacity-50 ${darkMode ? 'border-gray-600 text-gray-200 hover:bg-gray-700' : 'border-gray-300 text-gray-800 hover:bg-gray-50'}`}
                                >
                                    Back
                                </button>
                                <button
                                    type="submit"
                                    disabled={isProcessing || (paymentMethod === 'card' && !isFreeReservation && !stripe)}
                                    className="rounded-md bg-sbu px-5 py-2.5 text-sm font-medium text-white hover:bg-sbu-dark disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {isProcessing
                                        ? 'Processing…'
                                        : isFreeReservation ? 'Confirm reservation' : `Pay ${price}`}
                                </button>
                            </div>
                        </form>
                    )}
                </div>

                <aside className={`rounded-md border lg:sticky lg:top-20 ${t.border} ${t.surface}`}>
                    <h2 className={`border-b px-4 py-3 font-semibold ${t.border} ${t.heading}`}>Order summary</h2>
                    <dl className="space-y-2 px-4 py-3 text-sm">
                        {[
                            ['Lot', lotName],
                            ['Arrive', formatTime(startDateTime)],
                            ['Leave', formatTime(endDateTime)],
                            ['Vehicle', [vehicleInfo.year, vehicleInfo.make, vehicleInfo.model].filter(Boolean).join(' ')],
                            ['Plate', `${vehicleInfo.plateNumber} · ${vehicleInfo.stateProv || vehicleInfo.state}`],
                        ].map(([label, value]) => (
                            <div key={label} className="flex justify-between gap-4">
                                <dt className={t.muted}>{label}</dt>
                                <dd className={`text-right ${t.heading}`}>{value}</dd>
                            </div>
                        ))}
                    </dl>
                    <div className={`flex items-baseline justify-between border-t px-4 py-3 ${t.border}`}>
                        <span className={`text-sm ${t.muted}`}>Total</span>
                        <span className="text-right">
                            {isFreeReservation && !isParkingFree && (
                                <span className={`mr-2 text-sm line-through ${t.muted}`}>{price}</span>
                            )}
                            <span className={`text-2xl font-semibold tabular-nums ${t.heading}`}>
                                {isFreeReservation ? 'Free' : price}
                            </span>
                        </span>
                    </div>
                </aside>
            </div>
        </div>
    );
};

export default PaymentPage;
