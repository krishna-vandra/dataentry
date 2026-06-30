const { pad2 } = require('./utils');

// Days: 0 = Sunday … 6 = Saturday
const DAYS = [0, 1, 2, 3, 4, 5, 6];

/**
 * Generate 7×24 hourly slots for a court.
 * Last slot of each day ends at "23:59" to match backend convention.
 */
function generateSlots(pricePerSlot) {
  const slots = [];

  for (const day of DAYS) {
    for (let hour = 0; hour < 24; hour++) {
      const startTime = `${pad2(hour)}:00`;
      const endTime = hour === 23 ? '23:59' : `${pad2(hour + 1)}:00`;

      slots.push({
        dayOfWeek: day,
        startTime,
        endTime,
        isActive: true,
        priceOverride: pricePerSlot,
      });
    }
  }

  return slots;
}

module.exports = { generateSlots };
