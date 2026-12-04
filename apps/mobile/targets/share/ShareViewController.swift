import UIKit
import UniformTypeIdentifiers

/// "Share to Nox" on iPhone. Takes the link or text being shared, leaves it in the shared App Group
/// for the app, and opens Nox, which shows its Add sheet with it filled in (lib/ios-extensions.ts).
/// If Nox can't be opened from here, the item is still waiting the next time Nox is opened.
/// Nothing is sent anywhere from the extension.
final class ShareViewController: UIViewController {
  private let group = "group.in.nox.app"

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = .clear
  }

  override func viewDidAppear(_ animated: Bool) {
    super.viewDidAppear(animated)
    Task { @MainActor in
      let text = await sharedText()
      if let text, !text.isEmpty {
        hand(text)
        openNox()
      }
      extensionContext?.completeRequest(returningItems: nil, completionHandler: nil)
    }
  }

  /// The shared web link if there is one (with the page's title in front, when the app gives one),
  /// otherwise the shared text.
  private func sharedText() async -> String? {
    let items = (extensionContext?.inputItems as? [NSExtensionItem]) ?? []
    var url: String?
    var text: String?
    for item in items {
      for provider in item.attachments ?? [] {
        if url == nil, provider.hasItemConformingToTypeIdentifier(UTType.url.identifier),
           let u = try? await provider.loadItem(forTypeIdentifier: UTType.url.identifier) as? URL,
           !u.isFileURL {
          url = u.absoluteString
        } else if text == nil, provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier),
                  let t = try? await provider.loadItem(forTypeIdentifier: UTType.plainText.identifier) as? String {
          text = t
        }
      }
      if text == nil, let title = item.attributedContentText?.string, !title.isEmpty { text = title }
    }
    let t = text?.trimmingCharacters(in: .whitespacesAndNewlines)
    switch (url, t) {
    case let (u?, t?) where !t.isEmpty && !t.contains(u): return String("\(t) \(u)".prefix(4000))
    case let (u?, _): return u
    case let (nil, t?): return String(t.prefix(4000))
    default: return nil
    }
  }

  /// Same format as NoxRoute in the widget's shared code. Kept a day, in case Nox couldn't open.
  private func hand(_ text: String) {
    let encoded = text.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? ""
    let entry: [String: Any] = ["url": "nox://add?text=\(encoded)", "at": Date().timeIntervalSince1970 * 1000, "ttl": 86_400_000]
    if let data = try? JSONSerialization.data(withJSONObject: entry), let json = String(data: data, encoding: .utf8) {
      UserDefaults(suiteName: group)?.set(json, forKey: "pendingRoute")
    }
  }

  /// Share extensions have no public way to open their app; this asks the extension's UIApplication
  /// through the responder chain, which iOS honours. If it ever stops working, the item still waits.
  private func openNox() {
    guard let url = URL(string: "nox://") else { return }
    let selector = NSSelectorFromString("openURL:options:completionHandler:")
    var responder: UIResponder? = self
    while let current = responder {
      if let app = current as? UIApplication, app.responds(to: selector) {
        typealias Open = @convention(c) (NSObject, Selector, NSURL, NSDictionary, AnyObject?) -> Void
        let open = unsafeBitCast(app.method(for: selector), to: Open.self)
        open(app, selector, url as NSURL, NSDictionary(), nil)
        return
      }
      responder = current.next
    }
  }
}
