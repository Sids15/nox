import AppIntents
import SwiftUI
import WidgetKit

// MARK: - The snapshot

/// What the app last stored (lib/ios-extensions.ts → buildWidgetSnapshot): the sections chosen in
/// Settings → Widget, plus the theme and colours. Read loosely, like the Android widget, so an older
/// app or a missing field never stops the widget drawing.
struct NoxSnapshot {
  let raw: [String: Any]

  static func load() -> NoxSnapshot? {
    guard let json = UserDefaults(suiteName: noxAppGroup)?.string(forKey: "snapshot"),
          let data = json.data(using: .utf8),
          let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return nil }
    return NoxSnapshot(raw: obj)
  }

  var date: String { raw["date"] as? String ?? "" }
  var sections: [[String: Any]] { raw["sections"] as? [[String: Any]] ?? [] }
  var colors: [String: Any] { raw["colors"] as? [String: Any] ?? [:] }
  /// The app's own theme choice, which can differ from the phone's.
  var dark: Bool? { (raw["theme"] as? String).map { $0 == "dark" } }
}

/// One line of the widget: a mark, the text, an optional time, and where a tap goes.
struct NoxRow: Identifiable {
  enum Style { case heading, item, done, accent, quiet }
  let id: Int
  let mark: String
  let text: String
  let meta: String?
  let link: URL?
  let style: Style
}

private func link(_ s: String) -> URL? { URL(string: s) }

/// The same sections, in the same order and words, as the Android widget (NoxWidgetProvider.kt).
func rows(from snap: NoxSnapshot?, today: String) -> [NoxRow] {
  var out: [NoxRow] = []
  func add(_ mark: String, _ text: String, _ meta: String? = nil, _ url: String? = nil, _ style: NoxRow.Style) {
    out.append(NoxRow(id: out.count, mark: mark, text: text, meta: meta, link: url.flatMap(link), style: style))
  }
  guard let snap else {
    add("", "Open Nox once to fill this in.", nil, nil, .quiet)
    return out
  }
  if snap.sections.isEmpty {
    add("", "Pick what to show in Nox → Settings → Widget.", nil, nil, .quiet)
    return out
  }
  for s in snap.sections {
    switch s["kind"] as? String {
    case "today":
      let total = s["total"] as? Int ?? 0
      add("", total > 0 ? "Today · \(s["done"] as? Int ?? 0)/\(total)" : "Today", nil, nil, .heading)
      let items = s["items"] as? [[String: Any]] ?? []
      if items.isEmpty { add("", "Nothing left today.", nil, nil, .quiet) }
      for t in items {
        let done = t["done"] as? Bool ?? false
        let time = t["time"] as? String
        add(done ? "✓" : "○", t["title"] as? String ?? "", (time?.isEmpty ?? true) ? nil : time, "nox://task/\(t["id"] as? String ?? "")", done ? .done : .item)
      }
      if let more = s["more"] as? Int, more > 0 { add("", "+\(more) more", nil, "nox://tasks", .quiet) }
    case "next":
      add("", "Up next", nil, nil, .heading)
      let items = s["items"] as? [[String: Any]] ?? []
      if items.isEmpty { add("", "Nothing else at a set time today.", nil, nil, .quiet) }
      for t in items { add("•", t["title"] as? String ?? "", t["time"] as? String, "nox://task/\(t["id"] as? String ?? "")", .accent) }
    case "capture":
      add("+", "Add to Nox", nil, "nox://add", .accent)
    case "space":
      let name = s["name"] as? String ?? "Space"
      let id = s["spaceId"] as? String ?? ""
      add("", name, nil, nil, .heading)
      let stages = (s["stages"] as? [[String: Any]] ?? []).map { "\($0["name"] as? String ?? "") \($0["count"] as? Int ?? 0)" }
      add("", stages.isEmpty ? "\(s["pages"] as? Int ?? 0) pages" : stages.joined(separator: "  ·  "), nil, "nox://space/\(id)", .item)
      add("+", "Add to \(name)", nil, "nox://add?space=\(id)", .accent)
    case "pinned":
      add("", "Pinned", nil, nil, .heading)
      let items = s["items"] as? [[String: Any]] ?? []
      if items.isEmpty { add("", "Pin a note to see it here.", nil, nil, .quiet) }
      for n in items { add("▤", n["title"] as? String ?? "", nil, "nox://note/\(n["id"] as? String ?? "")", .item) }
    default:
      break
    }
  }
  if snap.date != today { add("", "Open Nox to refresh today's list.", nil, nil, .quiet) }
  return out
}

