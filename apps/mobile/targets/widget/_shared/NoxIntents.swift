import AppIntents
import Foundation

/// The App Group the app, the widget and the share extension all read and write.
let noxAppGroup = "group.in.nox.app"

/// Hands a place in the app ("nox://assistant?listen=1") to the app through the App Group. The app
/// opens it the next time it becomes active (lib/ios-extensions.ts), then forgets it. Used by the
/// Siri / Shortcuts actions below and by the share extension, so it works on every iOS version and
/// whichever process the action runs in.
enum NoxRoute {
  static let key = "pendingRoute"

  /// `ttl`: how long the request stays good, in seconds. An action from Siri is stale within a
  /// minute; something shared waits longer, in case Nox couldn't be opened straight away.
  static func request(_ url: String, ttl: TimeInterval = 60) {
    let entry: [String: Any] = ["url": url, "at": Date().timeIntervalSince1970 * 1000, "ttl": ttl * 1000]
    guard let data = try? JSONSerialization.data(withJSONObject: entry),
          let json = String(data: data, encoding: .utf8) else { return }
    UserDefaults(suiteName: noxAppGroup)?.set(json, forKey: key)
  }

  /// Text as a query value: everything but letters and digits escaped, so "+" and "&" survive.
  static func encode(_ text: String) -> String {
    text.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? ""
  }
}

/// "Hey Siri, brain dump in Nox" (or the older "talk to Nox") — Nox opens the brain dump, already listening.
/// The type keeps its old name so shortcuts people already made keep working.
@available(iOS 16.0, *)
struct TalkToNoxIntent: AppIntent {
  static let title: LocalizedStringResource = "Brain dump"
  static let description = IntentDescription("Opens the Nox brain dump listening: say everything on your mind and Nox sorts it.")
  static let openAppWhenRun = true

  @MainActor
  func perform() async throws -> some IntentResult {
    NoxRoute.request("nox://assistant?listen=1")
    return .result()
  }
}

/// "Hey Siri, add to Nox" — Siri asks what, and the brain dump saves it straight away.
@available(iOS 16.0, *)
struct AddToNoxIntent: AppIntent {
  static let title: LocalizedStringResource = "Add to Nox"
  static let description = IntentDescription("Saves what you say to Nox as a task, a note or an idea.")
  static let openAppWhenRun = true

  @Parameter(title: "What to add", requestValueDialog: "What should Nox save?")
  var text: String

  @MainActor
  func perform() async throws -> some IntentResult {
    let t = text.trimmingCharacters(in: .whitespacesAndNewlines)
    NoxRoute.request(t.isEmpty ? "nox://assistant?listen=1" : "nox://assistant?text=\(NoxRoute.encode(String(t.prefix(2000))))")
    return .result()
  }
}

/// The phrases Siri and Spotlight offer without any setup. Each must name the app.
@available(iOS 16.0, *)
struct NoxShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: TalkToNoxIntent(),
      phrases: ["Brain dump in \(.applicationName)", "Talk to \(.applicationName)", "Open \(.applicationName) and listen", "Tell \(.applicationName)"],
      shortTitle: "Brain dump",
      systemImageName: "mic.fill"
    )
    AppShortcut(
      intent: AddToNoxIntent(),
      phrases: ["Add to \(.applicationName)", "Save to \(.applicationName)", "Note this in \(.applicationName)"],
      shortTitle: "Add to Nox",
      systemImageName: "plus.circle.fill"
    )
  }
}
