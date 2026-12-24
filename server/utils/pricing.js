/**
 * Pricing rules for hourly lots.
 * client/src/utils/pricing.js mirrors these rules. Keep the two in sync.
 */

// Metered lots only charge between 7am and 7pm on weekdays
const METER_START_HOUR = 7;
const METER_END_HOUR = 19;
const MS_PER_HOUR = 60 * 60 * 1000;

const isWeekendDay = (date) => date.getDay() === 0 || date.getDay() === 6;

/** Hours between start and end that fall inside weekday metered hours. */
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

/**
 * Price of parking in an hourly lot. Reservations that start on a weekend are free.
 *
 * @param {Object} lot - Lot with hourlyRate and features
 * @param {Date|string} startTime
 * @param {Date|string} endTime
 * @returns {number} Price in dollars, rounded to cents
 */
const calculateHourlyPrice = (lot, startTime, endTime) => {
    const start = new Date(startTime);
    const end = new Date(endTime);
    if (isWeekendDay(start)) return 0;

    const isMetered = Boolean(lot.features && lot.features.isMetered);
    const hours = isMetered ? getMeteredHours(start, end) : (end - start) / MS_PER_HOUR;
    const rate = isMetered ? (lot.hourlyRate || 2.50) : (lot.hourlyRate || 0);
    return Math.round(Math.max(0, hours) * rate * 100) / 100;
};

module.exports = { calculateHourlyPrice, isWeekendDay };