// MARK: - Timeline

struct NoxEntry: TimelineEntry {
  let date: Date
  let snapshot: NoxSnapshot?
}

struct NoxProvider: TimelineProvider {
  func placeholder(in context: Context) -> NoxEntry { NoxEntry(date: .now, snapshot: nil) }

  func getSnapshot(in context: Context, completion: @escaping (NoxEntry) -> Void) {
    completion(NoxEntry(date: .now, snapshot: NoxSnapshot.load()))
  }

  // The app reloads the widget whenever its data changes; this only makes sure the date (and the
  // "open Nox to refresh" line) turns over at midnight even if the app isn't opened.
  func getTimeline(in context: Context, completion: @escaping (Timeline<NoxEntry>) -> Void) {
    let now = Date()
    let midnight = Calendar.current.startOfDay(for: now.addingTimeInterval(86_400))
    completion(Timeline(entries: [NoxEntry(date: now, snapshot: NoxSnapshot.load()), NoxEntry(date: midnight, snapshot: NoxSnapshot.load())], policy: .after(midnight)))
  }
}

// MARK: - Views

let talkURL = URL(string: "nox://assistant?listen=1")!

private func dayKey(_ d: Date) -> String {
  let f = DateFormatter()
  f.calendar = Calendar(identifier: .gregorian)
  f.locale = Locale(identifier: "en_US_POSIX")
  f.dateFormat = "yyyy-MM-dd"
  return f.string(from: d)
}

private func color(_ hex: Any?, _ fallback: Color) -> Color {
  guard var s = hex as? String else { return fallback }
  s = s.trimmingCharacters(in: CharacterSet(charactersIn: "#"))
  guard s.count == 6, let v = UInt32(s, radix: 16) else { return fallback }
  return Color(red: Double((v >> 16) & 0xFF) / 255, green: Double((v >> 8) & 0xFF) / 255, blue: Double(v & 0xFF) / 255)
}

struct NoxWidgetView: View {
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var scheme
  let entry: NoxEntry

  private var dark: Bool { entry.snapshot?.dark ?? (scheme == .dark) }
  private var ink: Color { color(entry.snapshot?.colors["ink"], dark ? Color(red: 0.95, green: 0.94, blue: 0.91) : Color(red: 0.11, green: 0.13, blue: 0.19)) }
  private var ink3: Color { color(entry.snapshot?.colors["ink3"], Color.secondary) }
  private var accent: Color { color(entry.snapshot?.colors["accent"], Color(red: 0.85, green: 0.28, blue: 0.17)) }

  private var maxRows: Int {
    switch family {
    case .systemSmall: return 4
    case .systemMedium: return 5
    default: return 13
    }
  }

