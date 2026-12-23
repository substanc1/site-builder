import AppKit
import WebKit
import UniformTypeIdentifiers
import CryptoKit
import Security

struct Fail: LocalizedError {
    let text: String
    init(_ t: String) { text = t }
    var errorDescription: String? { text }
}
/// Папка программы. У проверочных сборок свой идентификатор и своя папка.
let support: URL = {
    let id = Bundle.main.bundleIdentifier ?? "", name = id == "app.sitebuilder.mac" ? "SiteBuilder" : id
    let d = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent(name)
    try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
    return d
}()
let projectType = UTType(filenameExtension: "sitebuilder") ?? .json

/// Запускает системную утилиту и ждёт её завершения.
func tool(_ path: String, _ args: [String]) async throws {
    let t = Process()
    t.executableURL = URL(fileURLWithPath: path)
    t.arguments = args
    let code: Int32 = try await withCheckedThrowingContinuation { k in
        t.terminationHandler = { k.resume(returning: $0.terminationStatus) }
        do { try t.run() } catch { t.terminationHandler = nil; k.resume(throwing: error) }
    }
    guard code == 0 else { throw Fail("\((path as NSString).lastPathComponent) завершился с ошибкой \(code)") }
}

/// Обновление с GitHub: описание latest.json лежит в последнем релизе, рядом архив с приложением.
@MainActor final class Updater {
    struct Feed: Decodable { let version: String, url: String, sha256: String, sig: String?, notes: String? }
    private(set) var ready: (app: URL, feed: Feed)?
    private var busy = false, last = Date.distantPast
    private let base = Bundle.main.object(forInfoDictionaryKey: "UpdateBase") as? String ?? ""
    private let key = Data(base64Encoded: Bundle.main.object(forInfoDictionaryKey: "UpdateKey") as? String ?? "").flatMap { try? Curve25519.Signing.PublicKey(rawRepresentation: $0) }
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0"
    private let dir = support.appendingPathComponent("update")
    private let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.requestCachePolicy = .reloadIgnoringLocalAndRemoteCacheData
        c.timeoutIntervalForRequest = 30
        return URLSession(configuration: c)
    }()

    enum Result { case none, ready, busy }
    func check(force: Bool = false) async throws -> Result {
        if ready != nil { return .ready }
        guard !busy, !base.isEmpty else { return .busy }
        guard force || -last.timeIntervalSinceNow > 120 else { return .none }
        busy = true; last = Date()
        defer { busy = false }
        guard let u = URL(string: base + "/releases/latest/download/latest.json") else { return .none }
        let (d, r) = try await session.data(from: u)
        let status = (r as? HTTPURLResponse)?.statusCode ?? 0
        if status == 404 { return .none } // релизов ещё нет
        guard status == 200 else { throw Fail("GitHub ответил \(status)") }
        let feed = try JSONDecoder().decode(Feed.self, from: d)
        guard feed.version.compare(version, options: .numeric) == .orderedDescending else { return .none }
        // Обновление должно быть подписано ключом сборки: доступа к релизам для подмены мало.
        guard let key, let sig = Data(base64Encoded: feed.sig ?? ""), key.isValidSignature(sig, for: Data("\(feed.version) \(feed.sha256)".utf8)) else { throw Fail("обновление не подписано ключом программы") }
        // Архив принимаем только из релизов этого же репозитория.
        guard feed.url.hasPrefix(base + "/releases/download/"), !feed.url.contains(".."), let zip = URL(string: feed.url) else { throw Fail("неверный адрес обновления") }
        let (file, zr) = try await session.download(from: zip)
        defer { try? FileManager.default.removeItem(at: file) }
        guard (zr as? HTTPURLResponse)?.statusCode == 200 else { throw Fail("обновление не скачалось") }
        let sum = SHA256.hash(data: try Data(contentsOf: file, options: .mappedIfSafe)).map { String(format: "%02x", $0) }.joined()
        guard sum == feed.sha256.lowercased() else { throw Fail("файл обновления повреждён") }
        let fm = FileManager.default
        try? fm.removeItem(at: dir)
        try fm.createDirectory(at: dir, withIntermediateDirectories: true)
        try await tool("/usr/bin/ditto", ["-x", "-k", file.path, dir.path])
        guard let app = try fm.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil).first(where: { $0.pathExtension == "app" }) else { throw Fail("в обновлении нет приложения") }
        try verify(app, feed.version)
        ready = (app, feed)
        return .ready
    }
    private func verify(_ app: URL, _ v: String) throws {
        let b = NSDictionary(contentsOf: app.appendingPathComponent("Contents/Info.plist"))
        guard b?["CFBundleIdentifier"] as? String == Bundle.main.bundleIdentifier, b?["CFBundleShortVersionString"] as? String == v else { throw Fail("обновление не от этой программы") }
        var code: SecStaticCode?
        guard SecStaticCodeCreateWithPath(app as CFURL, [], &code) == errSecSuccess, let code,
              SecStaticCodeCheckValidity(code, SecCSFlags(rawValue: kSecCSStrictValidate | kSecCSCheckAllArchitectures), nil) == errSecSuccess else { throw Fail("подпись обновления нарушена") }
    }
    /// Программа, запущенная прямо из DMG или «Загрузок», заменить себя не может.
    var canInstall: Bool {
        let p = Bundle.main.bundleURL
        return !p.path.contains("/AppTranslocation/") && !p.path.hasPrefix("/Volumes/") && FileManager.default.isWritableFile(atPath: p.deletingLastPathComponent().path)
    }
    /// Меняет программу на новую. Если замена сорвалась, возвращает прежнюю на место.
    func install() throws {
        guard let r = ready else { return }
        let fm = FileManager.default, now = Bundle.main.bundleURL, old = dir.appendingPathComponent("old.app")
        guard canInstall else { throw Fail("перетащите программу в папку «Программы», иначе она не сможет обновляться") }
        try? fm.removeItem(at: old)
        try fm.moveItem(at: now, to: old)
        do { try fm.moveItem(at: r.app, to: now) } catch { try? fm.moveItem(at: old, to: now); throw error }
        ready = nil
        UserDefaults.standard.set(["version": r.feed.version, "notes": r.feed.notes ?? ""], forKey: "updated")
        try? fm.removeItem(at: old)
    }
    /// Запускает программу снова, когда эта закроется.
    func relaunch() {
        let t = Process()
        t.executableURL = URL(fileURLWithPath: "/bin/sh")
        t.arguments = ["-c", "while kill -0 \"$0\" 2>/dev/null; do sleep 0.2; done; open $2 \"$1\"", String(ProcessInfo.processInfo.processIdentifier), Bundle.main.bundleURL.path, NSApp.isActive ? "" : "-g"]
        try? t.run()
    }
}

