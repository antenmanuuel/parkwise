/**
 * Short code shown on a lot's map/list "sign": "Lot 5A" -> "5A", "Lake Drive" -> "LD"
 * @param {string} name - Lot name
 * @returns {string}
 */
export const lotCode = (name) => {
    const match = name.match(/^Lot (\w+)/);
    if (match) return match[1];
    return name.split(/\s+/).slice(0, 3).map(word => word[0]).join('').toUpperCase();
};
