import React, { useState, useEffect } from 'react';
import { FaSlidersH } from 'react-icons/fa';
import { AuthService } from '../utils/api';
import { lotCode } from '../utils/lots';

// Rough travel speeds in feet per minute
const FEET_PER_MINUTE = { walking: 275, 'driving-traffic': 900, driving: 4400 };
const MODE_LABEL = { walking: 'walk', 'driving-traffic': 'bus', driving: 'drive' };

const travelMinutes = (spot, transportMode) => {
    if (typeof spot.distanceInFeet !== 'number') return null;
    return Math.max(1, Math.ceil(spot.distanceInFeet / (FEET_PER_MINUTE[transportMode] || FEET_PER_MINUTE.driving)));
};

const rateValue = (spot) => (spot.rateType === 'Hourly' ? spot.hourlyRate : spot.semesterRate);

const ResultsView = ({
    darkMode,
    nearbyParking,
    selectedParkingSpot,
    setSelectedParkingSpot,
    onViewDetails,
    transportMode = 'driving'
}) => {
    const [priceFilter, setPriceFilter] = useState('all');
    const [sortOrder, setSortOrder] = useState('nearest');
    const [permitFilter, setPermitFilter] = useState([]);
    const [showFilters, setShowFilters] = useState(false);
    const [userType, setUserType] = useState(null);

    useEffect(() => {
        const currentUser = AuthService.getCurrentUser();
        if (currentUser) setUserType(currentUser.userType);
    }, []);

    const t = {
        heading: darkMode ? 'text-white' : 'text-gray-900',
        body: darkMode ? 'text-gray-300' : 'text-gray-600',
        muted: darkMode ? 'text-gray-400' : 'text-gray-500',
        border: darkMode ? 'border-gray-700' : 'border-gray-200',
        divide: darkMode ? 'divide-gray-700' : 'divide-gray-200',
        select: `w-full rounded-md border px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-sbu/40 ${darkMode
            ? 'bg-gray-900 text-white border-gray-600'
            : 'bg-white text-gray-900 border-gray-300'
            }`,
    };

    const uniquePermitTypes = [...new Set(nearbyParking.flatMap(spot => spot.permitTypes || []))].sort();
    const filtersActive = priceFilter !== 'all' || sortOrder !== 'nearest' || permitFilter.length > 0;

    let filteredParking = [...nearbyParking];
    if (priceFilter === 'hourly') filteredParking = filteredParking.filter(spot => spot.rateType === 'Hourly');
    if (priceFilter === 'semester') filteredParking = filteredParking.filter(spot => spot.rateType === 'Permit-based');
    if (permitFilter.length > 0) {
        filteredParking = filteredParking.filter(spot => spot.permitTypes?.some(permit => permitFilter.includes(permit)));
    }
    if (sortOrder === 'nearest') filteredParking.sort((a, b) => a.distanceInFeet - b.distanceInFeet);
    if (sortOrder === 'cheapest') filteredParking.sort((a, b) => rateValue(a) - rateValue(b));
    if (sortOrder === 'most-open') filteredParking.sort((a, b) => b.availableSpots - a.availableSpots);

    const resetFilters = () => {
        setPriceFilter('all');
        setSortOrder('nearest');
        setPermitFilter([]);
    };

    const togglePermit = (permit) => {
        setPermitFilter(current => current.includes(permit)
            ? current.filter(p => p !== permit)
            : [...current, permit]);
    };

    return (
        <div className={t.heading}>
            {/* Toolbar */}
            <div className="flex items-center justify-between gap-3">
                <p className={`text-sm ${t.body}`}>
                    <span className={`font-medium ${t.heading}`}>{filteredParking.length}</span>
                    {' '}{filteredParking.length === 1 ? 'lot' : 'lots'}
                    {filteredParking.length !== nearbyParking.length && ` of ${nearbyParking.length}`}
                </p>
                <button
                    type="button"
                    onClick={() => setShowFilters(open => !open)}
                    aria-expanded={showFilters}
                    aria-controls="filter-panel"
                    className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm font-medium ${t.border} ${darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}`}
                >
                    <FaSlidersH className={`size-3.5 ${t.muted}`} aria-hidden="true" />
                    Filters{filtersActive && <span className="size-1.5 rounded-full bg-sbu" aria-label="active" />}
                </button>
            </div>

            {showFilters && (
                <div id="filter-panel" className={`mt-3 space-y-3 rounded-md border p-3 ${t.border}`}>
                    <div className="grid grid-cols-2 gap-3">
                        <label className="block">
                            <span className={`mb-1 block text-xs font-medium ${t.muted}`}>Rate</span>
                            <select value={priceFilter} onChange={e => setPriceFilter(e.target.value)} className={t.select}>
                                <option value="all">Any</option>
                                <option value="hourly">Hourly</option>
                                {userType !== 'visitor' && <option value="semester">Permit</option>}
                            </select>
                        </label>
                        <label className="block">
                            <span className={`mb-1 block text-xs font-medium ${t.muted}`}>Sort</span>
                            <select value={sortOrder} onChange={e => setSortOrder(e.target.value)} className={t.select}>
                                <option value="nearest">Nearest</option>
                                <option value="cheapest">Cheapest</option>
                                <option value="most-open">Most open spaces</option>
                            </select>
                        </label>
                    </div>
                    {uniquePermitTypes.length > 0 && (
                        <fieldset>
                            <legend className={`mb-1.5 text-xs font-medium ${t.muted}`}>Permit</legend>
                            <div className="flex flex-wrap gap-1.5">
                                {uniquePermitTypes.map(permit => {
                                    const active = permitFilter.includes(permit);
                                    return (
                                        <button
                                            key={permit}
                                            type="button"
                                            aria-pressed={active}
                                            onClick={() => togglePermit(permit)}
                                            className={`rounded border px-2 py-0.5 text-xs ${active
                                                ? 'border-sbu bg-sbu text-white'
                                                : `${t.border} ${t.body} ${darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}`
                                                }`}
                                        >
                                            {permit}
                                        </button>
                                    );
                                })}
                            </div>
                        </fieldset>
                    )}
                    {filtersActive && (
                        <button type="button" onClick={resetFilters} className="text-sm font-medium text-sbu hover:underline">
                            Reset filters
                        </button>
                    )}
                </div>
            )}

            {filteredParking.length === 0 ? (
                <div className={`mt-4 rounded-md border px-4 py-6 text-center text-sm ${t.border} ${t.body}`}>
                    No lots match these filters.{' '}
                    <button type="button" onClick={resetFilters} className="font-medium text-sbu hover:underline">Reset filters</button>
                </div>
            ) : (
                <ul className={`mt-3 -mx-4 max-h-[600px] overflow-y-auto divide-y border-t ${t.divide} ${t.border}`}>
                    {filteredParking.map(spot => {
                        const isSelected = selectedParkingSpot === spot.id;
                        const isFull = spot.availableSpots <= 0;
                        const minutes = travelMinutes(spot, transportMode);
                        const street = spot.address?.split(',')[0];

                        return (
                            <li
                                key={spot.id}
                                className={`border-l-2 ${isSelected
                                    ? `border-l-sbu ${darkMode ? 'bg-gray-700/40' : 'bg-gray-50'}`
                                    : 'border-l-transparent'
                                    }`}
                            >
                                <button
                                    type="button"
                                    disabled={isFull}
                                    onClick={() => setSelectedParkingSpot(spot.id)}
                                    aria-pressed={isSelected}
                                    className={`flex w-full items-start gap-3 px-4 py-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sbu/50 disabled:cursor-not-allowed disabled:opacity-60 ${isSelected ? '' : darkMode ? 'hover:bg-gray-700/30' : 'hover:bg-gray-50'}`}
                                >
                                    <span
                                        className={`flex h-7 min-w-7 shrink-0 items-center justify-center rounded-sm px-1 text-xs font-bold text-white ${isSelected ? 'bg-gray-900' : 'bg-sbu'}`}
                                        aria-hidden="true"
                                    >
                                        {lotCode(spot.name)}
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className={`flex items-center gap-1.5 text-sm font-medium ${t.heading}`}>
                                            {spot.name}
                                            {spot.isEV && (
                                                <span className={`rounded border px-1 text-[10px] font-semibold uppercase ${t.border} ${t.muted}`}>EV</span>
                                            )}
                                        </span>
                                        <span className={`block truncate text-xs ${t.muted}`}>
                                            {[street, spot.permitTypes?.join(', ')].filter(Boolean).join(' · ')}
                                        </span>
                                        <span className={`mt-0.5 block text-xs ${t.body}`}>
                                            {isFull ? 'Full' : `${spot.availableSpots.toLocaleString()} open`} · {spot.price}
                                        </span>
                                    </span>
                                    <span className="shrink-0 text-right tabular-nums">
                                        <span className={`block text-sm font-medium ${t.heading}`}>
                                            {minutes ? `${minutes} min` : '—'}
                                        </span>
                                        <span className={`block text-xs ${t.muted}`}>
                                            {MODE_LABEL[transportMode] || 'drive'} · {spot.distance}
                                        </span>
                                    </span>
                                </button>
                                {isSelected && !isFull && (
                                    <div className="px-4 pb-3 pl-14">
                                        <button
                                            type="button"
                                            onClick={() => onViewDetails(spot.id)}
                                            className="rounded-md bg-sbu px-3 py-1.5 text-sm font-medium text-white hover:bg-sbu-dark"
                                        >
                                            View details & reserve
                                        </button>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
};

export default ResultsView;