/// Открывает сайт-пример в невидимом окне, снимает его целиком и разбирает на слои.
@MainActor final class Capture: NSObject, WKNavigationDelegate {
    private let size = NSSize(width: 1440, height: 900)
    private var web: WKWebView!, window: NSWindow!
    private var wait: CheckedContinuation<Void, Error>?

    func run(_ url: URL) async throws -> [String: Any] {
        let c = WKWebViewConfiguration()
        c.websiteDataStore = .nonPersistent()
        c.applicationNameForUserAgent = "Version/18.0 Safari/605.1.15"
        c.mediaTypesRequiringUserActionForPlayback = .all
        web = WKWebView(frame: NSRect(origin: .zero, size: size), configuration: c)
        web.navigationDelegate = self
        window = NSWindow(contentRect: NSRect(x: -9000, y: -9000, width: size.width, height: size.height), styleMask: .borderless, backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        window.contentView = web
        window.orderBack(nil)
        defer { web.stopLoading(); window.orderOut(nil) }

        let timeout = Task { try await Task.sleep(nanoseconds: 40_000_000_000); self.finish(Fail("сайт не ответил за 40 секунд")) }
        defer { timeout.cancel() }
        try await withCheckedThrowingContinuation { (k: CheckedContinuation<Void, Error>) in wait = k; web.load(URLRequest(url: url)) }
        try await pause(1.5)

        // Прокрутка, чтобы подгрузились ленивые картинки и сработали анимации появления.
        _ = try await js("const s=document.createElement('style');s.textContent='html{scroll-behavior:auto!important}*,*::before,*::after{transition:none!important}';document.head.append(s);return 1")
        var height = min(try await pageHeight(), 14000), y = 0.0
        while y < height { _ = try await js("scrollTo(0,\(y));\(settle)return 1"); try await pause(0.15); y += 700 }
        height = min(try await pageHeight(), 14000)
        _ = try await js("scrollTo(0,0);\(settle)return 1")
        try await pause(0.6)
        _ = try await js("\(settle)return 1")

        guard let src = Bundle.main.url(forResource: "extract", withExtension: "js"), let code = try? String(contentsOf: src, encoding: .utf8) else { throw Fail("не найден extract.js") }
        let layers = try await js(code) as? String ?? "{\"sections\":[],\"els\":[]}"
        let title = web.title ?? ""

        guard let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(size.width), pixelsHigh: Int(max(height, 200)), bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0),
              let ctx = NSGraphicsContext(bitmapImageRep: rep) else { throw Fail("не хватило памяти для снимка") }
        y = 0
        while y < height {
            // Закреплённые панели нужны на снимке один раз.
            let hide = y > 0 ? "document.querySelectorAll('body *').forEach(e=>{if(/fixed|sticky/.test(getComputedStyle(e).position))e.style.setProperty('opacity','0','important')});" : ""
            let at = (try await js("scrollTo(0,\(y));\(hide)\(settle)return scrollY") as? NSNumber)?.doubleValue ?? y
            try await pause(0.2)
            let shot = try await web.takeSnapshot(configuration: nil)
            NSGraphicsContext.saveGraphicsState()
            NSGraphicsContext.current = ctx
            shot.draw(in: NSRect(x: 0, y: Double(rep.pixelsHigh) - at - size.height, width: size.width, height: size.height))
            NSGraphicsContext.restoreGraphicsState()
            y += size.height
        }
        guard let jpg = rep.representation(using: .jpeg, properties: [.compressionFactor: 0.8]) else { throw Fail("снимок не сохранился") }
        return ["title": title, "shot": jpg.base64EncodedString(), "layers": layers]
    }
    /// В невидимом окне анимации стоят на месте, поэтому доводим их до конца сами.
    private let settle = "document.getAnimations().forEach(a=>{try{a.finish()}catch{a.cancel()}});"
    private func pause(_ s: Double) async throws { try await Task.sleep(nanoseconds: UInt64(s * 1e9)) }
    private func js(_ code: String) async throws -> Any? { try await web.callAsyncJavaScript(code, arguments: [:], in: nil, contentWorld: .defaultClient) }
    private func pageHeight() async throws -> Double {
        (try await js("return Math.max(document.documentElement.scrollHeight,document.body.scrollHeight)") as? NSNumber)?.doubleValue ?? 900
    }
    private func finish(_ e: Error?) {
        let w = wait; wait = nil
        if let e { w?.resume(throwing: e) } else { w?.resume() }
    }
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) { finish(nil) }
    func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { finish(e) }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { finish(e) }
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction) async -> WKNavigationActionPolicy {
        ["http", "https", "about", "data", "blob"].contains(a.request.url?.scheme?.lowercased() ?? "") ? .allow : .cancel
    }
}

