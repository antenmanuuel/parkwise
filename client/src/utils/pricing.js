/**
 * Parking prices shown in the UI.
 * server/utils/pricing.js decides the real charge. Keep the two in sync.
 */

const METER_START_HOUR = 7;
const METER_END_HOUR = 19;
const MS_PER_HOUR = 60 * 60 * 1000;

const isWeekendDay = (date) => date.getDay() === 0 || date.getDay() === 6;

const getMeteredHours = (start, end) => {
    let hours = 0;
    const day = new Date(start);
    day.setHours(0, 0, 0, 0);

    while (day < end) {
        if (!isWeekendDay(day)) {
            const open = new Date(day).setHours(METER_START_HOUR, 0, 0, 0);
            const close = new Date(day).setHours(METER_END_HOUR, 0, 0, 0);
            hours += Math.max(0, Math.min(end.getTime(), close) - Math.max(start.getTime(), open)) / MS_PER_HOUR;
        }
        day.setDate(day.getDate() + 1);
    }

    return hours;
};

// Lots from the API have a features object; Find Parking turns it into a list of labels
const isMeteredLot = (lot) => Array.isArray(lot.features)
    ? lot.features.includes('Metered Parking')
    : Boolean(lot.features?.isMetered);

/** Price of an hourly lot. Reservations that start on a weekend are free. */
export const calculateHourlyPrice = (lot, startTime, endTime) => {
    const start = new Date(startTime);
    const end = new Date(endTime);
    if (isNaN(start) || isNaN(end) || isWeekendDay(start)) return 0;

    const metered = isMeteredLot(lot);
    const hours = metered ? getMeteredHours(start, end) : (end - start) / MS_PER_HOUR;
    const rate = metered ? (lot.hourlyRate || 2.50) : (lot.hourlyRate || 0);
    return Math.round(Math.max(0, hours) * rate * 100) / 100;
};

/** Extra cost of moving a reservation's end time from currentEnd to newEnd. */
export const calculateExtensionPrice = (lot, startTime, currentEnd, newEnd) => {
    if (lot?.rateType !== 'Hourly') return 0;
    const difference = calculateHourlyPrice(lot, startTime, newEnd) - calculateHourlyPrice(lot, startTime, currentEnd);
    return Math.round(difference * 100) / 100;
};

/**
 * Price of a new reservation, and why it is free when it is.
 * hasLotPermit: the user holds a permit this lot accepts.
 * hasAnyPermit: the user holds any valid permit, which covers permit lots before 7am and after 4pm.
 */
export const getReservationPrice = (lot, startTime, endTime, { hasLotPermit = false, hasAnyPermit = false } = {}) => {
    const start = new Date(startTime);
    if (isWeekendDay(start)) return { price: 0, freeReason: 'Weekend parking is free' };
    if (hasLotPermit) return { price: 0, freeReason: 'Valid permit' };

    if (lot.rateType === 'Hourly') {
        const price = calculateHourlyPrice(lot, startTime, endTime);
        return { price, freeReason: price === 0 ? 'Outside metered hours (7am-7pm)' : '' };
    }

    const hour = start.getHours();
    if (hasAnyPermit && (hour < 7 || hour >= 16)) {
        return { price: 0, freeReason: hour < 7 ? 'Before 7AM with permit (Free)' : 'After 4PM with permit (Free)' };
    }
    return { price: lot.semesterRate || 0, freeReason: '' };
};

/** Whether a permit is active, paid for and not past its last day. */
export const isPermitValid = (permit) => {
    const lastDay = new Date(permit.endDate).setHours(23, 59, 59, 999);
    return permit.status === 'active' && ['paid', 'completed'].includes(permit.paymentStatus) && lastDay >= Date.now();
};
