require("dotenv").config();

const config = {
  BASE_URL: process.env.BASE_URL || "",
  GEOCODE_BASE_URL: process.env.GEOCODE_BASE_URL || "",
  ACCESS_TOKEN: process.env.ACCESS_TOKEN || "",
  BOX_CRICKET_CATEGORY_ID: process.env.BOX_CRICKET_CATEGORY_ID || "",
  EXCEL_FILE: process.env.EXCEL_FILE || "../Suggestions.xlsx",
  EXCEL_SHEET: process.env.EXCEL_SHEET || "Vendor List",
  ONLY_COMPLETED: process.env.ONLY_COMPLETED !== "false",
  SKIP_EXISTING: process.env.SKIP_EXISTING !== "false",

  // Court defaults (override via Excel when available)
  DEFAULT_PRICE_PER_SLOT: 1000,
  DEFAULT_CAPACITY: 10,
  DEFAULT_SLOT_DURATION: 60,
  PREFIX: "TEST-1",
};

const required = ["BASE_URL", "ACCESS_TOKEN", "BOX_CRICKET_CATEGORY_ID"];
const missing = required.filter((k) => !config[k]);
if (missing.length) {
  console.error(`[config] Missing required env vars: ${missing.join(", ")}`);
  console.error("[config] Copy .env and fill in the values, then retry.");
  process.exit(1);
}

module.exports = config;
