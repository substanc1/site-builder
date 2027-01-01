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
/// Картинки и стили старых сайтов берём по https: по http система их не отдаёт.
func secure(_ u: URL) -> URL {
    guard u.scheme == "http", var c = URLComponents(url: u, resolvingAgainstBaseURL: false) else { return u }
    c.scheme = "https"; if c.port == 80 { c.port = nil }; return c.url ?? u
}
func httpURL(_ v: String?) -> URL? {
    guard let v, let u = URL(string: v), ["http", "https"].contains(u.scheme?.lowercased() ?? ""), u.host != nil else { return nil }
    return u
}
@MainActor final class Capture: NSObject, WKNavigationDelegate, WKUIDelegate, NSWindowDelegate {
    private let size = NSSize(width: 1440, height: 900)
    private var web: WKWebView!, window: NSWindow!
    private var person: CheckedContinuation<Bool, Never>?, locked = false // после открытия страница никуда не уходит, что бы мы на ней ни нажали
    private var failed: Error?, committed = false, loaded = false, status = 200

    /// Скрипт из ресурсов программы. record.js записывает движение страницы и ведёт кадры: окно невидимо, сам браузер их не рисует.
    private func script(_ name: String) throws -> String {
        guard let u = Bundle.main.url(forResource: name, withExtension: "js"), let t = try? String(contentsOf: u, encoding: .utf8) else { throw Fail("не найден \(name).js") }
        return t
    }

