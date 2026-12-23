/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useEffect, useMemo } from 'react';
import { FaCar, FaWalking, FaBus } from 'react-icons/fa';
import ReactMapGL, { Marker, NavigationControl, Source, Layer } from 'react-map-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { MAPBOX_TOKEN } from '../utils/env';
import { lotCode } from '../utils/lots';
import ParkingForecast from './ParkingForecast';
import BookingSteps from './BookingSteps';

const TRAVEL_MODES = [
    { mode: 'driving', label: 'Car', verb: 'drive', icon: FaCar },
    { mode: 'walking', label: 'Walk', verb: 'walk', icon: FaWalking },
    { mode: 'driving-traffic', label: 'Bus', verb: 'bus', icon: FaBus },
];

// Lot descriptions carry a data-source note about estimated capacity; it's shown as a footnote instead
const CAPACITY_NOTE = /\s*Space count is an estimate[^.]*\.?[^.]*\.$/;

const isFreeCost = (cost) => cost === '$0.00' || /^free/i.test(cost);

const LotDetailsView = ({
    darkMode,
    lot,
    onBackClick,
    onReserve,
    startDateTime,
    endDateTime,
    duration,
    destination,
    transportMode = 'driving'
}) => {
    const [localTransportMode, setLocalTransportMode] = useState(transportMode);
    const [route, setRoute] = useState(null);
    const [routeDistance, setRouteDistance] = useState(null);
    const [routeDuration, setRouteDuration] = useState(null);
    const [isLoading, setIsLoading] = useState(false);

    // Fetch directions from the Mapbox API for the selected travel mode
    useEffect(() => {
        const fetchRoute = async () => {
            if (!destination || !lot) return;

            setIsLoading(true);
            try {
                const start = `${lot.coordinates[1]},${lot.coordinates[0]}`;
                const end = `${destination.coordinates[1]},${destination.coordinates[0]}`;
                const response = await fetch(
                    `https://api.mapbox.com/directions/v5/mapbox/${localTransportMode}/${start};${end}?` +
                    `alternatives=false&geometries=geojson&overview=full&steps=false&` +
                    `access_token=${MAPBOX_TOKEN}`
                );
                const data = await response.json();

                if (data.routes && data.routes.length > 0) {
                    const routeData = data.routes[0];
                    setRoute({ type: 'Feature', properties: {}, geometry: routeData.geometry });

                    const distanceInFeet = Math.round(routeData.distance * 3.28084);
                    setRouteDistance(distanceInFeet > 1000
                        ? `${(distanceInFeet / 5280).toFixed(2)} mi`
                        : `${distanceInFeet} ft`);
                    setRouteDuration(Math.max(1, Math.round(routeData.duration / 60)));
                }
            } catch (error) {
                console.error(`Error fetching ${localTransportMode} route:`, error);
                setRoute(null);
            } finally {
                setIsLoading(false);
            }
        };

        fetchRoute();
    }, [lot, destination, MAPBOX_TOKEN, localTransportMode]);

    // Straight line between lot and destination, used until a route loads
    const simpleLine = useMemo(() => {
        if (!destination || !lot) return null;
        return {
            type: 'Feature',
            properties: {},
            geometry: {
                type: 'LineString',
                coordinates: [
                    [lot.coordinates[1], lot.coordinates[0]],
                    [destination.coordinates[1], destination.coordinates[0]]
                ]
            }
        };
    }, [lot, destination]);

    // Frame the lot and the destination together
    const initialViewState = useMemo(() => {
        if (!lot) return null;
        const [lotLat, lotLng] = lot.coordinates;
        if (!destination) return { latitude: lotLat, longitude: lotLng, zoom: 16 };
        const [destLat, destLng] = destination.coordinates;
        return {
            bounds: [
                [Math.min(lotLng, destLng), Math.min(lotLat, destLat)],
                [Math.max(lotLng, destLng), Math.max(lotLat, destLat)]
            ],
            fitBoundsOptions: { padding: 70, maxZoom: 17 }
        };
    }, [lot, destination]);

    const handleReserveClick = () => {
        const defaultPermitType = lot.permitTypes && lot.permitTypes.length > 0
            ? lot.permitTypes[0].trim()
            : 'Standard';
        onReserve(lot.id, defaultPermitType);
    };

    const isMetered = lot?.features?.includes('Metered Parking');

    // Estimated cost for the selected time window
    const estimatedCost = useMemo(() => {
        if (!lot || !duration) return '$0.00';

        // Free parking on weekends for all lot types ("Sat, Oct 18, 10:00 AM")
        if (startDateTime && /^(Sat|Sun),/.test(startDateTime)) {
            return 'Free on weekends';
        }

        if (lot.isEV) {
            const evRate = lot.evChargingRate || 1.86;
            let chargingHours = Math.max(parseFloat(duration), lot.evMinimumHours || 1);
            chargingHours = Math.min(chargingHours, lot.evMaximumHours || 24);
            return `$${(chargingHours * evRate).toFixed(2)}`;
        }

        const to24Hour = (match) => {
            let hour = parseInt(match[1]);
            if (match[3] === 'PM' && hour < 12) hour += 12;
            if (match[3] === 'AM' && hour === 12) hour = 0;
            return hour + parseInt(match[2]) / 60;
        };
        const startMatch = startDateTime?.match(/(\d+):(\d+)\s*([AP]M)/);
        const endMatch = endDateTime?.match(/(\d+):(\d+)\s*([AP]M)/);

        if (lot.rateType === 'Hourly') {
            if (!startMatch || !endMatch || !isMetered) {
                return `$${(parseFloat(duration) * lot.hourlyRate).toFixed(2)}`;
            }
            // Metered lots only charge between 7 AM and 7 PM
            const billableHours = Math.max(0, Math.min(to24Hour(endMatch), 19) - Math.max(to24Hour(startMatch), 7));
            return `$${(billableHours * lot.hourlyRate).toFixed(2)}`;
        }

        // Permit-based lots are free before 7 AM and after 4 PM on weekdays with any permit
        if (lot.rateType === 'Permit-based' && startMatch) {
            const startHour = to24Hour(startMatch);
            if (startHour < 7 || startHour >= 16) return '$0.00';
        }

        return lot.price;
    }, [lot, duration, startDateTime, endDateTime]);

    const costNote = (() => {
        if (!lot) return '';
        if (/^free on weekends/i.test(estimatedCost)) return 'All lots are free on Saturdays and Sundays.';
        if (lot.isEV) return `EV charging at $${lot.evChargingRate || 1.86}/hr, 1-hour minimum.`;
        if (lot.rateType === 'Hourly') {
            if (isMetered) return `$${Number(lot.hourlyRate).toFixed(2)}/hr, charged only between 7 AM and 7 PM.`;
            return `$${Number(lot.hourlyRate).toFixed(2)}/hr × ${duration}.`;
        }
        if (isFreeCost(estimatedCost)) return 'Permit lots are free before 7 AM and after 4 PM on weekdays.';
        return `Requires a valid ${lot.permitTypes?.join(' or ') || ''} permit.`;
    })();

    if (!lot) return null;

    const t = {
        heading: darkMode ? 'text-white' : 'text-gray-900',
        body: darkMode ? 'text-gray-300' : 'text-gray-600',
        muted: darkMode ? 'text-gray-400' : 'text-gray-500',
        border: darkMode ? 'border-gray-700' : 'border-gray-200',
        divide: darkMode ? 'divide-gray-700' : 'divide-gray-200',
        surface: darkMode ? 'bg-gray-800' : 'bg-white',
    };

    const street = lot.address?.split(',')[0];
    const description = lot.description?.replace(CAPACITY_NOTE, '').trim();
    const capacityIsEstimate = CAPACITY_NOTE.test(lot.description || '');
    const travel = TRAVEL_MODES.find(option => option.mode === localTransportMode) || TRAVEL_MODES[0];
    const features = [
        lot.isEV && 'EV charging',
        isMetered && 'Pay-by-plate',
        lot.features?.includes('Accessible Parking') && 'Accessible spaces',
    ].filter(Boolean);
    const isFree = isFreeCost(estimatedCost);

    const rules = [
        'Free for everyone on Saturdays and Sundays.',
        lot.rateType === 'Permit-based' && 'Free before 7 AM and after 4 PM on weekdays with any valid permit.',
        isMetered && 'Metered: charged 7 AM–7 PM on weekdays only.',
        lot.isEV && `EV charging: $${lot.evChargingRate || 1.86}/hr (1-hour minimum), plus $${lot.idleChargingFee || 2.50}/hr if you stay after charging finishes (30-minute grace period).`,
    ].filter(Boolean);

    const summaryRows = [
        destination && ['Destination', destination.name],
        ['Arrive', startDateTime || '—'],
        ['Leave', endDateTime || '—'],
        ['Duration', duration || '—'],
    ].filter(Boolean);

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
            <header className="mb-6">
                <button type="button" onClick={onBackClick} className={`text-sm hover:underline ${t.muted}`}>
                    ← Back to results
                </button>
                <div className="mt-3"><BookingSteps current={0} darkMode={darkMode} /></div>
                <div className="mt-3 flex items-center gap-3">
                    <span className="flex h-9 min-w-9 items-center justify-center rounded-sm bg-sbu px-1.5 text-sm font-bold text-white" aria-hidden="true">
                        {lotCode(lot.name)}
                    </span>
                    <h1 className={`text-2xl md:text-3xl font-semibold tracking-tight ${t.heading}`}>{lot.name}</h1>
                </div>
                <p className={`mt-1 ${t.body}`}>
                    {[street, lot.permitTypes?.join(', ')].filter(Boolean).join(' · ')}
                </p>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
                <div className="min-w-0 space-y-6">
                    {/* Map and route */}
                    <section>
                        {destination && (
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                                <p className={`text-sm ${t.body}`} aria-live="polite">
                                    {isLoading || !routeDistance
                                        ? 'Finding a route…'
                                        : <><span className={`font-medium ${t.heading}`}>{routeDuration} min {travel.verb}</span> · {routeDistance} to {destination.name}</>}
                                </p>
                                <div role="group" aria-label="Travel mode" className={`inline-flex rounded-md border p-0.5 ${t.border} ${t.surface}`}>
                                    {TRAVEL_MODES.map(option => (
                                        <button
                                            key={option.mode}
                                            type="button"
                                            aria-pressed={localTransportMode === option.mode}
                                            onClick={() => setLocalTransportMode(option.mode)}
                                            className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium transition-colors ${localTransportMode === option.mode
                                                ? (darkMode ? 'bg-gray-100 text-gray-900' : 'bg-gray-900 text-white')
                                                : `${t.body} ${darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-100'}`
                                                }`}
                                        >
                                            <option.icon className="size-3.5" aria-hidden="true" />
                                            {option.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                        <div className={`h-[420px] overflow-hidden rounded-md border ${t.border}`}>
                            <ReactMapGL
                                key={`lot-map-${lot.id}`}
                                mapboxAccessToken={MAPBOX_TOKEN}
                                initialViewState={initialViewState}
                                style={{ width: '100%', height: '100%' }}
                                mapStyle="mapbox://styles/mapbox/outdoors-v12"
                            >
                                <NavigationControl position="top-right" />

                                {destination && (route || simpleLine) && (
                                    <Source key={`route-${localTransportMode}`} id="lot-route" type="geojson" data={route || simpleLine}>
                                        <Layer
                                            id="lot-route-line"
                                            type="line"
                                            paint={{
                                                'line-color': '#990000',
                                                'line-width': 4,
                                                'line-opacity': route ? 0.85 : 0.5,
                                                'line-dasharray': localTransportMode === 'walking' || !route ? [0.5, 1.5] : [1, 0]
                                            }}
                                        />
                                    </Source>
                                )}

                                <Marker longitude={lot.coordinates[1]} latitude={lot.coordinates[0]}>
                                    <span className="flex h-7 min-w-7 items-center justify-center rounded-sm bg-sbu px-1.5 text-xs font-bold text-white ring-2 ring-white">
                                        {lotCode(lot.name)}
                                    </span>
                                </Marker>

                                {destination && (
                                    <Marker
                                        longitude={destination.coordinates[1]}
                                        latitude={destination.coordinates[0]}
                                        color="#111827"
                                    />
                                )}
                            </ReactMapGL>
                        </div>
                    </section>

                    {/* Lot facts */}
                    <section>
                        <h2 className={`text-lg font-semibold ${t.heading}`}>About this lot</h2>
                        <dl className={`mt-3 divide-y rounded-md border text-sm ${t.border} ${t.divide} ${t.surface}`}>
                            {[
                                ['Spaces open', `${lot.availableSpaces.toLocaleString()} of ${lot.totalSpaces.toLocaleString()}${capacityIsEstimate ? ' (estimated)' : ''}`],
                                ['Permits', lot.permitTypes?.join(', ') || 'None'],
                                ['Rate', lot.price],
                                ['Features', features.join(' · ') || 'Standard parking'],
                            ].map(([label, value]) => (
                                <div key={label} className="grid grid-cols-[120px_1fr] gap-4 px-4 py-3">
                                    <dt className={t.muted}>{label}</dt>
                                    <dd className={t.heading}>{value}</dd>
                                </div>
                            ))}
                        </dl>
                        {description && <p className={`mt-3 text-sm ${t.body}`}>{description}</p>}

                        <h3 className={`mt-6 text-sm font-semibold ${t.heading}`}>When you pay</h3>
                        <ul className={`mt-2 list-disc space-y-1 pl-5 text-sm ${t.body}`}>
                            {rules.map(rule => <li key={rule}>{rule}</li>)}
                        </ul>

                        {capacityIsEstimate && (
                            <p className={`mt-4 text-xs ${t.muted}`}>
                                SBU doesn't publish lot capacities; the space count is estimated from the lot's outline on the official parking map.
                            </p>
                        )}
                    </section>

                    {startDateTime && <ParkingForecast darkMode={darkMode} lot={lot} />}
                </div>

                {/* Reservation summary */}
                <aside className={`rounded-md border lg:sticky lg:top-20 ${t.border} ${t.surface}`}>
                    <div className={`border-b px-4 py-3 ${t.border}`}>
                        <h2 className={`font-semibold ${t.heading}`}>Your reservation</h2>
                    </div>
                    <dl className="space-y-2 px-4 py-3 text-sm">
                        {summaryRows.map(([label, value]) => (
                            <div key={label} className="flex justify-between gap-4">
                                <dt className={t.muted}>{label}</dt>
                                <dd className={`text-right ${t.heading}`}>{value}</dd>
                            </div>
                        ))}
                    </dl>
                    <div className={`border-t px-4 py-3 ${t.border}`}>
                        <div className="flex items-baseline justify-between">
                            <span className={`text-sm ${t.muted}`}>Estimated cost</span>
                            <span className={`text-2xl font-semibold tabular-nums ${t.heading}`}>
                                {isFree ? 'Free' : estimatedCost}
                            </span>
                        </div>
                        <p className={`mt-1 text-xs ${t.muted}`}>{costNote}</p>
                    </div>
                    <div className="px-4 pb-4">
                        <button
                            type="button"
                            onClick={handleReserveClick}
                            className="w-full rounded-md bg-sbu px-4 py-2.5 text-sm font-medium text-white hover:bg-sbu-dark"
                        >
                            Continue
                        </button>
                        <p className={`mt-2 text-center text-xs ${t.muted}`}>
                            Next: confirm your vehicle{isFree ? '' : ' and pay'}.
                        </p>
                    </div>
                </aside>
            </div>
        </div>
    );
};

export default LotDetailsView;
