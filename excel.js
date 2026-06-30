const XLSX = require('xlsx');
const path = require('path');
const { cell, parseCourtCount, normalizePhone, normalizeOwnerName } = require('./utils');
const config = require('./config');

// Column indices in "Vendor List" sheet (0-based)
const COL = {
  DATE: 0,
  SR_NO: 1,
  NAME: 2,        // "F" — venue name
  PLACE: 3,       // address / area
  OWNER: 4,
  PHONE: 5,
  EMAIL: 6,
  BP: 7,          // B/P notation like "B-2, P-3"
  CRICKET_BOX: 8, // Cricket Box Count
  TENNIS: 9,
  PICKLEBALL: 10,
  GMAPS: 11,      // Google Maps search term or URL
  NOTE1: 12,
  SLOT: 13,
  TIMINGS: 14,
  CATEGORY: 15,
  PRICE: 16,
  NOTE2: 17,
  DATA_COMPLETED: 18,
  VENUE_ID: 24,   // already-migrated marker
};

function readVenues() {
  const filePath = path.resolve(__dirname, config.EXCEL_FILE);
  const wb = XLSX.readFile(filePath);

  const sheetName = config.EXCEL_SHEET;
  if (!wb.SheetNames.includes(sheetName)) {
    throw new Error(
      `Sheet "${sheetName}" not found. Available: ${wb.SheetNames.join(', ')}`
    );
  }

  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });

  const venues = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];

    // Skip completely empty rows
    if (!r || r.every((v) => v === null || v === undefined)) continue;

    const srNo = r[COL.SR_NO];
    const name = cell(r[COL.NAME]);
    if (!name) continue; // no venue name — skip

    const dataCompleted = cell(r[COL.DATA_COMPLETED]);
    const venueId = cell(r[COL.VENUE_ID]);

    // Skip already-migrated rows
    if (config.SKIP_EXISTING && venueId) continue;

    // Optionally restrict to rows marked as data-complete
    if (config.ONLY_COMPLETED && String(dataCompleted).toLowerCase() !== 'yes') continue;

    const gmaps = cell(r[COL.GMAPS]);
    const place = cell(r[COL.PLACE]);

    // Resolve court count: prefer explicit Cricket Box Count, fall back to B/P
    const courtCount =
      parseCourtCount(r[COL.CRICKET_BOX]) ||
      parseCourtCount(r[COL.BP]) ||
      1; // default 1 court

    venues.push({
      srNo,
      rowIndex: i + 1,
      name,
      place,
      gmapsSearch: gmaps,
      courtCount,
      ownerName: normalizeOwnerName(r[COL.OWNER]),
      ownerPhone: normalizePhone(r[COL.PHONE]),
      ownerEmail: cell(r[COL.EMAIL]),
      // raw for debugging
      rawBP: cell(r[COL.BP]),
      rawCricketBox: cell(r[COL.CRICKET_BOX]),
      dataCompleted,
    });
  }

  return venues;
}

module.exports = { readVenues };