    func run(_ first: URL, show: Bool) async throws -> [String: Any] {
        let c = WKWebViewConfiguration()
        c.websiteDataStore = .nonPersistent()
        c.applicationNameForUserAgent = "Version/18.0 Safari/605.1.15"
        c.mediaTypesRequiringUserActionForPlayback = .all
        c.userContentController.addUserScript(WKUserScript(source: try script("record"), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web = WKWebView(frame: NSRect(origin: .zero, size: size), configuration: c)
        web.appearance = NSAppearance(named: .aqua) // сайт всегда снимаем в светлом виде, какой бы ни была тема программы
        // Иначе страница считает себя скрытой: переходы стоят, а таймеры срабатывают раз в секунду.
        if web.responds(to: Selector(("_setWindowOcclusionDetectionEnabled:"))) { web.setValue(false, forKey: "windowOcclusionDetectionEnabled") }
        web.navigationDelegate = self
        web.uiDelegate = self
        window = NSWindow(contentRect: NSRect(x: -9000, y: -9000, width: size.width, height: size.height), styleMask: show ? [.titled, .closable] : .borderless, backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        window.contentView = web
        defer { web.stopLoading(); window.delegate = nil; window.orderOut(nil) }
        if show { try await person(first) } else { window.orderBack(nil); try await open(first) }
        let human = (try? await js("return /just a moment|attention required|checking your browser|verify you are human|access denied/i.test(document.title)||!!document.querySelector('#challenge-form,#cf-challenge-running,iframe[src*=\"challenges.cloudflare\"]')")) as? Bool ?? false
        if status >= 400 && status != 404 || human, !show {
            throw Fail("LOCK сайт пускает только обычных посетителей")
        }
        if status == 404 { throw Fail("такой страницы на сайте нет (ошибка 404)") }

        // Сначала просто смотрим: что движется само, что печатается, что появляется при прокрутке.
        locked = true
        _ = try await js("dispatchEvent(new Event('sb-idle'));return 1"); try await pause(4)
        _ = try await js("dispatchEvent(new Event('sb-idle'));document.documentElement.style.setProperty('scroll-behavior','auto','important');return 1")
        var look = 0.0; let deep = min(try await pageHeight(), 12000)
        while look < deep { look += 300; _ = try await js("scrollTo(0,\(look));return 1"); try await pause(0.16) }
        try await pause(0.8); _ = try await js("scrollTo(0,0);return 1"); try await pause(0.6)
        _ = try await js("dispatchEvent(new Event('sb-mo'));return 1")
        // Прокрутка, чтобы подгрузились ленивые картинки и сработали анимации появления.
        _ = try await js("const s=document.createElement('style');s.id='sb-still';s.textContent='html{scroll-behavior:auto!important}*,*::before,*::after{transition:none!important}';document.head.append(s);for(const i of document.querySelectorAll('img[loading=lazy]'))i.loading='eager';return 1")
        var height = min(try await pageHeight(), 14000), y = 0.0
        while y < height { _ = try await js("scrollTo(0,\(y));\(settle)return 1"); try await pause(0.15); y += 700 }
        height = min(try await pageHeight(), 14000)
        _ = try await js("scrollTo(0,0);\(settle)return 1")
        try await pause(0.6)
        _ = try await js("\(settle)await Promise.race([Promise.all([...document.images].map(i=>{i.decoding='sync';return i.decode().catch(()=>0)})),new Promise(r=>setTimeout(r,5000))]);return 1")
        // Стили с других адресов страница прочитать не даёт, поэтому скачиваем их сами.
        let far = (try? await js("const o=new Set;for(const s of document.styleSheets){try{s.cssRules;for(const r of s.cssRules)if(r.styleSheet){try{r.styleSheet.cssRules}catch{o.add(r.styleSheet.href)}}}catch{if(s.href)o.add(s.href)}}for(const u of document.querySelectorAll('svg use')){const h=u.getAttribute('href')||u.getAttribute('xlink:href')||'';if(h&&h[0]!=='#')o.add(new URL(h,location.href).href.split('#')[0])}return [...o].slice(0,24)")) as? [String] ?? []
        sheets = await texts(far)

        let code = try script("extract"), tap = try script("opened")
        let layers = try await js(code, ["SHEETS": sheets, "FIRST": true], 60) as? String ?? "{\"sections\":[],\"els\":[]}"
        let title = web.title ?? ""
        // Тот же сайт на планшете и телефоне: места элементов берём настоящие, а не придумываем.
        var other: [String: String] = [:], pics: [String: String] = [:]; let plain = settle
        for (v, w) in [("t", 834.0), ("m", 390.0)] {
            try await resize(w)
            other[v] = try? await js(code, ["SHEETS": sheets, "FIRST": false], 40) as? String
            pics.merge(await crops("@" + v)) { a, _ in a }
            #if SELFTEST
            settle = frozen; defer { settle = plain }
            if let d = try? await photo(w) { try? d.write(to: URL(fileURLWithPath: CommandLine.arguments[2]).appendingPathComponent("site-\(v).jpg")) }
            #endif
        }
        try await resize(size.width)
        settle = frozen
        let shot = try await photo(size.width)
        #if SELFTEST
        try? shot.write(to: URL(fileURLWithPath: CommandLine.arguments[2]).appendingPathComponent("site-d.jpg"))
        #endif
        var out: [String: Any] = ["title": title, "shot": shot.base64EncodedString(), "layers": layers, "crops": pics.merging(await crops("")) { a, _ in a }, "url": web.url?.absoluteString ?? first.absoluteString]
        for (v, l) in other { out["layers_" + v] = l }
        // Меню открываем в самом конце: после нажатия страница уже другая.
        for (v, w) in [("m", 390.0), ("t", 834.0)] {
            try await resize(w)
            if let t = try? await js(tap, [:], 25) as? String, !t.isEmpty { out["menu_" + v] = t }
        }
        return out
    }
    private var sheets: [String: String] = [:]
    /// Открывает адрес. Полной загрузки не ждём: видео, чаты и 3D-сцены могут грузиться бесконечно, а страница уже готова.
    private func open(_ first: URL) async throws {
        var tries = [first]
        if first.scheme == "https", var c = URLComponents(url: first, resolvingAgainstBaseURL: false) {
            if let h = c.host, !h.hasPrefix("www."), h.split(separator: ".").count == 2 { c.host = "www." + h; if let u = c.url { tries.append(u) }; c.host = h }
            c.scheme = "http"; if let u = c.url { tries.append(u) }
        }
        var last: Error = Fail("сайт не ответил")
        for u in tries {
            failed = nil; committed = false; loaded = false; status = 200
            web.load(URLRequest(url: u, timeoutInterval: 30))
            let t0 = Date(); var still = 0, size = -1, ready = Date?.none
            while true {
                try await pause(0.4)
                if let e = failed { last = e; break }
                let t = Date().timeIntervalSince(t0)
                if !committed { if t > 30 { last = Fail("сайт не ответил за 30 секунд"); web.stopLoading(); break }; continue }
                if loaded { try await pause(1.5); return }
                // Страница построена и больше не меняется: можно снимать.
                let n = ((try? await js("return document.readyState==='loading'?-1:document.body?document.body.getElementsByTagName('*').length:-1", [:], 6)) as? NSNumber)?.intValue ?? -1
                if n > 5 { ready = ready ?? Date() }
                still = n > 5 && n == size ? still + 1 : 0; size = n
                if let r = ready, still >= 5, Date().timeIntervalSince(r) > 6 { return }
                if t > 45 { if ready != nil { return }; last = Fail("страница слишком тяжёлая и не открылась за 45 секунд"); web.stopLoading(); break }
            }
        }
        throw last
    }
    /// Обычное окно: человек сам входит на сайт или проходит проверку, потом нажимает кнопку.
    private func person(_ u: URL) async throws {
        window.title = "Откройте нужную страницу и нажмите «Скопировать»"
        let b = NSButton(title: "Скопировать эту страницу", target: self, action: #selector(taken)); b.bezelStyle = .rounded; b.keyEquivalent = "\r"; b.sizeToFit()
        let a = NSTitlebarAccessoryViewController(); a.view = NSView(frame: NSRect(x: 0, y: 0, width: b.frame.width + 16, height: 30)); b.setFrameOrigin(NSPoint(x: 0, y: 0)); a.view.addSubview(b); a.layoutAttribute = .right
        window.addTitlebarAccessoryViewController(a); window.delegate = self; window.center(); window.makeKeyAndOrderFront(nil)
        web.load(URLRequest(url: u))
        guard await withCheckedContinuation({ person = $0 }) else { throw Fail("STOP") }
        status = 200
    }
    @objc private func taken() { let p = person; person = nil; p?.resume(returning: true) }
    func windowWillClose(_ n: Notification) { let p = person; person = nil; p?.resume(returning: false) }
    private func texts(_ urls: [String]) async -> [String: String] {
        let cfg = URLSessionConfiguration.ephemeral; cfg.timeoutIntervalForRequest = 12
        let s = URLSession(configuration: cfg), ref = web.url?.absoluteString
        return await withTaskGroup(of: (String, String)?.self) { g in
            for v in urls { guard let u = httpURL(v).map(secure) else { continue }
                g.addTask { var r = URLRequest(url: u); r.setValue(ref, forHTTPHeaderField: "Referer"); r.setValue("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15", forHTTPHeaderField: "User-Agent")
                    guard let (d, resp) = try? await s.data(for: r), d.count < 4_000_000, (resp as? HTTPURLResponse)?.statusCode ?? 200 < 400 else { return nil }
                    return (v, String(decoding: d, as: UTF8.self)) } }
            var out: [String: String] = [:]; for await x in g { if let x { out[x.0] = x.1 } }; return out
        }
    }
    /// Рисованные сцены и видео без обложки снимаем отдельной картинкой, без надписей поверх.
    private func crops(_ mark: String) async -> [String: String] {
        var out: [String: String] = [:]
        guard let ids = (try? await js("return [...document.querySelectorAll('[data-sb-crop]')].slice(0,12).map(n=>n.getAttribute('data-sb-crop'))")) as? [String] else { return out }
        for id in ids {
            guard let r = (try? await js("let s=document.getElementById('sb-crop');if(!s){s=document.createElement('style');s.id='sb-crop';document.head.append(s)}s.textContent='body *{visibility:hidden!important}[data-sb-crop=\"\(id)\"],[data-sb-crop=\"\(id)\"] *{visibility:visible!important}';const n=document.querySelector('[data-sb-crop=\"\(id)\"]');n.scrollIntoView({block:'start'});const b=n.getBoundingClientRect();return [b.left,b.top,b.width,b.height]")) as? [NSNumber], r.count == 4 else { continue }
            try? await pause(0.25)
            let q = NSRect(x: r[0].doubleValue, y: r[1].doubleValue, width: r[2].doubleValue, height: r[3].doubleValue).intersection(NSRect(origin: .zero, size: size)); if q.width < 8 || q.height < 8 { continue }
            let c = WKSnapshotConfiguration(); c.rect = q
            if let i = try? await web.takeSnapshot(configuration: c), let t = i.tiffRepresentation, let b = NSBitmapImageRep(data: t), mark.isEmpty || !blank(b), let d = b.representation(using: .jpeg, properties: [.compressionFactor: 0.86]) { out[id + mark] = d.base64EncodedString() }
        }
        _ = try? await js("document.getElementById('sb-crop')?.remove();return 1")
        return out
    }
    /// На узком экране сцена или видео иногда не успевает нарисоваться: тогда остаётся снимок с компьютера.
    private func blank(_ b: NSBitmapImageRep) -> Bool {
        var n: [Int: Int] = [:]
        for y in 0..<14 { for x in 0..<14 { if let c = b.colorAt(x: b.pixelsWide * (2 * x + 1) / 28, y: b.pixelsHigh * (2 * y + 1) / 28)?.usingColorSpace(.deviceRGB) { n[Int(c.redComponent * 15) << 8 | Int(c.greenComponent * 15) << 4 | Int(c.blueComponent * 15), default: 0] += 1 } } }
        return (n.values.max() ?? 0) > 170
    }
    private func resize(_ w: Double) async throws {
        window.setContentSize(NSSize(width: w, height: size.height)); web.frame = NSRect(x: 0, y: 0, width: w, height: size.height)
        try await pause(0.5)
        _ = try await js("scrollTo(0,0);\(settle)await Promise.race([Promise.all([...document.images].map(i=>{i.decoding='sync';return i.decode().catch(()=>0)})),new Promise(r=>setTimeout(r,4000))]);return 1")
        // Некоторые сайты перестраивают шапку с задержкой: ждём, пока верх страницы перестанет меняться.
        _ = try? await js("const sign=()=>{let n=0,s=document.documentElement.scrollHeight;for(const e of document.querySelectorAll('header *,nav *,[role=banner] *')){const r=e.getBoundingClientRect();if(r.top<300&&r.width&&r.height&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})){n++;s+=r.left+r.top}if(n>600)break}return n+' '+Math.round(s)};let was='',same=0;for(let i=0;i<14&&same<3;i++){const now=sign();same=now===was?same+1:0;was=now;await new Promise(r=>setTimeout(r,220))}\(settle)return 1", [:], 6)
    }
    private func photo(_ width: Double) async throws -> Data {
        let height = min(try await pageHeight(), 14000)
        guard let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(width), pixelsHigh: Int(max(height, 200)), bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0),
              let ctx = NSGraphicsContext(bitmapImageRep: rep) else { throw Fail("не хватило памяти для снимка") }
        var y = 0.0
        while y < height {
            // Закреплённые панели нужны на снимке один раз.
            let hide = y > 0 ? "document.querySelectorAll('body *').forEach(e=>{if(/fixed|sticky/.test(getComputedStyle(e).position)&&!e.dataset.sbo){e.dataset.sbo='1';e.style.setProperty('opacity','0','important')}});" : ""
            let at = (try await js("scrollTo(0,\(y));\(hide)\(settle)return scrollY") as? NSNumber)?.doubleValue ?? y
            try await pause(0.2)
            let shot = try await web.takeSnapshot(configuration: nil)
            NSGraphicsContext.saveGraphicsState()
            NSGraphicsContext.current = ctx
            shot.draw(in: NSRect(x: 0, y: Double(rep.pixelsHigh) - at - size.height, width: width, height: size.height))
            NSGraphicsContext.restoreGraphicsState()
            y += size.height
        }
        _ = try await js("document.querySelectorAll('[data-sbo]').forEach(e=>{e.style.removeProperty('opacity');delete e.dataset.sbo});scrollTo(0,0);return 1")
        guard let jpg = rep.representation(using: .jpeg, properties: [.compressionFactor: 0.8]) else { throw Fail("снимок не сохранился") }
        return jpg
    }
    /// В невидимом окне анимации стоят на месте, поэтому доводим их до конца сами.
    private let frozen = "document.getAnimations().forEach(a=>{const t=a.effect&&a.effect.getTiming();if(t&&t.iterations===Infinity){a.currentTime=Math.max(0,t.delay);a.pause()}else try{a.finish()}catch{a.cancel()}});"
    private var settle = "document.getAnimations().forEach(a=>{try{a.finish()}catch{a.cancel()}});"
    private func pause(_ s: Double) async throws { try await Task.sleep(nanoseconds: UInt64(s * 1e9)) }
    /// Страница может занять процессор надолго, поэтому у каждого обращения к ней есть предел.
    private func js(_ code: String, _ args: [String: Any] = [:], _ limit: Double = 25) async throws -> Any? {
        final class Once { var k: CheckedContinuation<Any?, Error>?; init(_ k: CheckedContinuation<Any?, Error>) { self.k = k }; func done(_ r: Result<Any?, Error>) { let q = k; k = nil; q?.resume(with: r) } }
        return try await withCheckedThrowingContinuation { (k: CheckedContinuation<Any?, Error>) in
            let once = Once(k)
            web.callAsyncJavaScript(code, arguments: args, in: nil, in: .defaultClient) { r in once.done(r.map { $0 as Any? }) }
            DispatchQueue.main.asyncAfter(deadline: .now() + limit) { once.done(.failure(Fail("страница не отвечает"))) }
        }
    }
    private func pageHeight() async throws -> Double {
        (try await js("return Math.max(document.documentElement.scrollHeight,document.body.scrollHeight)") as? NSNumber)?.doubleValue ?? 900
    }
    private func no(_ e: Error) {
        let n = e as NSError; if n.code == NSURLErrorCancelled || n.domain == "WebKitErrorDomain" && n.code == 102 { return }
        switch n.code {
        case NSURLErrorCannotFindHost, NSURLErrorDNSLookupFailed: failed = Fail("такого адреса нет, проверьте буквы")
        case NSURLErrorNotConnectedToInternet: failed = Fail("нет интернета")
        case NSURLErrorTimedOut, NSURLErrorCannotConnectToHost, NSURLErrorNetworkConnectionLost: failed = Fail("сайт не отвечает")
        case NSURLErrorServerCertificateUntrusted, NSURLErrorServerCertificateHasBadDate, NSURLErrorServerCertificateHasUnknownRoot, NSURLErrorSecureConnectionFailed: failed = Fail("у сайта неисправна защита соединения")
        default: failed = e }
    }
    func webView(_ w: WKWebView, didCommit n: WKNavigation!) { committed = true }
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) { loaded = true }
    func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { if !committed { no(e) } }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { no(e) }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { failed = Fail("странице не хватило памяти") }
    func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse) async -> WKNavigationResponsePolicy {
        guard r.isForMainFrame else { return r.canShowMIMEType ? .allow : .cancel }
        status = (r.response as? HTTPURLResponse)?.statusCode ?? 200
        if !r.canShowMIMEType { failed = Fail("по ссылке лежит файл, а не страница"); return .cancel }
        return .allow
    }
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        if !locked, a.navigationType == .linkActivated, let u = httpURL(a.request.url?.absoluteString) { w.load(URLRequest(url: u)) }
        return nil
    }
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction) async -> WKNavigationActionPolicy {
        if locked, a.targetFrame?.isMainFrame ?? true { return a.request.url?.absoluteString.components(separatedBy: "#")[0] == w.url?.absoluteString.components(separatedBy: "#")[0] && a.request.url?.fragment != nil ? .allow : .cancel }
        return ["http", "https", "about", "data", "blob"].contains(a.request.url?.scheme?.lowercased() ?? "") ? .allow : .cancel
    }
}

