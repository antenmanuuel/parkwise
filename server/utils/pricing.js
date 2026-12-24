/**
 * Pricing rules for hourly lots.
 * client/src/utils/pricing.js mirrors these rules. Keep the two in sync.
 */

// Metered lots only charge between 7am and 7pm on weekdays
const METER_START_HOUR = 7;
const METER_END_HOUR = 19;
const MS_PER_HOUR = 60 * 60 * 1000;
const MAX_RESERVATION_DAYS = 7;

const isWeekendDay = (date) => date.getDay() === 0 || date.getDay() === 6;

/** Weekday hours between start and end that fall between openHour and closeHour. */
const getWeekdayHours = (start, end, openHour, closeHour) => {
    let hours = 0;
    const day = new Date(start);
    day.setHours(0, 0, 0, 0);

    while (day < end) {
        if (!isWeekendDay(day)) {
            const open = new Date(day).setHours(openHour, 0, 0, 0);
            const close = new Date(day).setHours(closeHour, 0, 0, 0);
            hours += Math.max(0, Math.min(end.getTime(), close) - Math.max(start.getTime(), open)) / MS_PER_HOUR;
        }
        day.setDate(day.getDate() + 1);
    }

    return hours;
};

/** Whether the whole period is on a weekend, when all parking is free. */
const isWeekendOnly = (startTime, endTime) => getWeekdayHours(new Date(startTime), new Date(endTime), 0, 24) === 0;

/** Whether a period runs forwards and is no longer than a reservation may be. */
const isValidPeriod = (startTime, endTime) => {
    const length = new Date(endTime) - new Date(startTime);
    return length > 0 && length <= MAX_RESERVATION_DAYS * 24 * MS_PER_HOUR;
};

/**
 * Price of parking in an hourly lot. Weekend hours are free.
 *
 * @param {Object} lot - Lot with hourlyRate and features
 * @param {Date|string} startTime
 * @param {Date|string} endTime
 * @returns {number} Price in dollars, rounded to cents
 */
const calculateHourlyPrice = (lot, startTime, endTime) => {
    const start = new Date(startTime);
    const end = new Date(endTime);
    const isMetered = Boolean(lot.features && lot.features.isMetered);
    const hours = isMetered
        ? getWeekdayHours(start, end, METER_START_HOUR, METER_END_HOUR)
        : getWeekdayHours(start, end, 0, 24);
    const rate = isMetered ? (lot.hourlyRate || 2.50) : (lot.hourlyRate || 0);
    return Math.round(hours * rate * 100) / 100;
};

module.exports = { calculateHourlyPrice, isWeekendOnly, isValidPeriod, MAX_RESERVATION_DAYS };
