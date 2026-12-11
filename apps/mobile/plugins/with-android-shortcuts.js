// Android app shortcuts: long-press the Nox icon for Brain dump, Add to Nox and Plan tomorrow. They
// can be pinned to the home screen and started from Bixby Routines or any launcher. Each opens one of
// the app's own nox:// links, so nothing new is handled inside the app.
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const SHORTCUTS = [
  { id: "brain_dump", label: "Brain dump", long: "Brain dump: say it all", url: "nox://dump?listen=1", icon: "nox_shortcut_mic" },
  { id: "add", label: "Add to Nox", long: "Add a task, note or idea", url: "nox://add", icon: "nox_shortcut_plus" },
  { id: "plan_tomorrow", label: "Plan tomorrow", long: "Plan tomorrow with Nox AI", url: "nox://plan-tomorrow", icon: "nox_shortcut_sparkle" },
];

// Lucide's mic, plus and sparkles, in the app's ink colour.
const ICONS = {
  nox_shortcut_mic: ["M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z", "M19 10v2a7 7 0 0 1-14 0v-2", "M12 19v3"],
  nox_shortcut_plus: ["M5 12h14", "M12 5v14"],
  nox_shortcut_sparkle: [
    "M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z",
  ],
};

const vector = (paths) =>
  `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
${paths.map((d) => `  <path android:pathData="${d}" android:strokeColor="#0C0C13" android:strokeWidth="2" android:strokeLineCap="round" android:strokeLineJoin="round" android:fillColor="#00000000"/>`).join("\n")}
</vector>
`;

const shortcutsXml = (pkg) =>
  `<?xml version="1.0" encoding="utf-8"?>
<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">
${SHORTCUTS.map(
  (s) => `  <shortcut android:shortcutId="${s.id}" android:enabled="true" android:icon="@drawable/${s.icon}" android:shortcutShortLabel="@string/nox_shortcut_${s.id}" android:shortcutLongLabel="@string/nox_shortcut_${s.id}_long">
    <intent android:action="android.intent.action.VIEW" android:targetPackage="${pkg}" android:targetClass="${pkg}.MainActivity" android:data="${s.url}" />
  </shortcut>`,
).join("\n")}
</shortcuts>
`;

const stringsXml = () =>
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
${SHORTCUTS.map((s) => `  <string name="nox_shortcut_${s.id}">${s.label}</string>\n  <string name="nox_shortcut_${s.id}_long">${s.long}</string>`).join("\n")}
</resources>
`;

/** The shortcut list, its labels and icons, written into an Android res folder. */
function writeResources(res, pkg) {
  for (const dir of ["xml", "values", "drawable"]) fs.mkdirSync(path.join(res, dir), { recursive: true });
  fs.writeFileSync(path.join(res, "xml", "nox_shortcuts.xml"), shortcutsXml(pkg));
  fs.writeFileSync(path.join(res, "values", "nox_shortcuts.xml"), stringsXml());
  for (const [name, paths] of Object.entries(ICONS)) fs.writeFileSync(path.join(res, "drawable", `${name}.xml`), vector(paths));
}

module.exports = function withAndroidShortcuts(config) {
  config = withAndroidManifest(config, (c) => {
    const main = AndroidConfig.Manifest.getMainActivityOrThrow(c.modResults);
    main["meta-data"] = (main["meta-data"] ?? []).filter((m) => m.$["android:name"] !== "android.app.shortcuts");
    main["meta-data"].push({ $: { "android:name": "android.app.shortcuts", "android:resource": "@xml/nox_shortcuts" } });
    return c;
  });
  return withDangerousMod(config, [
    "android",
    async (c) => {
      const pkg = c.android?.package;
      if (!pkg) throw new Error("with-android-shortcuts: android.package is not set");
      writeResources(path.join(c.modRequest.platformProjectRoot, "app", "src", "main", "res"), pkg);
      return c;
    },
  ]);
};
module.exports.writeResources = writeResources;