/// Забирает макет по открытой ссылке Adobe XD: экраны, слои и картинки.
enum XD {
    private static let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 60
        c.httpMaximumConnectionsPerHost = 8
        return URLSession(configuration: c)
    }()
    private static func get(_ u: URL) async throws -> Data {
        for i in 0..<3 {
            if i > 0 { try await Task.sleep(nanoseconds: 700_000_000) }
            if let (d, r) = try? await session.data(from: u), (r as? HTTPURLResponse)?.statusCode == 200 { return d }
        }
        throw Fail("Adobe не отдал файл макета")
    }
    static func load(_ link: String) async throws -> [String: Any] {
        guard let r = link.range(of: "xd\\.adobe\\.com/view/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}-[0-9a-f]{4}", options: .regularExpression),
              let page = URL(string: "https://" + link[r] + "/") else { throw Fail("это не ссылка на макет Adobe XD") }
        let html = String(decoding: try await get(page), as: UTF8.self)
        guard let at = html.range(of: "prototypeData"), let from = html[at.upperBound...].firstIndex(of: "{"), let raw = object(html[from...]),
              let p = try? JSONSerialization.jsonObject(with: raw) as? [String: Any], let m = p["manifest"] as? [String: Any], let id = m["id"] as? String,
              let q = (p["linkTemplate"] as? [String: Any])?["data"] as? [String: String], let boards = m["artboards"] as? [[String: Any]] else { throw Fail("макет закрыт паролем или удалён") }
        func part(_ component: Any?) async throws -> Data {
            guard let component = component as? String, var c = URLComponents(string: "https://cdn-sharing.adobecc.com/content/storage/id/\(id);revision=0") else { throw Fail("в макете не хватает файла") }
            c.queryItems = [URLQueryItem(name: "component_id", value: component)] + q.map { URLQueryItem(name: $0.key, value: $0.value) }
            guard let u = c.url else { throw Fail("в макете не хватает файла") }
            return try await get(u)
        }
        // Из всех экранов берём по одному на устройство.
        func width(_ b: [String: Any]) -> Double { (b["bounds"] as? [String: Any])?["width"] as? Double ?? 0 }
        func pick(_ r: ClosedRange<Double>, _ want: Double) -> [String: Any]? { boards.filter { r.contains(width($0)) }.min { abs(width($0) - want) < abs(width($1) - want) } }
        guard let d = pick(1200...2600, 1366) ?? boards.max(by: { width($0) < width($1) }) else { throw Fail("в макете нет экранов") }
        var out: [[String: Any]] = [], thumb = ""
        for (v, b) in [("d", d), ("t", pick(700...1100, 1024)), ("m", pick(300...480, 390))] as [(String, [String: Any]?)] {
            guard let b, v == "d" || width(b) != width(d) else { continue }
            let parts = b["components"] as? [[String: Any]] ?? []
            let agc = try await part(parts.first { $0["rel"] as? String == "primary" }?["id"])
            out.append(["v": v, "bounds": b["bounds"] ?? [:], "agc": String(decoding: agc, as: UTF8.self)])
            if v == "d", let t = parts.first(where: { $0["rel"] as? String == "thumbnail" }), let data = try? await part(t["id"]), let (_, s) = shrink(data, 2000, opaque: true) { thumb = s.base64EncodedString() }
        }
        var res: [String: Any] = [:]
        try await withThrowingTaskGroup(of: (String, String, Data)?.self) { g in
            for (k, v) in m["resources"] as? [String: [String: Any]] ?? [:] {
                g.addTask { let d = try await part(v["id"]); return shrink(d, 1800).map { (k, $0.0, $0.1) } }
            }
            for try await x in g { if let (k, mime, d) = x { res[k] = ["mime": mime, "data": d.base64EncodedString()] } }
        }
        return ["name": m["name"] as? String ?? "Макет", "boards": out, "res": res, "thumb": thumb]
    }
    /// Первый объект JSON в тексте страницы, до парной скобки.
    private static func object(_ s: Substring) -> Data? {
        var depth = 0, quoted = false, skip = false, out: [UInt8] = []
        for c in s.utf8 {
            out.append(c)
            if skip { skip = false; continue }
            if quoted { if c == 92 { skip = true } else if c == 34 { quoted = false }; continue }
            if c == 34 { quoted = true } else if c == 123 { depth += 1 } else if c == 125 { depth -= 1; if depth == 0 { return Data(out) } }
        }
        return nil
    }
    /// Фото из макета бывают по 5000 точек, для сайта столько не нужно.
    static func shrink(_ d: Data, _ side: Int, opaque: Bool = false) -> (String, Data)? {
        guard let s = CGImageSourceCreateWithData(d as CFData, nil),
              let i = CGImageSourceCreateThumbnailAtIndex(s, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: side] as CFDictionary) else { return nil }
        let alpha = !opaque && ![.none, .noneSkipLast, .noneSkipFirst].contains(i.alphaInfo) && (CGImageSourceGetType(s) as String?) != "public.jpeg"
        let rep = NSBitmapImageRep(cgImage: i)
        guard let out = alpha ? rep.representation(using: .png, properties: [:]) : rep.representation(using: .jpeg, properties: [.compressionFactor: 0.8]) else { return nil }
        return (alpha ? "image/png" : "image/jpeg", out)
    }
}