/// Снимает готовый сайт на трёх ширинах: страницу целиком и каждый блок отдельно.
@MainActor final class Shots: NSObject, WKNavigationDelegate {
    private var wait: CheckedContinuation<Void, Error>?, root: URL!
    func run(_ dir: URL) async throws {
        root = dir.resolvingSymlinksInPath()
        let plan = try JSONSerialization.jsonObject(with: Data(contentsOf: dir.appendingPathComponent("layout.json"))) as? [String: Any]
        let names = (plan?["sections"] as? [[String: Any]] ?? []).compactMap { $0["shot"] as? String }
        for (name, width, scale) in [("desktop", 1440.0, 1.0), ("tablet", 834, 1), ("phone", 390, 2)] { try await shoot(name, width, scale, names) }
    }
    private func shoot(_ name: String, _ width: Double, _ scale: Double, _ names: [String]) async throws {
        let c = WKWebViewConfiguration()
        c.websiteDataStore = .nonPersistent()
        c.mediaTypesRequiringUserActionForPlayback = .all
        let web = WKWebView(frame: NSRect(x: 0, y: 0, width: width, height: 900), configuration: c)
        web.navigationDelegate = self
        let window = NSWindow(contentRect: NSRect(x: -9000, y: -9000, width: width, height: 900), styleMask: .borderless, backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        window.contentView = web
        window.orderBack(nil)
        defer { web.stopLoading(); window.orderOut(nil) }
        let timeout = Task { try await Task.sleep(nanoseconds: 20_000_000_000); self.finish(Fail("сайт не открылся для снимков")) }
        defer { timeout.cancel() }
        try await withCheckedThrowingContinuation { (k: CheckedContinuation<Void, Error>) in wait = k; web.loadFileURL(root.appendingPathComponent("index.html"), allowingReadAccessTo: root) }
        func js(_ code: String) async throws -> Any? { try await web.callAsyncJavaScript(code, arguments: [:], in: nil, contentWorld: .defaultClient) }
        // Анимации доводим до конца: на снимке должен быть готовый вид.
        let still = "document.querySelectorAll('.e').forEach(e=>e.classList.add('on'));document.getAnimations().forEach(a=>{try{a.finish()}catch{a.cancel()}});"
        _ = try await js("await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>0)));\(still)return 1")
        let list = try await js("return [...document.querySelectorAll('.s')].map(s=>{const r=s.getBoundingClientRect();return [r.top+scrollY,r.height]})") as? [[Double]] ?? []
        let total = list.map { $0[0] + $0[1] }.max() ?? 0
        guard total > 0 else { return }
        let dir = root.appendingPathComponent("reference/" + name)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        // Очень длинную страницу целиком снимаем мельче, чтобы хватило памяти.
        let fit = min(scale, 16000 / total)
        guard let page = canvas(width * fit, total * fit) else { throw Fail("не хватило памяти для снимка") }
        for (i, s) in list.enumerated() where s[1] > 0 {
            guard let part = canvas(width * scale, s[1] * scale) else { throw Fail("не хватило памяти для снимка") }
            var y = 0.0
            while y < s[1] {
                // Закреплённая шапка нужна только на своём месте.
                let at = (try await js("document.documentElement.style.scrollBehavior='auto';document.querySelectorAll('.s').forEach(e=>e.style.setProperty('position','relative','important'));scrollTo(0,\(s[0] + y));\(still)await new Promise(r=>setTimeout(r,60));return scrollY") as? NSNumber)?.doubleValue ?? 0
                let shot = try await web.takeSnapshot(configuration: nil), top = at - s[0]
                draw(shot, part, NSRect(x: 0, y: (s[1] - top - 900) * scale, width: width * scale, height: 900 * scale))
                y += 900
            }
            let img = NSImage(size: NSSize(width: width, height: s[1])); img.addRepresentation(part)
            draw(img, page, NSRect(x: 0, y: (total - s[0] - s[1]) * fit, width: width * fit, height: s[1] * fit))
            if i < names.count { try part.representation(using: .png, properties: [:])?.write(to: dir.appendingPathComponent(names[i])) }
        }
        // Открытое меню-бургер снимаем отдельно.
        if try await js("scrollTo(0,0);const b=[...document.querySelectorAll('.mb')].find(b=>getComputedStyle(b).display!=='none');if(!b)return false;scrollTo(0,b.getBoundingClientRect().top+scrollY-10);b.click();await new Promise(r=>setTimeout(r,80));return true") as? Bool == true, let c = canvas(width * scale, 900 * scale) {
            draw(try await web.takeSnapshot(configuration: nil), c, NSRect(x: 0, y: 0, width: width * scale, height: 900 * scale))
            try c.representation(using: .png, properties: [:])?.write(to: dir.appendingPathComponent("menu-open.png"))
        }
        try page.representation(using: .png, properties: [:])?.write(to: dir.appendingPathComponent("page.png"))
    }
    private func canvas(_ w: Double, _ h: Double) -> NSBitmapImageRep? {
        NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(w.rounded()), pixelsHigh: max(1, Int(h.rounded())), bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)
    }
    private func draw(_ img: NSImage, _ to: NSBitmapImageRep, _ r: NSRect) {
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: to)
        img.draw(in: r)
        NSGraphicsContext.restoreGraphicsState()
    }
    private func finish(_ e: Error?) { let w = wait; wait = nil; if let e { w?.resume(throwing: e) } else { w?.resume() } }
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) { finish(nil) }
    func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { finish(e) }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { finish(e) }
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard a.targetFrame?.isMainFrame == true else { return a.targetFrame == nil || a.request.url?.isFileURL == true ? .cancel : .allow }
        return a.request.url?.isFileURL == true && a.request.url!.resolvingSymlinksInPath().path.hasPrefix(root.path) ? .allow : .cancel
    }
}

