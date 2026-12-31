// Runs once when the server starts: agents left over from a crash are ended, and the database is copied once a day.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    (await import("./lib/core/leftovers")).stopLeftovers();
    (await import("./lib/projects/samples")).installSamples();
    const { backupDaily } = await import("./lib/core/backup");
    backupDaily();
    setInterval(backupDaily, 3600e3); // only the first call of a day makes a copy
  }
}