  var body: some View {
    switch family {
    case .accessoryCircular:
      ZStack {
        AccessoryWidgetBackground()
        Image(systemName: "mic.fill").font(.system(size: 20, weight: .semibold))
      }
      .widgetURL(talkURL)
      .accessibilityLabel("Brain dump")
    case .accessoryRectangular:
      let list = rows(from: entry.snapshot, today: dayKey(entry.date)).filter { $0.style == .item || $0.style == .accent }
      VStack(alignment: .leading, spacing: 1) {
        Text("Nox").font(.headline)
        ForEach(list.prefix(2)) { r in Text(r.text).font(.caption).lineLimit(1) }
        if list.isEmpty { Text("Nothing left today").font(.caption) }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .widgetURL(URL(string: "nox://tasks"))
    default:
      home
    }
  }

  private var home: some View {
    let list = Array(rows(from: entry.snapshot, today: dayKey(entry.date)).prefix(maxRows))
    return VStack(alignment: .leading, spacing: 0) {
      HStack(alignment: .center) {
        Text("Nox").font(.system(size: 15, weight: .bold)).foregroundStyle(ink)
        if family != .systemSmall {
          Text(entry.date, format: .dateTime.weekday(.abbreviated).day().month(.abbreviated)).font(.system(size: 12)).foregroundStyle(ink3)
        }
        Spacer(minLength: 4)
        // The mic: straight into the brain dump, already listening.
        Link(destination: talkURL) {
          Image(systemName: "mic.fill")
            .font(.system(size: 13, weight: .semibold))
            .foregroundStyle(.white)
            .frame(width: 28, height: 28)
            .background(Circle().fill(accent))
        }
        .accessibilityLabel("Brain dump")
      }
      .padding(.bottom, 6)
      ForEach(list) { r in rowView(r) }
      Spacer(minLength: 0)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    // A small widget has one tap target: the brain dump.
    .widgetURL(family == .systemSmall ? talkURL : nil)
  }

  /// The paper (or night) behind the widget, from the app's theme like the Android widget.
  static func background(_ snap: NoxSnapshot?, _ scheme: ColorScheme) -> Color {
    (snap?.dark ?? (scheme == .dark)) ? Color(red: 0x15 / 255, green: 0x14 / 255, blue: 0x1B / 255) : Color(red: 0xF5 / 255, green: 0xF1 / 255, blue: 0xE8 / 255)
  }

  @ViewBuilder
  private func rowView(_ r: NoxRow) -> some View {
    let line = HStack(spacing: 6) {
      if !r.mark.isEmpty {
        Text(r.mark).font(.system(size: 12, weight: .semibold)).foregroundStyle(r.style == .done || r.style == .accent ? accent : ink3).frame(width: 12)
      }
      Text(r.text)
        .font(.system(size: r.style == .heading ? 10 : 13, weight: r.style == .heading ? .semibold : .regular))
        .textCase(r.style == .heading ? .uppercase : nil)
        .foregroundStyle(r.style == .item || r.style == .accent ? ink : ink3)
        .strikethrough(r.style == .done)
        .lineLimit(1)
      Spacer(minLength: 0)
      if let m = r.meta, family != .systemSmall {
        Text(m).font(.system(size: 11)).monospacedDigit().foregroundStyle(r.style == .accent ? accent : ink3)
      }
    }
    .padding(.vertical, r.style == .heading ? 4 : 2.5)
    if let url = r.link, family != .systemSmall {
      Link(destination: url) { line }
    } else {
      line
    }
  }
}

// MARK: - Widgets

/// The widget on its background. The lock-screen sizes keep the system's own.
struct NoxBackground: View {
  @Environment(\.colorScheme) private var scheme
  let entry: NoxEntry

  var body: some View {
    NoxWidgetView(entry: entry)
      .containerBackground(for: .widget) { NoxWidgetView.background(entry.snapshot, scheme) }
  }
}

struct NoxHomeWidget: Widget {
  let kind = "NoxWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: NoxProvider()) { entry in
      NoxBackground(entry: entry)
    }
    .configurationDisplayName("Nox")
    .description("Today's tasks and what's next, with a mic for a brain dump.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryCircular, .accessoryRectangular])
  }
}

/// iOS 18: a Control Center button, also choosable for the Action button and the lock screen.
@available(iOS 18.0, *)
struct NoxTalkControl: ControlWidget {
  static let kind = "in.nox.app.talk"

  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: Self.kind) {
      ControlWidgetButton(action: TalkToNoxIntent()) {
        Label("Brain dump", systemImage: "mic.fill")
      }
    }
    .displayName("Nox brain dump")
    .description("Opens Nox listening.")
  }
}

@main
struct NoxWidgets: WidgetBundle {
  var body: some Widget {
    NoxHomeWidget()
    if #available(iOS 18.0, *) {
      NoxTalkControl()
    }
  }
}
