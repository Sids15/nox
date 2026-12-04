/**
 * "Share to Nox" from any iPhone app: a link or text shared to Nox opens Nox's Add sheet with it
 * filled in. The extension itself keeps nothing; it hands the item over through the shared App Group.
 *
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = (config) => ({
  type: "share",
  name: "NoxShare",
  displayName: "Nox",
  icon: "../../assets/icon.png",
  deploymentTarget: "15.1",
  frameworks: ["UniformTypeIdentifiers"],
  entitlements: {
    "com.apple.security.application-groups": config.ios.entitlements["com.apple.security.application-groups"],
  },
});