/// Свободные шрифты Google. Скачиваются один раз и дальше берутся с диска.
enum Fonts {
    static func load(_ family: String, _ weight: Int, _ italic: Bool) async throws -> [String: Any] {
        guard family.range(of: "^[A-Za-z0-9 ]{2,40}$", options: .regularExpression) != nil, (100...900).contains(weight) else { throw Fail("неверное имя шрифта") }
        let dir = support.appendingPathComponent("fonts"), f = dir.appendingPathComponent("\(family)-\(weight)\(italic ? "i" : "").ttf")
        if let d = try? Data(contentsOf: f) { return ["data": d.base64EncodedString()] }
        // Простому клиенту Google отдаёт один файл со всеми буквами, включая русские.
        var r = URLRequest(url: URL(string: "https://fonts.googleapis.com/css2?family=\(family.replacingOccurrences(of: " ", with: "+")):ital,wght@\(italic ? 1 : 0),\(weight)")!)
        r.setValue("SiteBuilder", forHTTPHeaderField: "User-Agent")
        var (css, resp) = try await URLSession.shared.data(for: r)
        if (resp as? HTTPURLResponse)?.statusCode != 200, !italic {
            r.url = URL(string: "https://fonts.googleapis.com/css2?family=\(family.replacingOccurrences(of: " ", with: "+")):wght@\(weight)")
            (css, resp) = try await URLSession.shared.data(for: r)
        }
        guard (resp as? HTTPURLResponse)?.statusCode == 200, let t = String(data: css, encoding: .utf8), let a = t.range(of: "https://fonts\\.gstatic\\.com/[^)]+", options: .regularExpression), let u = URL(string: String(t[a])) else { throw Fail("нет такого начертания") }
        let (d, fr) = try await URLSession.shared.data(from: u)
        guard (fr as? HTTPURLResponse)?.statusCode == 200, d.count > 1000, d.count < 20_000_000 else { throw Fail("шрифт не скачался") }
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        try d.write(to: f, options: .atomic)
        return ["data": d.base64EncodedString()]
    }
}

