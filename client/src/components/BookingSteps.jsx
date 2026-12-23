import React from 'react';

const STEPS = ['Lot', 'Vehicle', 'Payment', 'Confirmed'];

/**
 * Step indicator for the Find Parking booking flow.
 * @param {number} current - Index of the active step in STEPS
 */
const BookingSteps = ({ current, darkMode }) => (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm" aria-label="Booking progress">
        {STEPS.map((step, index) => {
            const state = index < current ? 'done' : index === current ? 'current' : 'upcoming';
            return (
                <li key={step} className="flex items-center gap-2" aria-current={state === 'current' ? 'step' : undefined}>
                    {index > 0 && <span className={darkMode ? 'text-gray-600' : 'text-gray-300'} aria-hidden="true">—</span>}
                    <span
                        className={`flex size-5 items-center justify-center rounded-full text-[11px] font-semibold ${state === 'current'
                            ? 'bg-sbu text-white'
                            : state === 'done'
                                ? (darkMode ? 'bg-gray-600 text-white' : 'bg-gray-800 text-white')
                                : (darkMode ? 'border border-gray-600 text-gray-400' : 'border border-gray-300 text-gray-500')
                            }`}
                    >
                        {state === 'done' ? '✓' : index + 1}
                    </span>
                    <span className={state === 'current'
                        ? `font-medium ${darkMode ? 'text-white' : 'text-gray-900'}`
                        : darkMode ? 'text-gray-400' : 'text-gray-500'}
                    >
                        {step}
                    </span>
                </li>
            );
        })}
    </ol>
);

export default BookingSteps;