@MainActor final class App: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply, NSWindowDelegate {
    var window: NSWindow!, web: WKWebView!
    var current: URL?, pending: URL?, ready = false, quitting = false, restart = false
    let updater = Updater()
    let editor = Bundle.main.resourceURL!.appendingPathComponent("editor")
    let autosave: URL = {
        #if SELFTEST
        return URL(fileURLWithPath: CommandLine.arguments[2]).appendingPathComponent("autosave.sitebuilder")
        #else
        return support.appendingPathComponent("autosave.sitebuilder")
        #endif
    }()

    func applicationDidFinishLaunching(_ n: Notification) {
        buildMenu()
        let c = WKWebViewConfiguration()
        c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "native")
        web = WKWebView(frame: .zero, configuration: c)
        web.navigationDelegate = self
        web.uiDelegate = self
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1480, height: 900), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "Сборщик сайтов"
        window.minSize = NSSize(width: 1100, height: 700)
        window.isReleasedWhenClosed = false
        window.delegate = self
        window.contentView = web
        window.center()
        window.setFrameAutosaveName("main")
        #if SELFTEST
        window.setFrameOrigin(NSPoint(x: -9000, y: -9000)) // проверка идёт незаметно
        window.orderBack(nil)
        #else
        // Вперёд сами не лезем: при обычном запуске программу и так активирует macOS.
        window.makeKeyAndOrderFront(nil)
        #endif
        web.loadFileURL(editor.appendingPathComponent("index.html"), allowingReadAccessTo: editor)
        #if !SELFTEST
        Timer.scheduledTimer(withTimeInterval: 600, repeats: true) { _ in Task { @MainActor in await self.update() } }
        #endif
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }
    func applicationSupportsSecureRestorableState(_ app: NSApplication) -> Bool { true }
    func applicationDidBecomeActive(_ n: Notification) { if ready { Task { await update() } } }

    // MARK: Обновление
    /// Проверяет и скачивает новую версию. Если человек ещё ничего не трогал, ставит её сразу, иначе показывает кнопку.
    func update(manual: Bool = false) async {
        #if !SELFTEST
        do {
            switch try await updater.check(force: manual) {
            case .ready:
                guard let f = updater.ready?.feed else { return }
                let touched = try? await web.callAsyncJavaScript("return !!window.touched", arguments: [:], in: nil, contentWorld: .page) as? Bool
                if updater.canInstall, touched == false { return install() }
                send("updateReady", ["version": f.version, "notes": f.notes ?? "", "can": updater.canInstall])
            case .none: if manual { send("say", "У вас последняя версия: \(updater.version)") }
            case .busy: if manual { send("say", "Обновление уже скачивается") }
            }
        } catch { if manual { send("say", "Не получилось проверить обновления: \(error.localizedDescription)") } }
        #endif
    }
    /// Выход вызываем из цикла событий: изнутри задачи он ждал бы сам себя.
    func install() { restart = true; NSApp.perform(#selector(NSApplication.terminate(_:)), with: nil, afterDelay: 0) }
    @objc func checkUpdates() { Task { await update(manual: true) } }

    // Перед выходом дописываем автосохранение, чтобы не потерять последние секунды работы.
    func applicationShouldTerminate(_ s: NSApplication) -> NSApplication.TerminateReply {
        guard ready, !quitting else { return .terminateNow }
        quitting = true
        Task {
            if let t = try? await web.callAsyncJavaScript("return window.loaded ? JSON.stringify(P) : null", arguments: [:], in: nil, contentWorld: .page) as? String {
                try? t.write(to: autosave, atomically: true, encoding: .utf8)
            }
            if updater.ready != nil {
                do { try updater.install() } catch where restart {
                    (restart, quitting) = (false, false)
                    send("say", "Не получилось обновить: \(error.localizedDescription)")
                    return NSApp.reply(toApplicationShouldTerminate: false)
                } catch { }
            }
            if restart { updater.relaunch() }
            NSApp.reply(toApplicationShouldTerminate: true)
        }
        return .terminateLater
    }
    func application(_ a: NSApplication, open urls: [URL]) {
        guard let u = urls.first else { return }
        if !ready { pending = u; return }
        Task { if let t = try? await project(u) { setCurrent(u); send("openText", t) } }
    }
    func setCurrent(_ u: URL?) {
        current = u
        UserDefaults.standard.set(u?.path, forKey: "current")
        window.representedURL = u
        window.title = u?.deletingPathExtension().lastPathComponent ?? "Сборщик сайтов"
    }
    func send(_ name: String, _ arg: Any? = nil) {
        web.callAsyncJavaScript("window.cmd(name, arg)", arguments: ["name": name, "arg": arg ?? NSNull()], in: nil, in: .page, completionHandler: nil)
    }

    // MARK: Команды из редактора
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) async -> (Any?, String?) {
        // Встроенный в сайт HTML живёт во фреймах, ему эти команды недоступны.
        guard m.frameInfo.isMainFrame, let b = m.body as? [String: Any], let cmd = b["cmd"] as? String else { return (nil, "нет доступа") }
        do { return (try await handle(cmd, b) ?? NSNull(), nil) } catch { return (nil, error.localizedDescription) }
    }
    func handle(_ cmd: String, _ b: [String: Any]) async throws -> Any? {
        let text = b["text"] as? String ?? "", name = b["name"] as? String ?? "site"
        switch cmd {
        case "ready":
            ready = true
            // Копия на случай, если проект не откроется в новой версии.
            if let d = try? Data(contentsOf: autosave), d.count > 300 { try? d.write(to: support.appendingPathComponent("autosave-previous.sitebuilder")) }
            if let u = pending { pending = nil; let t = try await project(u); setCurrent(u); return t }
            // Продолжаем тот же проект, поэтому «Сохранить» обновит тот же ZIP.
            if let p = UserDefaults.standard.string(forKey: "current"), FileManager.default.fileExists(atPath: p) { setCurrent(URL(fileURLWithPath: p)) }
            return try? String(contentsOf: autosave, encoding: .utf8)
        case "loaded":
            Task { // сначала рассказать об обновлении, потом искать следующее
                if let u = UserDefaults.standard.dictionary(forKey: "updated") { UserDefaults.standard.removeObject(forKey: "updated"); send("updated", u) }
                await update()
            }
        case "version": return updater.version
        case "update": install()
        case "autosave": try text.write(to: autosave, atomically: true, encoding: .utf8)
        case "forget": setCurrent(nil)
        case "saveText":
            guard let u = await askSave(name, .json) else { return nil }
            try text.write(to: u, atomically: true, encoding: .utf8)
            return u.path
        case "open":
            #if SELFTEST
            return try await project(URL(fileURLWithPath: CommandLine.arguments[2]).appendingPathComponent(name))
            #else
            let p = NSOpenPanel()
            p.allowedContentTypes = [.zip, projectType, .json]
            guard await p.beginSheetModal(for: window) == .OK, let u = p.url else { return nil }
            let t = try await project(u)
            setCurrent(u)
            return t
            #endif
        case "clipboard":
            NSPasteboard.general.clearContents()
            NSPasteboard.general.setString(text, forType: .string)
        case "package":
            guard let files = b["files"] as? [[String: Any]] else { throw Fail("нечего сохранять") }
            var to = current?.pathExtension.lowercased() == "zip" ? current : nil
            let first = to == nil || b["as"] as? Bool == true
            if first { to = await askSave(name, .zip) }
            guard let u = to else { return nil }
            try await export(files, to: u)
            setCurrent(u)
            #if !SELFTEST
            if first { NSWorkspace.shared.activateFileViewerSelecting([u]) }
            #endif
            return ["name": u.lastPathComponent, "first": first] as [String: Any]
        case "capture":
            guard let u = webURL(b["url"]) else { throw Fail("неверный адрес") }
            return try await Capture().run(u)
        case "fetch": return await fetch(b["urls"] as? [String] ?? [], referer: b["referer"] as? String)
        default: throw Fail("неизвестная команда")
        }
        return nil
    }
    func webURL(_ v: Any?) -> URL? {
        guard let s = v as? String, let u = URL(string: s), ["http", "https"].contains(u.scheme?.lowercased() ?? ""), u.host != nil else { return nil }
        return u
    }
    func askSave(_ name: String, _ type: UTType) async -> URL? {
        #if SELFTEST
        return URL(fileURLWithPath: CommandLine.arguments[2]).appendingPathComponent(name)
        #else
        let p = NSSavePanel()
        p.nameFieldStringValue = name
        p.allowedContentTypes = [type]
        p.canCreateDirectories = true
        return await p.beginSheetModal(for: window) == .OK ? p.url : nil
        #endif
    }
    /// Проект лежит внутри ZIP рядом с сайтом. Старые файлы .sitebuilder открываются как есть.
    func project(_ u: URL) async throws -> String {
        guard u.pathExtension.lowercased() == "zip" else { return try String(contentsOf: u, encoding: .utf8) }
        let out = Pipe(), t = Process()
        t.executableURL = URL(fileURLWithPath: "/usr/bin/unzip")
        t.arguments = ["-p", u.path, "*/project.sitebuilder"]
        t.standardOutput = out
        t.standardError = FileHandle.nullDevice
        try t.run()
        let d = await Task.detached { out.fileHandleForReading.readDataToEndOfFile() }.value
        guard !d.isEmpty, let s = String(data: d, encoding: .utf8) else { throw Fail("в этом ZIP нет проекта «Сборщика сайтов»") }
        return s
    }
    func export(_ files: [[String: Any]], to zip: URL) async throws {
        let fm = FileManager.default, tmp = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        let root = tmp.appendingPathComponent(zip.deletingPathExtension().lastPathComponent)
        try fm.createDirectory(at: root, withIntermediateDirectories: true)
        defer { try? fm.removeItem(at: tmp) }
        for f in files {
            guard let p = f["path"] as? String, !p.hasPrefix("/"), !p.split(separator: "/").contains("..") else { throw Fail("недопустимое имя файла") }
            let u = root.appendingPathComponent(p)
            try fm.createDirectory(at: u.deletingLastPathComponent(), withIntermediateDirectories: true)
            if let t = f["text"] as? String { try t.write(to: u, atomically: true, encoding: .utf8) }
            else if let s = f["data"] as? String, let d = Data(base64Encoded: s) { try d.write(to: u) }
            else { throw Fail("файл повреждён: \(p)") }
        }
        try await Shots().run(root)
        let out = tmp.appendingPathComponent("out.zip")
        try await tool("/usr/bin/ditto", ["-c", "-k", "--norsrc", "--keepParent", root.path, out.path])
        if fm.fileExists(atPath: zip.path) { _ = try fm.replaceItemAt(zip, withItemAt: out) } else { try fm.moveItem(at: out, to: zip) }
    }
    func fetch(_ urls: [String], referer: String?) async -> [String: Any] {
        let cfg = URLSessionConfiguration.ephemeral
        cfg.timeoutIntervalForRequest = 20
        let s = URLSession(configuration: cfg)
        var out: [String: Any] = [:]
        await withTaskGroup(of: (String, String, Data)?.self) { g in
            for v in urls.prefix(120) {
                let inline = v.hasPrefix("data:image/")
                guard let u = inline ? URL(string: v) : webURL(v) else { continue }
                g.addTask {
                    var r = URLRequest(url: u)
                    if let referer, !inline { r.setValue(referer, forHTTPHeaderField: "Referer") }
                    guard let (d, resp) = try? await s.data(for: r), d.count < 15_000_000, let m = resp.mimeType, m.hasPrefix("image/"),
                          (resp as? HTTPURLResponse)?.statusCode ?? 200 < 400 else { return nil }
                    return (v, m, d)
                }
            }
            for await x in g { if let (k, m, d) = x { out[k] = ["mime": m, "data": d.base64EncodedString()] } }
        }
        return out
    }

    // MARK: Окно
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction) async -> WKNavigationActionPolicy {
        let u = a.request.url, file = u?.isFileURL == true
        guard let frame = a.targetFrame else {
            if a.navigationType == .linkActivated, let l = webURL(u?.absoluteString) { NSWorkspace.shared.open(l) }
            return .cancel
        }
        if frame.isMainFrame { return file && u!.path.hasPrefix(editor.path) ? .allow : .cancel }
        return file ? .cancel : .allow
    }
    func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo) async -> [URL]? {
        let o = NSOpenPanel()
        o.allowsMultipleSelection = p.allowsMultipleSelection
        return await o.beginSheetModal(for: window) == .OK ? o.urls : nil
    }
    #if SELFTEST
    // Только для проверочной сборки: выполняет сценарий и сохраняет снимок окна.
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        Task {
            try? await Task.sleep(nanoseconds: 1_500_000_000)
            let out = URL(fileURLWithPath: CommandLine.arguments[2])
            var log = ""
            do {
                let code = try String(contentsOfFile: CommandLine.arguments[1], encoding: .utf8)
                log = String(describing: try await w.callAsyncJavaScript(code, arguments: [:], in: nil, contentWorld: .page) ?? "nil")
            } catch { log = "ERR \(error)" }
            try? log.write(to: out.appendingPathComponent("log.txt"), atomically: true, encoding: .utf8)
            if let i = try? await w.takeSnapshot(configuration: nil), let t = i.tiffRepresentation {
                try? NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:])?.write(to: out.appendingPathComponent("window.png"))
            }
            exit(0)
        }
    }
    #endif

    // MARK: Меню
    @objc func jsItem(_ i: NSMenuItem) { if let c = i.representedObject as? String { send(c) } }
    /// Когда курсор стоит в поле ввода, правка относится к тексту, иначе к элементам на холсте.
    @objc func editItem(_ i: NSMenuItem) {
        guard let c = i.representedObject as? String else { return }
        web.callAsyncJavaScript("return isTyping()", arguments: [:], in: nil, in: .page) { r in
            if case .success(let v) = r, v as? Bool == true { NSApp.sendAction(Selector((c + ":")), to: nil, from: i) } else { self.send(c) }
        }
    }
    func buildMenu() {
        let bar = NSMenu()
        NSApp.mainMenu = bar
        func menu(_ t: String) -> NSMenu { let i = NSMenuItem(), m = NSMenu(title: t); i.submenu = m; bar.addItem(i); return m }
        func add(_ m: NSMenu, _ t: String, _ key: String, _ cmd: String, edit: Bool = false, _ mods: NSEvent.ModifierFlags = .command) {
            let i = m.addItem(withTitle: t, action: edit ? #selector(editItem) : #selector(jsItem), keyEquivalent: key)
            i.target = self; i.representedObject = cmd; i.keyEquivalentModifierMask = mods
        }
        let a = menu("Сборщик сайтов")
        a.addItem(withTitle: "О программе", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        a.addItem(withTitle: "Проверить обновления…", action: #selector(checkUpdates), keyEquivalent: "").target = self
        a.addItem(.separator())
        a.addItem(withTitle: "Скрыть", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        a.addItem(withTitle: "Завершить", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let f = menu("Файл")
        add(f, "Новый проект", "n", "new"); add(f, "Открыть…", "o", "open"); f.addItem(.separator())
        add(f, "Сохранить", "s", "save"); add(f, "Сохранить как…", "s", "saveAs", [.command, .shift]); f.addItem(.separator())
        add(f, "Скопировать запрос для Claude", "e", "copyPrompt")
        let e = menu("Правка")
        add(e, "Отменить", "z", "undo", edit: true); add(e, "Вернуть", "z", "redo", edit: true, [.command, .shift]); e.addItem(.separator())
        add(e, "Вырезать", "x", "cut", edit: true); add(e, "Копировать", "c", "copy", edit: true); add(e, "Вставить", "v", "paste", edit: true)
        add(e, "Выделить всё", "a", "selectAll", edit: true); e.addItem(.separator())
        add(e, "Дублировать", "d", "dup"); add(e, "Сгруппировать", "g", "group"); add(e, "Разгруппировать", "g", "ungroup", [.command, .shift])
        let v = menu("Вид")
        add(v, "Просмотр сайта", "p", "preview"); add(v, "Крупнее", "=", "zoomIn"); add(v, "Мельче", "-", "zoomOut"); add(v, "Вписать", "0", "zoomFit")
        v.addItem(.separator()); add(v, "Сочетания клавиш", "/", "keys")
        let w = menu("Окно")
        w.addItem(withTitle: "Свернуть", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        NSApp.windowsMenu = w
    }
}

MainActor.assumeIsolated {
    let app = NSApplication.shared, delegate = App()
    app.delegate = delegate
    #if SELFTEST
    app.setActivationPolicy(.prohibited)
    #else
    app.setActivationPolicy(.regular)
    #endif
    withExtendedLifetime(delegate) { app.run() }
}
