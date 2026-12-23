import React, { useState, useEffect } from 'react';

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
const YEARS = Array.from({ length: 31 }, (_, i) => (new Date().getFullYear() + 1 - i).toString());

const LABELS = {
    plateNumber: 'License plate',
    stateProv: 'State',
    make: 'Make',
    model: 'Model',
    color: 'Color',
    bodyType: 'Body type',
    year: 'Year',
};
const REQUIRED = ['plateNumber', 'stateProv', 'make', 'model', 'color', 'bodyType'];

const validateField = (name, value = '') => {
    if (name === 'plateNumber') {
        const plate = value.trim();
        if (!plate) return 'Enter the license plate.';
        if (plate.length < 3 || plate.length > 10) return 'License plates are 3–10 characters.';
        return '';
    }
    if (REQUIRED.includes(name) && !value) return `Choose a ${LABELS[name].toLowerCase()}.`;
    return '';
};

const emptyCar = {
    plateNumber: '',
    stateProv: 'NY',
    make: '',
    model: '',
    color: '',
    bodyType: '',
    year: '',
};

const CarForm = ({ darkMode, initialData, onSubmit, onCancel, isProcessing }) => {
    const [carData, setCarData] = useState(emptyCar);
    const [touched, setTouched] = useState({});
    const [submitted, setSubmitted] = useState(false);

    useEffect(() => {
        if (initialData) {
            setCarData({
                plateNumber: initialData.plateNumber || '',
                stateProv: initialData.stateProv || 'NY',
                make: initialData.make || '',
                model: initialData.model || '',
                color: initialData.color || '',
                bodyType: initialData.bodyType || '',
                year: initialData.year || '',
            });
        }
    }, [initialData]);

    const errors = REQUIRED.reduce((all, field) => {
        const error = validateField(field, carData[field]);
        return error ? { ...all, [field]: error } : all;
    }, {});
    const visibleError = (field) => (touched[field] || submitted) ? errors[field] : '';

    const handleFieldChange = (field, value) => {
        setTouched(prev => ({ ...prev, [field]: true }));
        setCarData(prev => {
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
        setSubmitted(true);
        if (Object.keys(errors).length === 0) {
            onSubmit(carData);
        }
    };

    const labelClass = `mb-1.5 block text-sm font-medium ${darkMode ? 'text-gray-200' : 'text-gray-800'}`;
    const inputClass = (field) => `w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sbu/40 disabled:opacity-60 ${darkMode
        ? 'bg-gray-900 text-white border-gray-600'
        : 'bg-white text-gray-900 border-gray-300'
        } ${visibleError(field) ? 'border-red-500' : ''}`;

    const errorText = (field) => visibleError(field) && (
        <p id={`car-${field}-error`} className="mt-1 text-sm text-red-600">{visibleError(field)}</p>
    );

    const selectField = (field, options, placeholder, disabled = false) => (
        <div>
            <label htmlFor={`car-${field}`} className={labelClass}>
                {LABELS[field]}
                {!REQUIRED.includes(field) && <span className={`ml-1 font-normal ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>(optional)</span>}
            </label>
            <select
                id={`car-${field}`}
                value={carData[field]}
                onChange={(e) => handleFieldChange(field, e.target.value)}
                onBlur={() => setTouched(prev => ({ ...prev, [field]: true }))}
                disabled={isProcessing || disabled}
                aria-invalid={!!visibleError(field)}
                aria-describedby={visibleError(field) ? `car-${field}-error` : undefined}
                className={inputClass(field)}
            >
                <option value="">{placeholder}</option>
                {options.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
            {errorText(field)}
        </div>
    );

    const stateOptions = STATES.includes(carData.stateProv) || !carData.stateProv ? STATES : [carData.stateProv, ...STATES];

    return (
        <form onSubmit={handleSubmit} noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <label htmlFor="car-plateNumber" className={labelClass}>{LABELS.plateNumber}</label>
                    <input
                        type="text"
                        id="car-plateNumber"
                        value={carData.plateNumber}
                        onChange={(e) => handleFieldChange('plateNumber', e.target.value.toUpperCase())}
                        onBlur={() => setTouched(prev => ({ ...prev, plateNumber: true }))}
                        placeholder="ABC1234"
                        autoComplete="off"
                        disabled={isProcessing}
                        aria-invalid={!!visibleError('plateNumber')}
                        aria-describedby={visibleError('plateNumber') ? 'car-plateNumber-error' : undefined}
                        className={`${inputClass('plateNumber')} font-mono uppercase`}
                    />
                    {errorText('plateNumber')}
                </div>
                {selectField('stateProv', stateOptions, 'Select state')}
                {selectField('make', Object.keys(MODELS_BY_MAKE), 'Select make')}
                {selectField('model', MODELS_BY_MAKE[carData.make] || [], carData.make ? 'Select model' : 'Choose a make first', !carData.make)}
                {selectField('color', COLORS, 'Select color')}
                {selectField('bodyType', BODY_TYPES, 'Select body type')}
                {selectField('year', carData.year && !YEARS.includes(carData.year) ? [carData.year, ...YEARS] : YEARS, 'Not specified')}
            </div>

            <div className={`mt-5 -mx-5 -mb-4 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 border-t px-5 py-3 ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={isProcessing}
                    className={`rounded-md border px-4 py-2 text-sm font-medium disabled:opacity-60 ${darkMode ? 'border-gray-600 text-gray-200 hover:bg-gray-700' : 'border-gray-300 text-gray-800 hover:bg-gray-50'}`}
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={isProcessing}
                    className="rounded-md bg-sbu px-4 py-2 text-sm font-medium text-white hover:bg-sbu-dark disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {isProcessing ? 'Saving…' : initialData ? 'Save changes' : 'Add vehicle'}
                </button>
            </div>
        </form>
    );
};

export default CarForm;
