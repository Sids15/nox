/**
 * Nox's iPhone widgets (home screen, lock screen and, on iOS 18, a Control Center / Action button
 * control). They draw the snapshot the app stores in the shared App Group — the same one the Android
 * widget uses — and every tap goes back into the app through a nox:// link.
 *
 * Files in `_shared/` are built into the app as well as the widget: the Siri / Shortcuts actions
 * there have to exist in both.
 *
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = (config) => ({
  type: "widget",
  name: "NoxWidget",
  displayName: "Nox",
  icon: "../../assets/icon.png",
  deploymentTarget: "17.0",
  frameworks: ["SwiftUI", "WidgetKit", "AppIntents"],
  colors: {
    $accent: "#D9472B",
    $widgetBackground: { color: "#F5F1E8", darkColor: "#15141B" },
  },
  entitlements: {
    "com.apple.security.application-groups": config.ios.entitlements["com.apple.security.application-groups"],
  },
});
