const stats = {
  totalRows: 0,
  venuesCreated: 0,
  courtsCreated: 0,
  slotsCreated: 0,
  skipped: 0,
  failed: [],
};

function ts() {
  return new Date().toISOString().replace('T', ' ').split('.')[0];
}

const logger = {
  info: (msg) => console.log(`[${ts()}] INFO  ${msg}`),
  success: (msg) => console.log(`[${ts()}] ✓     ${msg}`),
  warn: (msg) => console.log(`[${ts()}] WARN  ${msg}`),
  error: (msg) => console.error(`[${ts()}] ERROR ${msg}`),
  progress: (msg) => process.stdout.write(`\r[${ts()}] ...   ${msg.padEnd(80)}`),

  addFailed(row, reason) {
    stats.failed.push({ srNo: row.srNo, name: row.name, reason });
  },

  getStats: () => stats,

  printSummary() {
    console.log('\n');
    console.log('══════════════════════════════════════');
    console.log('           MIGRATION SUMMARY          ');
    console.log('══════════════════════════════════════');
    console.log(`  Total rows processed : ${stats.totalRows}`);
    console.log(`  Rows skipped         : ${stats.skipped}`);
    console.log(`  Venues created       : ${stats.venuesCreated}`);
    console.log(`  Courts created       : ${stats.courtsCreated}`);
    console.log(`  Slot batches created : ${stats.slotsCreated}`);
    console.log(`  Failed rows          : ${stats.failed.length}`);
    if (stats.failed.length) {
      console.log('\n  Failed:');
      stats.failed.forEach((f) =>
        console.log(`    [${f.srNo}] ${f.name} — ${f.reason}`)
      );
    }
    console.log('══════════════════════════════════════\n');
  },
};

module.exports = { logger, stats };