/// Библиотека макетов пользователя. Лежит только на этом Mac.
enum Library {
    static let dir = support.appendingPathComponent("library")
    /// Примеры, которые идут вместе с программой. Их имена начинаются с ex-, файлы лежат внутри программы.
    static let own = Bundle.main.resourceURL!.appendingPathComponent("examples")
    static func run(_ b: [String: Any]) throws -> Any? {
        let fm = FileManager.default, id = b["id"] as? String ?? "", ok = id.range(of: "^[a-z0-9-]{1,60}$", options: .regularExpression) != nil
        func file(_ ext: String) throws -> URL { guard ok else { throw Fail("неверное имя макета") }; return dir.appendingPathComponent(id + ext) }
        switch b["op"] as? String ?? "" {
        case "list":
            var cards: [URL] = []
            for place: URL in [dir, own] { cards += (try? fm.contentsOfDirectory(at: place, includingPropertiesForKeys: nil)) ?? [] }
            cards = cards.filter { (u: URL) -> Bool in u.pathExtension == "card" }
            cards.sort { (a: URL, b: URL) -> Bool in a.path < b.path }
            var texts: [String] = []
            for u in cards { if let t = try? String(contentsOf: u, encoding: .utf8) { texts.append(t) } }
            return texts
        case "get": return try String(contentsOf: id.hasPrefix("ex-") && ok ? own.appendingPathComponent(id + ".site") : file(".site"), encoding: .utf8)
        case "put":
            try fm.createDirectory(at: dir, withIntermediateDirectories: true)
            try (b["site"] as? String ?? "").write(to: file(".site"), atomically: true, encoding: .utf8)
            try (b["card"] as? String ?? "").write(to: file(".card"), atomically: true, encoding: .utf8)
        case "del":
            #if SELFTEST
            try fm.removeItem(at: file(".site"))
            #else
            try fm.trashItem(at: file(".site"), resultingItemURL: nil)
            #endif
            try fm.removeItem(at: file(".card"))
        default: throw Fail("неизвестная команда библиотеки")
        }
        return nil
    }
}

/// Папка пользователя: что в неё положили, то программа находит сама. Дальше этой папки не заглядываем.
@MainActor final class Folder {
    static let parts = ["Макеты", "Картинки и SVG", "Стили CSS", "Шрифты"]
    static let kinds: [String: String] = ["txt": "links", "md": "links", "sitebuilder": "project", "css": "css", "svg": "svg", "png": "photo", "jpg": "photo", "jpeg": "photo", "webp": "photo", "heic": "photo", "ttf": "font", "otf": "font", "woff": "font", "woff2": "font"]
    static let settings = support.appendingPathComponent("settings.json")
    var changed: () -> Void = {}
    private var stream: FSEventStreamRef?
    private(set) var root: URL

