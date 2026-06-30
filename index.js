const path = require('path');
const fse = require('fs-extra');
const config = require('./config');
const { logger, stats } = require('./logger');
const { readVenues } = require('./excel');
const { resolveLocation, createOwner, createVenue, createCourt, createBulkSlots } = require('./api');
const { generateSlots } = require('./slotGenerator');

const DRY_RUN = process.argv.includes('--dry-run');
const FAILED_OUTPUT = path.join(__dirname, 'failed_rows.json');

async function migrateVenue(venue) {
  logger.info(`[${venue.srNo}] Processing: ${venue.name}`);

  // ── Step 1: Resolve location ────────────────────────────────────────────
  logger.progress(`[${venue.srNo}] Geocoding "${venue.gmapsSearch || venue.place}"...`);
  const location = await resolveLocation(venue);

  if (!location || (!location.latitude && !location.longitude)) {
    throw new Error(
      `Geocode failed — no coordinates for "${venue.gmapsSearch || venue.place}"`
    );
  }

  logger.info(
    `[${venue.srNo}] Location: lat=${location.latitude}, lng=${location.longitude}, city=${location.city}`
  );

  if (DRY_RUN) {
    logger.warn(`[${venue.srNo}] DRY RUN — skipping API writes`);
    stats.venuesCreated++;
    stats.courtsCreated += venue.courtCount;
    stats.slotsCreated += venue.courtCount;
    return;
  }

  // ── Step 2: Create owner ────────────────────────────────────────────────
  logger.progress(`[${venue.srNo}] Creating owner "${venue.ownerName || 'Unknown'}"...`);
  const owner = await createOwner(venue.ownerName, venue.ownerPhone, venue.ownerEmail);
  const ownerId = owner?.id;
  if (ownerId) {
    logger.success(`[${venue.srNo}] Owner created → ${ownerId}`);
  } else {
    logger.warn(`[${venue.srNo}] Owner creation returned no ID — venue will have no owner`);
  }

  // ── Step 3: Create venue ────────────────────────────────────────────────
  logger.progress(`[${venue.srNo}] Creating venue...`);
  const createdVenue = await createVenue(venue, location, ownerId);
  const venueId = createdVenue?.id;

  if (!venueId) {
    throw new Error('Create venue returned no ID');
  }

  stats.venuesCreated++;
  logger.success(`[${venue.srNo}] Venue created → ${venueId}`);

  // ── Steps 3+: Courts + Slots (sequential per court) ────────────────────
  const pricePerSlot = config.DEFAULT_PRICE_PER_SLOT;

  for (let n = 1; n <= venue.courtCount; n++) {
    logger.progress(`[${venue.srNo}] Creating Court ${n}/${venue.courtCount}...`);

    // Step 4: Create court
    const court = await createCourt(venueId, n, pricePerSlot);
    const courtId = court?.id;

    if (!courtId) {
      logger.error(`[${venue.srNo}] Court ${n} returned no ID — skipping slots for this court`);
      continue;
    }

    stats.courtsCreated++;
    logger.success(`[${venue.srNo}] Court ${n} created → ${courtId}`);

    // Step 5: Bulk create slots for this court
    logger.progress(`[${venue.srNo}] Creating 24×7 slots for Court ${n}...`);
    const slots = generateSlots(pricePerSlot);
    await createBulkSlots(courtId, slots);

    stats.slotsCreated++;
    logger.success(`[${venue.srNo}] Slots created for Court ${n} (${slots.length} slots)`);
  }
}

async function main() {
  if (DRY_RUN) {
    logger.warn('═══ DRY RUN MODE — no data will be written ═══');
  }

  logger.info(`Base URL : ${config.BASE_URL}`);
  logger.info(`Excel    : ${config.EXCEL_FILE} / sheet "${config.EXCEL_SHEET}"`);
  logger.info(`Filter   : ONLY_COMPLETED=${config.ONLY_COMPLETED}, SKIP_EXISTING=${config.SKIP_EXISTING}`);

  // Load rows from Excel
  let venues;
  try {
    venues = readVenues();
  } catch (err) {
    logger.error(`Failed to read Excel: ${err.message}`);
    process.exit(1);
  }

  stats.totalRows = venues.length;
  logger.info(`Loaded ${venues.length} venue rows to process`);

  if (venues.length === 0) {
    logger.warn('No rows to process. Check ONLY_COMPLETED / SKIP_EXISTING settings.');
    process.exit(0);
  }

  // Process each venue — continue on error
  for (const venue of venues) {
    try {
      await migrateVenue(venue);
    } catch (err) {
      const reason = err.response?.data?.message || err.message;
      logger.error(`[${venue.srNo}] ${venue.name} — FAILED: ${reason}`);
      logger.addFailed(venue, reason);
    }
    console.log(); // blank line between venues for readability
  }

  // Save failed rows to file
  if (stats.failed.length) {
    await fse.writeJson(FAILED_OUTPUT, stats.failed, { spaces: 2 });
    logger.warn(`Failed rows saved to: ${FAILED_OUTPUT}`);
  }

  logger.printSummary();
}

main().catch((err) => {
  logger.error(`Unhandled error: ${err.message}`);
  process.exit(1);
});
