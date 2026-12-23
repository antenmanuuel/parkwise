// TP: this .jsx file's code was manipulated, optimized, and contributed to by ChatGPT (after the initial was written by Student) to provide clarity on bugs, modularize, and optimize/provide better solutions during the coding process.
// It was prompted to take the initial iteration/changes and modify/optimize it to adapt for more concise techniques to achieve the desired functionalities.
// It was also prompted to explain all changes in detail (completely studied/understood by the student) before the AI's optimized/modified version of the student changes/written code was added to the code file.
// Additionally, ChatGPT (with project and code context) modified the initial/previous iteration of code to be maximized for code readability as well as descriptive comments (for Instructor understanding).
// It can be credited that AI played a crucial role in heavily contributing/modifying/optimizing this entire file's code (after the initial changes were written by Student).
// Commits and pushes are executed after the final version have been made for the specific implementation changes during that coding session.

import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { CarService } from '../utils/api';
import BookingSteps from './BookingSteps';

const STATES = [
    'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
    'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
    'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
    'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
    'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'
];

const MODELS_BY_MAKE = {
    'Toyota': ['Camry', 'Corolla', 'RAV4', 'Highlander', 'Tacoma', 'Prius'],
    'Honda': ['Civic', 'Accord', 'CR-V', 'Pilot', 'Odyssey', 'Fit'],
    'Ford': ['F-150', 'Escape', 'Explorer', 'Mustang', 'Edge', 'Focus'],
    'Chevrolet': ['Silverado', 'Equinox', 'Malibu', 'Tahoe', 'Suburban', 'Traverse'],
    'Nissan': ['Altima', 'Rogue', 'Sentra', 'Pathfinder', 'Murano', 'Frontier'],
    'BMW': ['3 Series', '5 Series', 'X3', 'X5', '7 Series', 'X1'],
    'Mercedes': ['C-Class', 'E-Class', 'GLC', 'GLE', 'S-Class', 'A-Class'],
    'Audi': ['A4', 'Q5', 'A6', 'Q7', 'A3', 'Q3'],
    'Volkswagen': ['Jetta', 'Tiguan', 'Passat', 'Atlas', 'Golf', 'Taos'],
    'Hyundai': ['Elantra', 'Tucson', 'Santa Fe', 'Sonata', 'Kona', 'Palisade'],
    'Kia': ['Forte', 'Sportage', 'Sorento', 'Telluride', 'Soul', 'Seltos']
};

const COLORS = ['Black', 'White', 'Silver', 'Gray', 'Red', 'Blue', 'Green', 'Yellow', 'Brown', 'Orange'];
const BODY_TYPES = ['Sedan', 'SUV', 'Truck', 'Coupe', 'Hatchback', 'Van', 'Convertible', 'Wagon'];

const FIELD_LABELS = {
    plateNumber: 'License plate',
    state: 'State',
    make: 'Make',
    model: 'Model',
    color: 'Color',
    bodyType: 'Body type',
};

// Returns an error message for a field, or '' when valid
const validateField = (name, value = '') => {
    if (name === 'plateNumber') {
        const plate = value.trim();
        if (!plate) return 'Enter your license plate.';
        if (plate.length < 3 || plate.length > 10) return 'License plates are 3–10 characters.';
        return '';
    }
    if (name in FIELD_LABELS && !value) return `Choose a ${FIELD_LABELS[name].toLowerCase()}.`;
    return '';
};

const validateVehicle = (vehicle) => Object.keys(FIELD_LABELS).reduce((errors, field) => {
    const error = validateField(field, vehicle[field]);
    return error ? { ...errors, [field]: error } : errors;
}, {});

