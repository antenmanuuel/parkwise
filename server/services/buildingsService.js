/**
 * Buildings Service - campus building locations and parking recommendations
 * Maps campus buildings to their coordinates and finds closest parking lots.
 * Building coordinates come from the campus map data (client/src/utils/sbuLocations.js),
 * checked against Mapbox Search; see data/sbuBuildings.json.
 */

const buildings = require('../data/sbuBuildings.json');

class BuildingsService {
  constructor() {
    // Keyed by normalized building name: { name, description, coordinates, aliases }
    this.buildings = buildings;
  }

  /**
   * Find a building by name or alias
   * @param {string} buildingName - Name or alias of the building
   * @returns {Object|null} - Building object or null if not found
   */
  findBuilding(buildingName) {
    const key = this.matchBuildingKey(buildingName);
    return key ? { key, ...this.buildings[key] } : null;
  }

  /**
   * Find the building whose key, name or alias appears in the text as whole words.
   * The longest matching term wins, so "west side dining" beats "west" and
   * "the library" doesn't match an unrelated alias by substring.
   * @param {string} text - Free text that may mention a building
   * @returns {string|null} - Building key or null if none found
   */
  matchBuildingKey(text) {
    const normalized = ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
    let bestKey = null;
    let bestLength = 0;

    for (const [key, building] of Object.entries(this.buildings)) {
      const terms = [key, building.name, ...building.aliases];
      for (const term of terms) {
        const normalizedTerm = term.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        if (normalizedTerm.length > bestLength && normalized.includes(` ${normalizedTerm} `)) {
          bestKey = key;
          bestLength = normalizedTerm.length;
        }
      }
    }

    return bestKey;
  }

  /**
   * Calculate distance between two coordinates using Haversine formula
   * @param {Object} coord1 - {latitude, longitude}
   * @param {Object} coord2 - {latitude, longitude}
   * @returns {number} - Distance in meters
   */
  calculateDistance(coord1, coord2) {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = coord1.latitude * Math.PI / 180;
    const φ2 = coord2.latitude * Math.PI / 180;
    const Δφ = (coord2.latitude - coord1.latitude) * Math.PI / 180;
    const Δλ = (coord2.longitude - coord1.longitude) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) *
      Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
  }

  /**
   * Find closest parking lots to a building
   * @param {string} buildingName - Name of the building
   * @param {Array} parkingLots - Array of parking lot objects from database
   * @param {number} maxResults - Maximum number of results to return
   * @returns {Array} - Array of closest parking lots with distances
   */
  findClosestParkingLots(buildingName, parkingLots, maxResults = 3) {
    const building = this.findBuilding(buildingName);
    if (!building) {
      return null;
    }

    // Calculate distances to all parking lots
    const lotsWithDistance = parkingLots
      .filter(lot => lot.location && lot.location.latitude && lot.location.longitude)
      .map(lot => {
        const distance = this.calculateDistance(
          building.coordinates,
          lot.location
        );

        return {
          ...lot.toObject ? lot.toObject() : lot,
          distanceFromBuilding: distance,
          walkingTimeMinutes: Math.ceil(distance / 80) // Assuming 80m/min walking speed
        };
      })
      .sort((a, b) => a.distanceFromBuilding - b.distanceFromBuilding)
      .slice(0, maxResults);

    return {
      building: building,
      closestLots: lotsWithDistance
    };
  }

  /**
   * Get all buildings list
   * @returns {Array} - Array of all buildings
   */
  getAllBuildings() {
    return Object.entries(this.buildings).map(([key, building]) => ({
      key,
      name: building.name,
      aliases: building.aliases
    }));
  }

  /**
   * Format distance for display
   * @param {number} distance - Distance in meters
   * @returns {string} - Formatted distance string
   */
  formatDistance(distance) {
    if (distance < 1000) {
      return `${Math.round(distance)}m`;
    } else {
      return `${(distance / 1000).toFixed(1)}km`;
    }
  }

  /**
   * Extract building name from user message
   * @param {string} message - User's message
   * @returns {string|null} - Detected building name or null
   */
  extractBuildingFromMessage(message) {
    return message ? this.matchBuildingKey(message) : null;
  }
}

module.exports = new BuildingsService();
