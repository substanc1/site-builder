import AppKit
import ImageIO
import UniformTypeIdentifiers
import WebKit

/// Dribbble рядом с холстом. Сайт работает как в обычном браузере, вход человек делает сам, программа берёт только ту картинку, на которую он показал.
@MainActor final class Shelf: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, NSSplitViewDelegate, NSSearchFieldDelegate {
    private let split: NSSplitView, editor: NSView, panel = NSView(), bar = NSStackView(), field = NSSearchField()
    private(set) var web: WKWebView?
    private var back: NSButton!, forward: NSButton!, take: NSButton!, parts: NSButton!, popups: [WKWebView: NSWindow] = [:], watch: [NSKeyValueObservation] = []
    private var dragged: [String: Any]?
    private let world = WKContentWorld.world(name: "shelf")
    var tell: (String, Any?) -> Void = { _, _ in }
    private static let home = "https://dribbble.com/"

    init(editor: NSView) {
        self.editor = editor
        split = NSSplitView(); split.isVertical = true; split.dividerStyle = .thin
        super.init()
        split.delegate = self; split.addArrangedSubview(editor)
    }
    var view: NSView { split }
    var isOpen: Bool { panel.superview != nil && !panel.isHidden }

    // MARK: Панель
    private func button(_ symbol: String, _ tip: String, _ a: Selector) -> NSButton {
        let b = NSButton(image: NSImage(systemSymbolName: symbol, accessibilityDescription: tip) ?? NSImage(), target: self, action: a)
        b.bezelStyle = .texturedRounded; b.toolTip = tip; b.setAccessibilityLabel(tip); return b
    }
    private func build() -> WKWebView {
        let c = WKWebViewConfiguration()
        // Вход на сайт хранится отдельно от самой программы.
        if #available(macOS 14, *) { c.websiteDataStore = WKWebsiteDataStore(forIdentifier: UUID(uuidString: "6B0C1B52-6C1E-4B8E-9C0A-0D5B7C1F2A11")!) }
        c.userContentController.addUserScript(WKUserScript(source: Self.script, injectionTime: .atDocumentEnd, forMainFrameOnly: true, in: world))
        c.userContentController.add(self, contentWorld: world, name: "shelf")
        let w = WKWebView(frame: .zero, configuration: c)
        w.navigationDelegate = self; w.uiDelegate = self; w.allowsBackForwardNavigationGestures = true; w.allowsMagnification = true
        back = button("chevron.left", "Назад", #selector(goBack)); forward = button("chevron.right", "Вперёд", #selector(goForward))
        field.placeholderString = "Что найти на Dribbble: school website"; field.target = self; field.action = #selector(search); field.sendsSearchStringImmediately = false; field.sendsWholeSearchString = true
        take = NSButton(title: "К нам на сайт", target: self, action: #selector(takeAll)); take.bezelStyle = .rounded; take.keyEquivalent = ""; take.toolTip = "Самая крупная картинка на экране сразу встанет блоками"
        parts = NSButton(title: "Выбрать детали", target: self, action: #selector(takeParts)); parts.bezelStyle = .rounded; parts.toolTip = "Открыть самую крупную картинку и взять из неё только нужное"
        let close = button("xmark", "Закрыть Dribbble", #selector(hide))
        for v in [back!, forward!, button("house", "На главную", #selector(goHome)), field, take!, parts!, close] { bar.addArrangedSubview(v) }
        bar.orientation = .horizontal; bar.spacing = 6; bar.edgeInsets = NSEdgeInsets(top: 8, left: 10, bottom: 8, right: 10)
        field.setContentHuggingPriority(.defaultLow, for: .horizontal); field.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        for v in [bar, w] as [NSView] { v.translatesAutoresizingMaskIntoConstraints = false; panel.addSubview(v) }
        NSLayoutConstraint.activate([bar.topAnchor.constraint(equalTo: panel.topAnchor), bar.leadingAnchor.constraint(equalTo: panel.leadingAnchor), bar.trailingAnchor.constraint(equalTo: panel.trailingAnchor), bar.heightAnchor.constraint(equalToConstant: 48),
            w.topAnchor.constraint(equalTo: bar.bottomAnchor), w.leadingAnchor.constraint(equalTo: panel.leadingAnchor), w.trailingAnchor.constraint(equalTo: panel.trailingAnchor), w.bottomAnchor.constraint(equalTo: panel.bottomAnchor)])
        watch = [w.observe(\.canGoBack, options: .initial) { [weak self] w, _ in MainActor.assumeIsolated { self?.back.isEnabled = w.canGoBack } }, w.observe(\.canGoForward, options: .initial) { [weak self] w, _ in MainActor.assumeIsolated { self?.forward.isEnabled = w.canGoForward } }]
        return w
    }
    func open(_ q: String) {
        let first = web == nil; if first { web = build() }
        if panel.superview == nil {
            let W = split.bounds.width; split.addArrangedSubview(panel); split.setHoldingPriority(.defaultLow, forSubviewAt: 0); split.setHoldingPriority(.defaultHigh, forSubviewAt: 1)
            split.adjustSubviews(); split.setPosition(max(420, W - max(520, W * 0.5)), ofDividerAt: 0)
        }
        if !q.isEmpty { field.stringValue = q; go(q) } else if first { go("") }
        tell("shelfOpen", true)
    }
    @objc func hide() { panel.removeFromSuperview(); split.adjustSubviews(); tell("shelfOpen", false) }
    /// Слова ищем на Dribbble, адрес открываем как есть.
    private func go(_ q: String) {
        let t = q.trimmingCharacters(in: .whitespacesAndNewlines); var u = URL(string: Self.home)
        if t.hasPrefix("https://") { u = URL(string: t) }
        else if !t.isEmpty { var c = URLComponents(string: Self.home)!; c.path = "/search/" + t.replacingOccurrences(of: "/", with: " ").split(separator: " ").joined(separator: "-"); u = c.url }
        if let u, u.host != nil { web?.load(URLRequest(url: u)) }
    }
    @objc private func search() { let t = field.stringValue; if !t.isEmpty { go(t) } }
    @objc private func goBack() { web?.goBack() }
    @objc private func goForward() { web?.goForward() }
    @objc private func goHome() { go("") }
    @objc private func takeAll() { biggest("site") }
    @objc private func takeParts() { biggest("parts") }
    private func biggest(_ mode: String) { web?.callAsyncJavaScript("return window.shelfTake ? shelfTake(mode) : false", arguments: ["mode": mode], in: nil, in: world) { [weak self] r in if case .success(let v) = r, v as? Bool == true { return }; self?.tell("say", "На экране не видно крупной картинки. Откройте работу или прокрутите до неё.") } }
    func splitView(_ s: NSSplitView, constrainMinCoordinate p: CGFloat, ofSubviewAt i: Int) -> CGFloat { max(p, 420) }
    func splitView(_ s: NSSplitView, constrainMaxCoordinate p: CGFloat, ofSubviewAt i: Int) -> CGFloat { min(p, s.bounds.width - 480) }
    func splitView(_ s: NSSplitView, canCollapseSubview v: NSView) -> Bool { false }

    // MARK: Картинка
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard m.frameInfo.isMainFrame, let b = m.body as? [String: Any] else { return }
        if b["mode"] as? String == "drag" { dragged = b; return }
        bring(b, mode: b["mode"] as? String == "parts" ? "parts" : "site", y: nil)
    }
    /// Картинку перетащили на холст. Берём ту, за которую потянули, а не адрес из чужих данных.
    func drop(_ y: Double?) { guard let d = dragged else { return tell("say", "Картинка не узналась. Потяните её ещё раз или нажмите «К нам на сайт».") }; dragged = nil; bring(d, mode: "site", y: y) }
    private func bring(_ b: [String: Any], mode: String, y: Double?) {
        tell("shelfWait", nil)
        Task {
            do {
                guard let s = b["url"] as? String, let u = URL(string: s) else { throw Fail("у картинки нет адреса") }
                // В выдаче лежит уменьшенная картинка. Крупную берём со страницы самой работы, её открываем незаметно.
                var at = u; if let s = b["shot"] as? String, let p = URL(string: s), p.scheme == "https", p.host == web?.url?.host, (b["w"] as? Double ?? 0) < 1300, let big = await larger(p) { at = big }
                let (mime, data) = try await Self.fetch(at); let title = (b["title"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
                var a: [String: Any] = ["name": title.isEmpty ? "Работа с Dribbble" : String(title.prefix(80)), "from": b["page"] as? String ?? "", "mime": mime, "data": data.base64EncodedString(), "mode": mode]; if let y { a["y"] = y }
                tell("shelfTake", a)
            } catch { tell("say", "Картинка не скачалась: \(error.localizedDescription)") }
        }
    }
    private func larger(_ page: URL) async -> URL? {
        guard let web else { return nil }
        let c = WKWebViewConfiguration(); c.websiteDataStore = web.configuration.websiteDataStore
        c.userContentController.addUserScript(WKUserScript(source: Self.script, injectionTime: .atDocumentEnd, forMainFrameOnly: true, in: world))
        let w = WKWebView(frame: NSRect(x: 0, y: 0, width: 1400, height: 1000), configuration: c); w.navigationDelegate = self
        w.load(URLRequest(url: page)); defer { w.stopLoading() }
        for _ in 0..<40 {
            try? await Task.sleep(nanoseconds: 300_000_000)
            if let s = try? await w.callAsyncJavaScript("return window.shelfBest ? shelfBest() : ''", arguments: [:], in: nil, contentWorld: world) as? String, let u = URL(string: s), u.host != nil { return u }
        }
        return nil
    }
    static func fetch(_ u: URL) async throws -> (String, Data) {
        guard u.scheme == "https", let h = u.host, h.contains("."), h.range(of: "^[0-9.]+$|^\\[|\\.local$", options: .regularExpression) == nil else { throw Fail("такой адрес не подходит") }
        var r = URLRequest(url: u); r.timeoutInterval = 40
        let (d, resp) = try await URLSession.shared.data(for: r)
        guard (resp as? HTTPURLResponse)?.statusCode == 200 else { throw Fail("сайт её не отдал") }
        guard d.count < 60_000_000, let src = CGImageSourceCreateWithData(d as CFData, nil), let t = CGImageSourceGetType(src) as String?, let i = CGImageSourceCreateImageAtIndex(src, 0, nil) else { throw Fail("это не картинка") }
        if t == "public.png" { return ("image/png", d) }; if t == "public.jpeg" { return ("image/jpeg", d) }
        guard let out = NSBitmapImageRep(cgImage: i).representation(using: .png, properties: [:]) else { throw Fail("картинка не читается") } // WebP, AVIF, первый кадр GIF
        return ("image/png", out)
    }

    // MARK: Переходы и окна входа
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction) async -> WKNavigationActionPolicy { ["https", "about", "blob", "data"].contains(a.request.url?.scheme?.lowercased() ?? "") ? .allow : .cancel }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { if (e as NSError).code != NSURLErrorCancelled, (e as NSError).code != 102 { tell("say", "Страница не открылась: \(e.localizedDescription)") } }
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        if a.navigationType == .linkActivated { if let u = a.request.url, u.scheme == "https" { web?.load(URLRequest(url: u)) }; return nil }
        let v = WKWebView(frame: NSRect(x: 0, y: 0, width: 520, height: 680), configuration: c); v.navigationDelegate = self; v.uiDelegate = self
        let n = NSWindow(contentRect: v.frame, styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false); n.isReleasedWhenClosed = false; n.contentView = v; n.title = a.request.url?.host ?? "Вход"; n.center(); popups[v] = n; n.makeKeyAndOrderFront(nil); return v
    }
    /// В заголовке окна входа всегда настоящий адрес: видно, кому вводится пароль.
    func webView(_ w: WKWebView, didCommit n: WKNavigation!) { popups[w]?.title = w.url?.host ?? "Вход" }
    func webViewDidClose(_ w: WKWebView) { popups.removeValue(forKey: w)?.close() }

    // MARK: Кнопки поверх картинок
    private static let script = #"""
    (() => {
      const send = o => webkit.messageHandlers.shelf.postMessage(o), bar = document.createElement('div'), root = bar.attachShadow({ mode: 'closed' });
      bar.style.cssText = 'position:fixed;z-index:2147483647;display:none;left:0;top:0';
      root.innerHTML = '<style>div{display:flex;gap:6px}button{font:600 13px/1 -apple-system,sans-serif;height:32px;padding:0 12px;border:0;border-radius:8px;background:#1b1a18;color:#fff;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.35)}button+button{background:#fff;color:#1b1a18}button:hover{opacity:.9}</style><div><button>К нам на сайт</button><button>Выбрать детали</button></div>';
      document.documentElement.append(bar); let cur = null;
      // Самый крупный вариант, который сам сайт предлагает для этой картинки.
      const best = el => { const set = el.srcset || el.dataset?.srcset || [...(el.closest('picture')?.querySelectorAll('source') || [])].map(s => s.srcset || s.dataset.srcset || '').join(', '), L = set.split(/,\s+/).map(s => s.trim().split(/\s+/)).filter(s => s[0]).map(([u, w]) => [u, parseFloat(w) || 0]).filter(s => s[1] <= 4000).sort((a, b) => b[1] - a[1]); const u = el.tagName === 'VIDEO' ? el.poster : L[0]?.[0] || el.currentSrc || el.src; try { const a = new URL(u, location.href); return a.protocol === 'https:' ? a.href : ''; } catch { return ''; } };
      const wide = el => Math.max(0, ...(el.srcset || el.dataset?.srcset || '').split(/,\s+/).map(s => parseFloat(s.trim().split(/\s+/)[1]) || 0)) || el.naturalWidth || 0;
      const big = el => { const r = el.getBoundingClientRect(); return r.width >= 160 && r.height >= 110; };
      const under = (x, y) => document.elementsFromPoint(x, y).find(e => (e.tagName === 'IMG' || e.tagName === 'VIDEO' && e.poster) && big(e) && best(e));
      const info = (el, mode) => { let a = null; for (let n = el, i = 0; n && i < 7 && !a; n = n.parentElement, i++) { const L = n.matches('a[href*="/shots/"]') ? [n] : [...new Set([...n.querySelectorAll('a[href*="/shots/"]')].map(q => q.pathname))].length === 1 ? [n.querySelector('a[href*="/shots/"]')] : []; a = L[0] || null; } return { mode, url: best(el), w: wide(el), shot: a && a.pathname !== location.pathname ? a.href : '', page: a ? a.href : location.origin + location.pathname, title: el.alt || document.title.replace(/\s+on Dribbble.*/, '') }; };
      const place = () => { if (!cur || !cur.isConnected) { bar.style.display = 'none'; return; } const r = cur.getBoundingClientRect(); bar.style.display = 'block'; bar.style.transform = `translate(${Math.max(8, r.left + 10)}px,${Math.max(8, r.top + 10)}px)`; };
      addEventListener('mousemove', e => { if (e.composedPath().includes(bar)) return; cur = under(e.clientX, e.clientY) || null; place(); }, { passive: true, capture: true });
      addEventListener('scroll', () => { cur = null; place(); }, { passive: true, capture: true });
      root.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (e.isTrusted && cur) send(info(cur, i ? 'parts' : 'site')); }));
      addEventListener('dragstart', e => { const el = under(e.clientX, e.clientY); if (!el || !e.isTrusted) return; e.stopImmediatePropagation(); e.dataTransfer.setData('text/plain', 'sitebuilder-shelf'); e.dataTransfer.effectAllowed = 'copy'; try { e.dataTransfer.setDragImage(el, 40, 40); } catch { } send(info(el, 'drag')); }, true);
      window.shelfBest = () => { const L = [...document.querySelectorAll('img,video')].filter(e => e.getBoundingClientRect().width >= 400 && best(e)).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top); return L.length ? best(L[0]) : ''; };
      window.shelfTake = mode => { const L = [...document.querySelectorAll('img,video')].filter(e => big(e) && best(e)).map(e => { const r = e.getBoundingClientRect(); return [e, Math.max(0, Math.min(innerWidth, r.right) - Math.max(0, r.left)) * Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top))]; }).sort((a, b) => b[1] - a[1]); if (!L.length || L[0][1] < 20000) return false; send(info(L[0][0], mode)); return true; };
    })();
    """#
}
