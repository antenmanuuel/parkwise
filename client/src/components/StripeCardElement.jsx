// TP: this .jsx file's code was heavily manipulated, optimized, and contributed to by ChatGPT (after the initial was written by Students via Pair Programming) to provide clarity on bugs, modularize, and optimize/provide better solutions during the coding process. 
// It was given context for stripe docs and prompted to take the initial student iteration/changes and modify/optimize it to adapt for more concise techniques to achieve the desired functionalities.
// It was also prompted to explain all changes in detail (completely studied/understood by the student) before the AI's optimized/modified version of the student written code was added to the code file. 
// Additionally, ChatGPT (with project and code context) modified the initial/previous iteration of code to be maximized for code readability as well as descriptive comments (for Instructor understanding). 
// It can be credited that AI played a crucial role in heavily contributing/modifying/optimizing this entire file's code (after the initial changes were written by Student). 
// Commits and pushes are executed after the final version have been made for the specific implementation changes during that coding session. 

// Additional Reference: Stripe API Docs

import React, { useState } from 'react';
import { CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { FaLock } from 'react-icons/fa';
import { getTheme } from '../utils/theme';

const StripeCardElement = ({ darkMode, onPaymentMethodCreated, buttonText = 'Save Card' }) => {
    const stripe = useStripe();
    const elements = useElements();
    const [error, setError] = useState(null);
    const [cardComplete, setCardComplete] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [saveCard, setSaveCard] = useState(true);

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!stripe || !elements) {
            // This is basically that Stripe.js has not loaded yet. Disable form submission until it's loaded
            return;
        }

        if (error) {
            elements.getElement('card').focus();
            return;
        }

        if (cardComplete) {
            setProcessing(true);
        }

        const cardElement = elements.getElement(CardElement);

        try {
            const { error, paymentMethod } = await stripe.createPaymentMethod({
                type: 'card',
                card: cardElement,
            });

            if (error) {
                setError(error.message);
                setProcessing(false);
                return;
            }

            // Pass the payment method to the parent component along with save preference
            onPaymentMethodCreated(paymentMethod, saveCard);
        } catch (err) {
            console.error('Error creating payment method:', err);
            setError('An unexpected error occurred. Please try again later.');
            setProcessing(false);
        }
    };

    const handleCardChange = (event) => {
        setError(event.error ? event.error.message : '');
        setCardComplete(event.complete);
    };

    const t = getTheme(darkMode);
    const cardOptions = {
        style: {
            base: {
                fontSize: '15px',
                fontFamily: 'ui-sans-serif, system-ui, sans-serif',
                color: darkMode ? '#ffffff' : '#111827',
                '::placeholder': { color: '#9ca3af' },
            },
            invalid: { color: '#dc2626', iconColor: '#dc2626' },
        },
    };

    return (
        <form onSubmit={handleSubmit} className="w-full">
            <label className={t.label}>Card details</label>
            <div className={`rounded-md border px-3 py-2.5 ${darkMode ? 'bg-gray-900 border-gray-600' : 'bg-white border-gray-300'} ${error ? 'border-red-500' : ''}`}>
                <CardElement options={cardOptions} onChange={handleCardChange} />
            </div>
            {error && <p className="mt-1 text-sm text-red-600" role="alert">{error}</p>}

            <label className={`mt-3 flex items-center gap-2 text-sm ${t.body}`}>
                <input
                    type="checkbox"
                    checked={saveCard}
                    onChange={() => setSaveCard(!saveCard)}
                    className="size-4 rounded accent-sbu"
                />
                Save this card for future payments
            </label>
            <p className={`mt-1 flex items-center gap-1.5 text-xs ${t.muted}`}>
                <FaLock className="size-3" aria-hidden="true" /> Card details go straight to Stripe and never touch our servers.
            </p>

            <button
                type="submit"
                disabled={processing || !stripe || !cardComplete}
                className={`mt-4 w-full ${t.btn.primary}`}
            >
                {processing ? 'Processing…' : buttonText}
            </button>
        </form>
    );
};

export default StripeCardElement;