const CarInfoForm = ({ darkMode, lotName, permitType, onBackClick, onContinue, isAuthenticated, isSubmitting = false }) => {
    const [vehicleInfo, setVehicleInfo] = useState({
        plateNumber: '',
        state: 'NY',
        make: '',
        model: '',
        color: '',
        bodyType: '',
        year: ''
    });
    const [touched, setTouched] = useState({});
    const [formSubmitted, setFormSubmitted] = useState(false);
    const [saveCarInfo, setSaveCarInfo] = useState(true);

    // Saved vehicles for signed-in users
    const [userCars, setUserCars] = useState([]);
    const [loadingCars, setLoadingCars] = useState(false);
    const [showSavedCars, setShowSavedCars] = useState(true);
    const [selectedSavedCarId, setSelectedSavedCarId] = useState(null);
    const [carsError, setCarsError] = useState(null);

    const errors = validateVehicle(vehicleInfo);
    const visibleError = (field) => (touched[field] || formSubmitted) ? errors[field] : '';
    const availableModels = MODELS_BY_MAKE[vehicleInfo.make] || [];

    useEffect(() => {
        if (!isAuthenticated) return;

        const fetchUserCars = async () => {
            try {
                setLoadingCars(true);
                setCarsError(null);
                const response = await CarService.getUserCars();

                if (response.success && response.cars && response.cars.length > 0) {
                    setUserCars(response.cars);
                    setShowSavedCars(true);
                    setSelectedSavedCarId(response.cars[0]._id);
                } else {
                    setUserCars([]);
                    setShowSavedCars(false);
                }
            } catch (error) {
                console.error('Error fetching user cars:', error);
                setCarsError("We couldn't load your saved vehicles. Enter your vehicle below.");
                setUserCars([]);
                setShowSavedCars(false);
            } finally {
                setLoadingCars(false);
            }
        };

        fetchUserCars();
    }, [isAuthenticated]);

    const handleFieldChange = (field, value) => {
        setTouched(prev => ({ ...prev, [field]: true }));
        setVehicleInfo(prev => {
            const next = { ...prev, [field]: value };
            // Clear the model when it doesn't belong to the newly chosen make
            if (field === 'make' && prev.model && !(MODELS_BY_MAKE[value] || []).includes(prev.model)) {
                next.model = '';
            }
            return next;
        });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (isSubmitting) return;

        setFormSubmitted(true);
        if (Object.keys(errors).length > 0) return;

        onContinue({
            ...vehicleInfo,
            saveAsPrimary: saveCarInfo
        });
    };

    const handleContinueWithSavedCar = () => {
        const selectedCar = userCars.find(car => car._id === selectedSavedCarId);
        if (!selectedCar) return;
        onContinue({
            make: selectedCar.make,
            model: selectedCar.model,
            plateNumber: selectedCar.plateNumber,
            stateProv: selectedCar.stateProv,
            color: selectedCar.color,
            bodyType: selectedCar.bodyType,
            year: selectedCar.year,
            carId: selectedCar._id
        });
    };

    const t = {
        heading: darkMode ? 'text-white' : 'text-gray-900',
        body: darkMode ? 'text-gray-300' : 'text-gray-600',
        muted: darkMode ? 'text-gray-400' : 'text-gray-500',
        border: darkMode ? 'border-gray-700' : 'border-gray-200',
        divide: darkMode ? 'divide-gray-700' : 'divide-gray-200',
        surface: darkMode ? 'bg-gray-800' : 'bg-white',
        label: `mb-1.5 block text-sm font-medium ${darkMode ? 'text-gray-200' : 'text-gray-800'}`,
        secondaryButton: `rounded-md border px-4 py-2.5 text-sm font-medium ${darkMode ? 'border-gray-600 text-gray-200 hover:bg-gray-700' : 'border-gray-300 text-gray-800 hover:bg-gray-50'}`,
        primaryButton: 'rounded-md bg-sbu px-4 py-2.5 text-sm font-medium text-white hover:bg-sbu-dark disabled:cursor-not-allowed disabled:opacity-60',
    };
    const inputClass = (field) => `w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sbu/40 disabled:opacity-60 ${darkMode
        ? 'bg-gray-900 text-white border-gray-600'
        : 'bg-white text-gray-900 border-gray-300'
        } ${visibleError(field) ? 'border-red-500' : ''}`;

    const usingSavedCar = isAuthenticated && showSavedCars && userCars.length > 0;

    const selectField = (field, options, { placeholder, disabled = false } = {}) => (
        <div>
            <label htmlFor={field} className={t.label}>{FIELD_LABELS[field]}</label>
            <select
                id={field}
                value={vehicleInfo[field]}
                onChange={(e) => handleFieldChange(field, e.target.value)}
                onBlur={() => setTouched(prev => ({ ...prev, [field]: true }))}
                disabled={disabled}
                aria-invalid={!!visibleError(field)}
                aria-describedby={visibleError(field) ? `${field}-error` : undefined}
                className={inputClass(field)}
            >
                <option value="">{placeholder}</option>
                {options.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
            {visibleError(field) && <p id={`${field}-error`} className="mt-1 text-sm text-red-600">{visibleError(field)}</p>}
        </div>
    );

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
            <header className="mb-6 space-y-3">
                <button type="button" onClick={onBackClick} className={`text-sm hover:underline ${t.muted}`}>
                    ← Back to lot
                </button>
                <BookingSteps current={1} darkMode={darkMode} />
                <h1 className={`text-2xl md:text-3xl font-semibold tracking-tight ${t.heading}`}>Your vehicle</h1>
                <p className={t.body}>Parking enforcement looks up reservations by license plate.</p>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
                <div className="min-w-0">
                    {loadingCars && <p className={`text-sm ${t.muted}`}>Loading your saved vehicles…</p>}
                    {carsError && <p className="mb-4 text-sm text-red-600" role="alert">{carsError}</p>}

                    {usingSavedCar ? (
                        <section>
                            <div className="mb-3 flex items-baseline justify-between">
                                <h2 className={`font-semibold ${t.heading}`}>Saved vehicles</h2>
                                <button type="button" onClick={() => setShowSavedCars(false)} className="text-sm font-medium text-sbu hover:underline">
                                    Use a different vehicle
                                </button>
                            </div>
                            <ul className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`} role="radiogroup" aria-label="Saved vehicles">
                                {userCars.map(car => {
                                    const selected = selectedSavedCarId === car._id;
                                    return (
                                        <li key={car._id}>
                                            <button
                                                type="button"
                                                role="radio"
                                                aria-checked={selected}
                                                onClick={() => setSelectedSavedCarId(car._id)}
                                                className={`flex w-full items-center gap-3 border-l-2 px-4 py-3 text-left ${selected
                                                    ? `border-l-sbu ${darkMode ? 'bg-gray-700/40' : 'bg-gray-50'}`
                                                    : `border-l-transparent ${darkMode ? 'hover:bg-gray-700/30' : 'hover:bg-gray-50'}`
                                                    }`}
                                            >
                                                <span className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${selected ? 'border-sbu' : darkMode ? 'border-gray-500' : 'border-gray-400'}`}>
                                                    {selected && <span className="size-2 rounded-full bg-sbu" />}
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className={`block text-sm font-medium ${t.heading}`}>
                                                        {[car.year, car.make, car.model].filter(Boolean).join(' ')}
                                                    </span>
                                                    <span className={`block text-xs ${t.muted}`}>{[car.color, car.bodyType].filter(Boolean).join(' ')}</span>
                                                </span>
                                                <span className={`shrink-0 rounded border px-2 py-0.5 font-mono text-xs ${t.border} ${t.heading}`}>
                                                    {car.plateNumber} · {car.stateProv}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                            <div className="mt-6 flex justify-end gap-3">
                                <button type="button" onClick={onBackClick} className={t.secondaryButton}>Back</button>
                                <button
                                    type="button"
                                    onClick={handleContinueWithSavedCar}
                                    disabled={!selectedSavedCarId || isSubmitting}
                                    className={t.primaryButton}
                                >
                                    {isSubmitting ? 'Saving…' : 'Continue'}
                                </button>
                            </div>
                        </section>
                    ) : !loadingCars && (
                        <form onSubmit={handleSubmit} noValidate className={`rounded-md border p-5 ${t.border} ${t.surface}`}>
                            {isAuthenticated && userCars.length > 0 && (
                                <button type="button" onClick={() => setShowSavedCars(true)} className="mb-4 text-sm font-medium text-sbu hover:underline">
                                    ← Choose a saved vehicle
                                </button>
                            )}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="plateNumber" className={t.label}>{FIELD_LABELS.plateNumber}</label>
                                    <input
                                        type="text"
                                        id="plateNumber"
                                        value={vehicleInfo.plateNumber}
                                        onChange={(e) => handleFieldChange('plateNumber', e.target.value.toUpperCase())}
                                        onBlur={() => setTouched(prev => ({ ...prev, plateNumber: true }))}
                                        placeholder="ABC1234"
                                        autoComplete="off"
                                        aria-invalid={!!visibleError('plateNumber')}
                                        aria-describedby={visibleError('plateNumber') ? 'plateNumber-error' : undefined}
                                        className={`${inputClass('plateNumber')} font-mono uppercase`}
                                    />
                                    {visibleError('plateNumber') && <p id="plateNumber-error" className="mt-1 text-sm text-red-600">{visibleError('plateNumber')}</p>}
                                </div>
                                {selectField('state', STATES.includes(vehicleInfo.state) || !vehicleInfo.state ? STATES : [vehicleInfo.state, ...STATES], { placeholder: 'Select state' })}
                                {selectField('make', Object.keys(MODELS_BY_MAKE), { placeholder: 'Select make' })}
                                {selectField('model', availableModels, { placeholder: vehicleInfo.make ? 'Select model' : 'Choose a make first', disabled: !vehicleInfo.make })}
                                {selectField('color', COLORS, { placeholder: 'Select color' })}
                                {selectField('bodyType', BODY_TYPES, { placeholder: 'Select body type' })}
                            </div>

                            {isAuthenticated && (
                                <label className={`mt-5 flex items-center gap-2 text-sm ${t.body}`}>
                                    <input
                                        type="checkbox"
                                        checked={saveCarInfo}
                                        onChange={(e) => setSaveCarInfo(e.target.checked)}
                                        className="size-4 rounded accent-sbu"
                                    />
                                    Save this vehicle for future reservations
                                </label>
                            )}

                            <div className="mt-6 flex justify-end gap-3">
                                <button type="button" onClick={onBackClick} className={t.secondaryButton}>Back</button>
                                <button type="submit" disabled={isSubmitting} className={t.primaryButton}>
                                    {isSubmitting ? 'Saving…' : 'Continue to payment'}
                                </button>
                            </div>
                        </form>
                    )}
                </div>

                <aside className={`rounded-md border px-4 py-3 text-sm ${t.border} ${t.surface}`}>
                    <h2 className={`font-semibold ${t.heading}`}>Reservation</h2>
                    <dl className="mt-2 space-y-2">
                        <div className="flex justify-between gap-4">
                            <dt className={t.muted}>Lot</dt>
                            <dd className={t.heading}>{lotName}</dd>
                        </div>
                        {permitType && (
                            <div className="flex justify-between gap-4">
                                <dt className={t.muted}>Permit</dt>
                                <dd className={`text-right ${t.heading}`}>{permitType}</dd>
                            </div>
                        )}
                    </dl>
                </aside>
            </div>
        </div>
    );
};

export default CarInfoForm;

CarInfoForm.propTypes = {
    darkMode: PropTypes.bool,
    lotName: PropTypes.string,
    permitType: PropTypes.string,
    onBackClick: PropTypes.func.isRequired,
    onContinue: PropTypes.func.isRequired,
    isAuthenticated: PropTypes.bool,
    isSubmitting: PropTypes.bool
};

CarInfoForm.defaultProps = {
    darkMode: false,
    lotName: '',
    permitType: '',
    isAuthenticated: false,
    isSubmitting: false
};
