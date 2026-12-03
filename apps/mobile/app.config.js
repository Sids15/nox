// app.json holds the config; this only adds what depends on the build machine.
const fs = require("node:fs");
const path = require("node:path");

/**
 * Android push needs Firebase's google-services.json. EAS builds get it from the GOOGLE_SERVICES_JSON
 * file variable (`eas env:create --type file`); a local copy next to this file works too. Without
 * either, the app still builds — reminders on Android phones just can't be turned on yet.
 */
function googleServicesFile() {
  if (process.env.GOOGLE_SERVICES_JSON) return process.env.GOOGLE_SERVICES_JSON;
  const local = path.join(__dirname, "google-services.json");
  return fs.existsSync(local) ? "./google-services.json" : undefined;
}

module.exports = ({ config }) => {
  const file = googleServicesFile();
  return file ? { ...config, android: { ...config.android, googleServicesFile: file } } : config;
};