    init() {
        #if SELFTEST
        root = URL(fileURLWithPath: CommandLine.arguments[2]).appendingPathComponent("Сборщик сайтов")
        #else
        root = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Сборщик сайтов")
        if let d = try? Data(contentsOf: Self.settings), let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any], let p = o["folder"] as? String, !p.isEmpty { root = URL(fileURLWithPath: p) }
        #endif
    }
    func run(_ b: [String: Any]) async throws -> Any? {
        let fm = FileManager.default
        switch b["op"] as? String ?? "" {
        case "settings": return try? String(contentsOf: Self.settings, encoding: .utf8)
        case "save":
            var o = (try? JSONSerialization.jsonObject(with: Data((b["text"] as? String ?? "{}").utf8)) as? [String: Any]) ?? [:]
            o["folder"] = root.path
            try fm.createDirectory(at: support, withIntermediateDirectories: true)
            try JSONSerialization.data(withJSONObject: o, options: [.prettyPrinted, .sortedKeys]).write(to: Self.settings, options: .atomic)
        case "make": try make(); watch()
        case "open": try make(); watch(); NSWorkspace.shared.open(root)
        case "choose":
            let p = NSOpenPanel(); p.canChooseDirectories = true; p.canChooseFiles = false; p.canCreateDirectories = true; p.prompt = "Выбрать"
            guard await p.begin() == .OK, let u = p.url else { return nil }
            root = u; try make(); watch(); return u.path
        case "scan": return ["path": root.path, "ready": fm.fileExists(atPath: root.path), "files": scan()] as [String: Any]
        case "read":
            guard let r = b["path"] as? String, let u = inside(r) else { throw Fail("файл вне папки") }
            let d = try Data(contentsOf: u); guard d.count < 40_000_000 else { throw Fail("файл больше 40 МБ") }
            return d.base64EncodedString()
        default: throw Fail("неизвестная команда папки")
        }
        return nil
    }
    private func make() throws {
        for p in Self.parts { try FileManager.default.createDirectory(at: root.appendingPathComponent(p), withIntermediateDirectories: true) }
        let note = root.appendingPathComponent("Что сюда класть.txt")
        if !FileManager.default.fileExists(atPath: note.path) { try """
        Программа сама находит всё, что лежит в этих папках.

        Макеты: текстовый файл со ссылками на Adobe XD, по одной в строке: Simple - Название (ссылка). Или сохранённый проект .sitebuilder.
        Картинки и SVG: файл со словом logo в имени станет логотипом. Значок lunch-menu.svg встанет к ссылке Lunch Menu. Фото с hero в имени пойдёт на первый экран.
        Стили CSS: цвета из :root, классы .btn и .card, анимации @keyframes.
        Шрифты: файлы ttf, otf, woff, woff2. Ссылку Adobe Fonts или Google Fonts можно положить сюда текстовым файлом.
        """.write(to: note, atomically: true, encoding: .utf8) }
    }
    private func inside(_ r: String) -> URL? {
        let u = root.appendingPathComponent(r).resolvingSymlinksInPath().standardizedFileURL, base = root.resolvingSymlinksInPath().standardizedFileURL.path + "/"
        return u.path.hasPrefix(base) ? u : nil
    }
    private func scan() -> [[String: Any]] {
        guard let e = FileManager.default.enumerator(at: root, includingPropertiesForKeys: [.fileSizeKey, .contentModificationDateKey, .isRegularFileKey], options: [.skipsHiddenFiles, .skipsPackageDescendants]) else { return [] }
        var out: [[String: Any]] = []
        for case let u as URL in e {
            if e.level > 4 { e.skipDescendants(); continue }
            guard let k = Self.kinds[u.pathExtension.lowercased()], u.lastPathComponent != "Что сюда класть.txt", let v = try? u.resourceValues(forKeys: [.fileSizeKey, .contentModificationDateKey, .isRegularFileKey]), v.isRegularFile == true else { continue }
            let path = u.pathComponents.suffix(e.level).joined(separator: "/") // так имя верно и для папки-ссылки
            var o: [String: Any] = ["path": path, "name": u.lastPathComponent, "kind": k, "size": v.fileSize ?? 0, "time": Int(v.contentModificationDate?.timeIntervalSince1970 ?? 0)]
            if k == "font", let d = (CTFontManagerCreateFontDescriptorsFromURL(u as CFURL) as? [CTFontDescriptor])?.first {
                o["family"] = CTFontDescriptorCopyAttribute(d, kCTFontFamilyNameAttribute) as? String
                let t = CTFontDescriptorCopyAttribute(d, kCTFontTraitsAttribute) as? [CFString: Any], f = CTFontCreateWithFontDescriptor(d, 12, nil)
                o["italic"] = CTFontGetSymbolicTraits(f).contains(.traitItalic)
                if let os2 = CTFontCopyTable(f, CTFontTableTag(kCTFontTableOS2), []) as Data?, os2.count > 6 { o["weight"] = Int(os2[4]) << 8 | Int(os2[5]) } else if let w = t?[kCTFontWeightTrait] as? Double { o["weight"] = w > 0.5 ? 800 : w > 0.3 ? 700 : w > 0.2 ? 600 : w < -0.3 ? 300 : 400 }
                if let v = CTFontCopyVariationAxes(f) as? [[CFString: Any]], let w = v.first(where: { ($0[kCTFontVariationAxisIdentifierKey] as? Int) == 0x77676874 }), let a = w[kCTFontVariationAxisMinimumValueKey] as? Double, let z = w[kCTFontVariationAxisMaximumValueKey] as? Double { o["range"] = "\(Int(a)) \(Int(z))" }
            }
            out.append(o); if out.count >= 600 { break }
        }
        return out.sorted { ($0["path"] as! String) < ($1["path"] as! String) }
    }
    func watch() {
        if let s = stream { FSEventStreamStop(s); FSEventStreamInvalidate(s); FSEventStreamRelease(s); stream = nil }
        guard FileManager.default.fileExists(atPath: root.path) else { return }
        var c = FSEventStreamContext(version: 0, info: Unmanaged.passUnretained(self).toOpaque(), retain: nil, release: nil, copyDescription: nil)
        stream = FSEventStreamCreate(nil, { _, info, _, _, _, _ in
            guard let info else { return }; let me = Unmanaged<Folder>.fromOpaque(info).takeUnretainedValue()
            MainActor.assumeIsolated { me.changed() }
        }, &c, [root.path] as CFArray, FSEventStreamEventId(kFSEventStreamEventIdSinceNow), 1.0, FSEventStreamCreateFlags(kFSEventStreamCreateFlagNone))
        if let s = stream { FSEventStreamSetDispatchQueue(s, .main); FSEventStreamStart(s) }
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
        // Снимок неподвижен: счётчики, слайды и закреплённая шапка стоят на своих местах.
        c.userContentController.addUserScript(WKUserScript(source: "document.documentElement.dataset.still='1'", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let web = WKWebView(frame: NSRect(x: 0, y: 0, width: width, height: 900), configuration: c)
        web.appearance = NSAppearance(named: .aqua) // сайт всегда снимаем в светлом виде, какой бы ни была тема программы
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
        let still = "document.querySelectorAll('.e').forEach(e=>e.classList.add('on'));document.getAnimations().forEach(a=>{const t=a.effect&&a.effect.getTiming();if(t&&t.iterations===Infinity){a.currentTime=Math.max(0,t.delay);a.pause()}else try{a.finish()}catch{a.cancel()}});"
        _ = try await js("await document.fonts.ready;await Promise.all([...document.images].map(i=>{i.loading='eager';i.decoding='sync';return i.decode().catch(()=>0)}));\(still)return 1")
        let list = try await js("return [...document.querySelectorAll('.s')].map(s=>{const r=s.getBoundingClientRect();return [r.top+scrollY,r.height]})") as? [[Double]] ?? []
        let total = list.map { $0[0] + $0[1] }.max() ?? 0
        guard total > 0 else { return }
        let dir = root.appendingPathComponent("reference/" + name)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        // Claude уменьшает картинки длиннее 2576 точек, и мелкий текст пропадает. Поэтому блоки режем, а страница целиком идёт обзором.
        let fit = min(scale, Self.tall / total)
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
            if i < names.count { try slices(part, dir.appendingPathComponent(names[i])) }
        }
        // Открытое меню-бургер снимаем отдельно.
        if try await js("scrollTo(0,0);const b=[...document.querySelectorAll('.mb')].find(b=>getComputedStyle(b).display!=='none');if(!b)return false;scrollTo(0,b.getBoundingClientRect().top+scrollY-10);b.click();await new Promise(r=>setTimeout(r,80));return true") as? Bool == true, let c = canvas(width * scale, 900 * scale) {
            draw(try await web.takeSnapshot(configuration: nil), c, NSRect(x: 0, y: 0, width: width * scale, height: 900 * scale))
            try c.representation(using: .png, properties: [:])?.write(to: dir.appendingPathComponent("menu-open.png"))
        }
        try page.representation(using: .png, properties: [:])?.write(to: dir.appendingPathComponent("page.png"))
    }
    static let tall = 2400.0
    /// Высокий снимок делим на равные части: name.png, name-2.png, name-3.png.
    private func slices(_ rep: NSBitmapImageRep, _ to: URL) throws {
        guard let img = rep.cgImage else { throw Fail("снимок не получился") }
        let n = max(1, Int((Double(img.height) / Self.tall).rounded(.up))), h = Int((Double(img.height) / Double(n)).rounded(.up))
        for k in 0..<n {
            guard let part = n == 1 ? img : img.cropping(to: CGRect(x: 0, y: k * h, width: img.width, height: min(h, img.height - k * h))) else { continue }
            let u = k == 0 ? to : to.deletingPathExtension().deletingLastPathComponent().appendingPathComponent("\(to.deletingPathExtension().lastPathComponent)-\(k + 1).png")
            try NSBitmapImageRep(cgImage: part).representation(using: .png, properties: [:])?.write(to: u)
        }
    }
    /// Если архив выходит тяжелее 28 МБ, самые большие снимки становятся JPEG: у организаций предел на файл бывает 30 МБ.
    static func lighten(_ root: URL) throws {
        let fm = FileManager.default, size = { (u: URL) in (try? u.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0 }
        let all = (fm.enumerator(at: root, includingPropertiesForKeys: [.fileSizeKey])?.allObjects as? [URL] ?? [])
        var total = all.reduce(0) { $0 + size($1) }, renamed: [String] = []
        for u in all.filter({ $0.path.contains("/reference/") && $0.pathExtension == "png" }).sorted(by: { size($0) > size($1) }) where total > 28_000_000 {
            guard let d = try? Data(contentsOf: u), let j = NSBitmapImageRep(data: d)?.representation(using: .jpeg, properties: [.compressionFactor: 0.9]), j.count < d.count else { continue }
            try j.write(to: u.deletingPathExtension().appendingPathExtension("jpg")); try fm.removeItem(at: u); total -= d.count - j.count
            renamed.append(u.pathComponents.suffix(3).joined(separator: "/"))
        }
        // В задании имена снимков должны быть настоящими.
        for u in all where u.pathExtension == "md" && !renamed.isEmpty {
            var t = try String(contentsOf: u, encoding: .utf8)
            for n in renamed { t = t.replacingOccurrences(of: "`\(n)`", with: "`\(n.dropLast(3))jpg`") }
            try t.write(to: u, atomically: true, encoding: .utf8)
        }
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
    var window: NSWindow!, web: WKWebView!, shelf: Shelf!
    var current: URL?, pending: URL?, ready = false, quitting = false, restart = false
    let updater = Updater(), folder = Folder()
    let editor = Bundle.main.resourceURL!.appendingPathComponent("editor")
    let autosave: URL = {
        #if SELFTEST
        return URL(fileURLWithPath: CommandLine.arguments[2]).appendingPathComponent("autosave.sitebuilder")
        #else
        return support.appendingPathComponent("autosave.sitebuilder")
        #endif
    }()

    /// Светлая, тёмная или как в macOS. Пока человек не выбрал сам, программа светлая.
    func theme(_ to: String? = nil) {
        let d = UserDefaults.standard
        if let t = to, ["light", "dark", "auto"].contains(t) { d.set(t, forKey: "theme") }
        switch d.string(forKey: "theme") ?? "light" {
        case "dark": NSApp.appearance = NSAppearance(named: .darkAqua)
        case "auto": NSApp.appearance = nil
        default: NSApp.appearance = NSAppearance(named: .aqua)
        }
    }
    func applicationDidFinishLaunching(_ n: Notification) {
        theme()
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
        shelf = Shelf(editor: web)
        shelf.tell = { [weak self] n, a in self?.send(n, a) }
        window.contentView = shelf.view
        window.center()
        window.setFrameAutosaveName("main")
        #if SELFTEST
        // Проверка идёт незаметно: прозрачное окно позади всех. За экраном macOS не рисует кадры, и анимации бы стояли.
        web.setValue(false, forKey: "windowOcclusionDetectionEnabled")
        window.alphaValue = 0.01; window.ignoresMouseEvents = true; window.setFrameOrigin(.zero)
        if let s = ProcessInfo.processInfo.environment["WIN"]?.split(separator: "x").compactMap({ Double($0) }), s.count == 2 { window.setContentSize(NSSize(width: s[0], height: s[1])) }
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
            if b["bad"] as? Bool == true { // проект не открылся: откладываем его, иначе автосохранение запишет поверх пустой
                let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd HH-mm-ss"
                try? FileManager.default.copyItem(at: autosave, to: autosave.deletingLastPathComponent().appendingPathComponent("не открылся \(f.string(from: Date())).sitebuilder"))
            }
            folder.changed = { [weak self] in self?.send("folder") }
            folder.watch()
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
            return ["name": u.lastPathComponent, "first": first, "size": (try? u.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0] as [String: Any]
        case "capture":
            guard let u = webURL(b["url"]) else { throw Fail("неверный адрес") }
            return try await Capture().run(u, show: b["show"] as? Bool ?? false)
        case "look": return try await Eyes.look(b["data"])
        case "cut": return try await Eyes.cut(b["data"])
        case "saveFiles": return try await saveFiles(b["files"] as? [[String: Any]] ?? [])
        case "xd": return try await XD.load(b["url"] as? String ?? "")
        case "font": return try await Fonts.load(b["family"] as? String ?? "", b["weight"] as? Int ?? 400, b["italic"] as? Bool ?? false)
        case "theme": theme(b["v"] as? String)
        case "shelf": if b["close"] as? Bool == true { shelf.hide() } else { shelf.open(b["q"] as? String ?? "") }
        case "shelfDrop": shelf.drop(b["y"] as? Double)
        #if SELFTEST
        case "shelfJs": return try await shelf.web?.callAsyncJavaScript(text, arguments: [:], in: nil, contentWorld: .world(name: "shelf"))
        case "viewShot": let v = window.contentView!; if let r = v.bitmapImageRepForCachingDisplay(in: v.bounds) { v.cacheDisplay(in: v.bounds, to: r); try? r.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: CommandLine.arguments[2]).appendingPathComponent("\(name).png")) }
        case "shelfShot": if let w = shelf.web, let i = try? await w.takeSnapshot(configuration: nil), let t = i.tiffRepresentation { try? NSBitmapImageRep(data: t)?.representation(using: .jpeg, properties: [.compressionFactor: 0.8])?.write(to: URL(fileURLWithPath: CommandLine.arguments[2]).appendingPathComponent("\(name).jpg")) }
        case "shot": // промежуточный снимок окна для проверки
            if let i = try? await web.takeSnapshot(configuration: nil), let t = i.tiffRepresentation { try? NSBitmapImageRep(data: t)?.representation(using: .jpeg, properties: [.compressionFactor: 0.8])?.write(to: URL(fileURLWithPath: CommandLine.arguments[2]).appendingPathComponent("s-\(name).jpg")) }
        #endif
        case "library": return try Library.run(b)
        case "folder": return try await folder.run(b)
        case "fetch": return await fetch(b["urls"] as? [String] ?? [], referer: b["referer"] as? String)
        default: throw Fail("неизвестная команда")
        }
        return nil
    }
    func webURL(_ v: Any?) -> URL? {
        guard let s = v as? String, let u = URL(string: s), ["http", "https"].contains(u.scheme?.lowercased() ?? ""), u.host != nil else { return nil }
        return u
    }
    /// Один файл сохраняем под выбранным именем, несколько складываем в выбранную папку. Чужие файлы там не трогаем.
    func saveFiles(_ files: [[String: Any]]) async throws -> Any? {
        let L: [(String, Data)] = files.compactMap { f in
            guard let n = f["name"] as? String, let d = Data(base64Encoded: f["data"] as? String ?? "") else { return nil }
            return (n.replacingOccurrences(of: "/", with: "-").replacingOccurrences(of: ":", with: "-"), d)
        }
        guard let one = L.first else { throw Fail("нечего сохранять") }
        if L.count == 1 {
            guard let u = await askSave(one.0, one.0.hasSuffix(".svg") ? .svg : one.0.hasSuffix(".jpg") ? .jpeg : .png) else { return nil }
            try one.1.write(to: u); return u.lastPathComponent
        }
        #if SELFTEST
        let dir = URL(fileURLWithPath: CommandLine.arguments[2])
        #else
        let p = NSOpenPanel()
        (p.canChooseFiles, p.canChooseDirectories, p.canCreateDirectories, p.prompt) = (false, true, true, "Сохранить сюда")
        guard await p.beginSheetModal(for: window) == .OK, let dir = p.url else { return nil }
        #endif
        for (n, d) in L {
            var u = dir.appendingPathComponent(n), i = 2
            while FileManager.default.fileExists(atPath: u.path) { u = dir.appendingPathComponent("\((n as NSString).deletingPathExtension)-\(i).\((n as NSString).pathExtension)"); i += 1 }
            try d.write(to: u)
        }
        return dir.lastPathComponent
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
    /// Картинки проекта лежат рядом, в assets/. Возвращаем их внутрь.
    func project(_ u: URL) async throws -> String {
        guard u.pathExtension.lowercased() == "zip" else { return try refill(try String(contentsOf: u, encoding: .utf8), u.deletingLastPathComponent()) }
        let fm = FileManager.default, tmp = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try fm.createDirectory(at: tmp, withIntermediateDirectories: true)
        defer { try? fm.removeItem(at: tmp) }
        try? await tool("/usr/bin/unzip", ["-q", "-o", u.path, "*/project.sitebuilder", "*/assets/*", "*/examples/*", "-d", tmp.path]) // код 11: какой-то из папок в архиве нет
        guard let f = (fm.enumerator(at: tmp, includingPropertiesForKeys: nil)?.allObjects as? [URL] ?? []).first(where: { $0.lastPathComponent == "project.sitebuilder" }) else { throw Fail("в этом ZIP нет проекта «Сборщика сайтов»") }
        return try refill(try String(contentsOf: f, encoding: .utf8), f.deletingLastPathComponent())
    }
    /// Меняем прямо в тексте: если собрать JSON заново, порядок полей сменится и проект покажется изменённым.
    private func refill(_ text: String, _ dir: URL) throws -> String {
        guard text.contains("\"file\":\""), let p = try JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any], let all = p["assets"] as? [String: [String: Any]] else { return text }
        let base = dir.resolvingSymlinksInPath().path + "/"
        var out = text
        for a in all.values where a["data"] == nil {
            guard let f = a["file"] as? String else { continue }
            let u = dir.appendingPathComponent(f).resolvingSymlinksInPath()
            guard u.path.hasPrefix(base), let d = try? Data(contentsOf: u) else { throw Fail("рядом с проектом нет файла \(f)") }
            out = out.replacingOccurrences(of: "\"file\":\"\(f)\"", with: "\"data\":\"\(d.base64EncodedString())\"")
        }
        return out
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
        try Shots.lighten(root)
        let out = tmp.appendingPathComponent("out.zip")
        try await tool("/usr/bin/ditto", ["-c", "-k", "--norsrc", "--keepParent", root.path, out.path])
        if fm.fileExists(atPath: zip.path) { _ = try fm.replaceItemAt(zip, withItemAt: out) } else { try fm.moveItem(at: out, to: zip) }
    }
    nonisolated func kind(_ m: String?, _ url: String) -> String? {
        let path: String = url.components(separatedBy: "?")[0].lowercased()
        let ext: String = path.components(separatedBy: ".").last ?? ""
        if let m, m.hasPrefix("image/") || m.hasPrefix("font/") || m.hasPrefix("video/") { return m }
        let types: [String: String] = ["woff2": "font/woff2", "woff": "font/woff", "ttf": "font/ttf", "otf": "font/otf", "svg": "image/svg+xml", "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "webp": "image/webp", "avif": "image/avif"]
        return types[ext]
    }
    func fetch(_ urls: [String], referer: String?) async -> [String: Any] {
        let cfg = URLSessionConfiguration.ephemeral
        cfg.timeoutIntervalForRequest = 20
        let s = URLSession(configuration: cfg)
        var out: [String: Any] = [:]
        await withTaskGroup(of: (String, String, Data)?.self) { g in
            for v in urls.prefix(120) {
                let inline = v.hasPrefix("data:image/")
                guard let u = inline ? URL(string: v) : webURL(v).map(secure) else { continue }
                g.addTask {
                    var r = URLRequest(url: u)
                    if let referer, !inline { r.setValue(referer, forHTTPHeaderField: "Referer") }
                    guard let (d, resp) = try? await s.data(for: r), d.count < 15_000_000, let m = self.kind(resp.mimeType, v),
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
        add(f, "Новый проект", "n", "new"); add(f, "Собрать сайт по стилю…", "n", "make", [.command, .shift]); add(f, "Открыть…", "o", "open"); f.addItem(.separator())
        add(f, "Сохранить", "s", "save"); add(f, "Сохранить как…", "s", "saveAs", [.command, .shift]); f.addItem(.separator())
        add(f, "Скопировать запрос для Claude", "e", "copyPrompt")
        let e = menu("Правка")
        add(e, "Отменить", "z", "undo", edit: true); add(e, "Вернуть", "z", "redo", edit: true, [.command, .shift]); e.addItem(.separator())
        add(e, "Вырезать", "x", "cut", edit: true); add(e, "Копировать", "c", "copy", edit: true); add(e, "Вставить", "v", "paste", edit: true)
        add(e, "Выделить всё", "a", "selectAll", edit: true); e.addItem(.separator())
        add(e, "Дублировать", "d", "dup"); add(e, "Сгруппировать", "g", "group"); add(e, "Разгруппировать", "g", "ungroup", [.command, .shift])
        let v = menu("Вид")
        add(v, "Просмотр сайта", "p", "preview"); add(v, "Крупнее", "=", "zoomIn"); add(v, "Мельче", "-", "zoomOut"); add(v, "Вписать", "0", "zoomFit")
        v.addItem(.separator()); add(v, "Левая панель", "[", "paneL"); add(v, "Правая панель", "]", "paneR")
        v.addItem(.separator()); add(v, "Светлое оформление", "", "light"); add(v, "Тёмное оформление", "", "dark"); add(v, "Оформление как в macOS", "", "auto")
        v.addItem(.separator()); add(v, "Сочетания клавиш", "/", "keys")
        let w = menu("Окно")
        w.addItem(withTitle: "Свернуть", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        NSApp.windowsMenu = w
    }
}

// Отдельный процесс для распознавания: окна и меню ему не нужны.
if CommandLine.arguments.dropFirst().first == "--eyes" { Eyes.child(CommandLine.arguments) }

MainActor.assumeIsolated {
    let app = NSApplication.shared, delegate = App()
    app.delegate = delegate
    #if SELFTEST
    app.setActivationPolicy(.accessory)
    #else
    app.setActivationPolicy(.regular)
    #endif
    withExtendedLifetime(delegate) { app.run() }
}
