import AppKit
import Vision

/// Читает надписи на картинке и отделяет предмет от фона. Всё делает сама macOS, картинка никуда не уходит.
enum Eyes {
    /// Служба распознавания в macOS иногда зависает и не отвечает часами, а вместе с ней и программа, которая её ждёт.
    /// Поэтому распознаёт отдельный процесс: эта же программа с ключом --eyes. Не ответил вовремя, закрываем его и читаем быстрым способом.
    @MainActor private static var stuck = false
    #if SELFTEST
    private static let patience = 4.0
    #else
    private static let patience = 25.0
    #endif

    static func image(_ u: URL) throws -> CGImage {
        guard let q = CGImageSourceCreateWithURL(u as CFURL, nil), let i = CGImageSourceCreateImageAtIndex(q, 0, nil) else { throw Fail("картинка не читается") }
        return i
    }
    @MainActor static func look(_ v: Any?) async throws -> Any {
        if !stuck { if let r = try? await ask("full", v) { return ["lines": r, "fast": false] as [String: Any] } }
        guard let r = try await ask("fast", v) else { throw Fail("macOS не отвечает") }
        return ["lines": r, "fast": true] as [String: Any]
    }
    @MainActor static func cut(_ v: Any?) async throws -> Any {
        guard #available(macOS 14, *) else { throw Fail("вырезать предмет умеет macOS 14 и новее") }
        guard !stuck, let r = try await ask("cut", v) else { throw Fail("служба распознавания macOS не отвечает, поможет перезагрузка компьютера") }
        return r
    }
    /// nil значит, что система не ответила вовремя.
    @MainActor private static func ask(_ mode: String, _ v: Any?) async throws -> Any? {
        guard let s = v as? String, let d = Data(base64Encoded: s), let me = Bundle.main.executableURL else { throw Fail("картинка не читается") }
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: dir) }
        let src = dir.appendingPathComponent("in"), out = dir.appendingPathComponent("out")
        try d.write(to: src)
        let p = Process()
        (p.executableURL, p.arguments, p.standardError) = (me, ["--eyes", mode, src.path, out.path], FileHandle.nullDevice)
        try p.run()
        let end = Date().addingTimeInterval(patience)
        while p.isRunning {
            if Date() > end { kill(p.processIdentifier, SIGKILL); if mode != "fast" { stuck = true }; return nil }
            try await Task.sleep(nanoseconds: 40_000_000)
        }
        guard let t = try? Data(contentsOf: out), let j = try? JSONSerialization.jsonObject(with: t) as? [String: Any] else { throw Fail("распознавание не сработало") }
        if let e = j["error"] as? String { throw Fail(e) }
        return j["r"]
    }
    /// Работа отдельного процесса. Окна у него нет.
    static func child(_ a: [String]) -> Never {
        var j: [String: Any] = [:]
        do {
            guard a.count == 5 else { throw Fail("мало данных") }
            let img = try image(URL(fileURLWithPath: a[3]))
            if a[2] == "cut" { if #available(macOS 14, *) { j["r"] = try mask(img) } } else { j["r"] = try read(img, fast: a[2] == "fast") }
        } catch { j["error"] = error.localizedDescription }
        if let d = try? JSONSerialization.data(withJSONObject: j), a.count == 5 { try? d.write(to: URL(fileURLWithPath: a[4])) }
        exit(0)
    }
    /// Быстрый способ читает мелкие буквы с ошибками, увеличенные заметно лучше.
    private static func larger(_ i: CGImage, _ k: CGFloat) -> CGImage {
        let w = Int(CGFloat(i.width) * k), h = Int(CGFloat(i.height) * k)
        guard k > 1, let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return i }
        c.interpolationQuality = .high
        c.draw(i, in: CGRect(x: 0, y: 0, width: w, height: h))
        return c.makeImage() ?? i
    }
    /// Быстрое чтение принимает значки и узоры за слова. Одно слово, которого нет в словаре, оставляем картинкой.
    static func junk(_ s: String) -> Bool {
        if s.range(of: "[A-Za-z0-9][&~^|\\\\<>]-|[A-Za-z][0-9][&~^|\\\\]", options: .regularExpression) != nil { return true }
        guard s.range(of: "^[a-z]{4,12}$", options: .regularExpression) != nil else { return false }
        return NSSpellChecker.shared.checkSpelling(of: s, startingAt: 0, language: "en", wrap: false, inSpellDocumentWithTag: 0, wordCount: nil).location != NSNotFound
    }
    /// Высокий снимок читаем частями с запасом: целиком система его уменьшает и теряет мелкий текст.
    static func read(_ img: CGImage, fast: Bool) throws -> [[String: Any]] {
        let W = img.width, H = img.height, tall = max(900, min(fast ? 1100 : 2200, W)), over = 160
        var out: [[String: Any]] = [], top = 0
        while top < H {
            let h = min(tall, H - top), last = top + h >= H
            guard let raw = img.cropping(to: CGRect(x: 0, y: top, width: W, height: h)) else { break }
            let part = fast ? larger(raw, min(3, 5000 / CGFloat(W))) : raw
            let rq = VNRecognizeTextRequest()
            rq.recognitionLevel = fast ? .fast : .accurate
            rq.recognitionLanguages = fast ? ["en-US"] : ["en-US", "ru-RU"]
            rq.automaticallyDetectsLanguage = !fast
            rq.usesLanguageCorrection = true
            try VNImageRequestHandler(cgImage: part).perform([rq])
            for o in rq.results ?? [] {
                guard let c = o.topCandidates(1).first else { continue }
                // Строка из полосы перекрытия приходит дважды: берём ту, что дальше от разреза.
                let mid = (1 - o.boundingBox.midY) * CGFloat(h)
                if top > 0 && mid < CGFloat(over / 2) || !last && mid >= CGFloat(h - over / 2) { continue }
                var words: [[Any]] = [], from = c.string.startIndex
                for w in c.string.split(separator: " ") {
                    guard let r = c.string.range(of: w, range: from..<c.string.endIndex) else { continue }
                    from = r.upperBound
                    let b = (try? c.boundingBox(for: r))?.boundingBox ?? o.boundingBox
                    words.append([String(w), b.minX * CGFloat(W), (1 - b.maxY) * CGFloat(h) + CGFloat(top), b.width * CGFloat(W), b.height * CGFloat(h)])
                }
                if fast && junk(c.string) { continue }
                out.append(["c": c.confidence, "words": words])
            }
            if last { break }
            top += tall - over
        }
        return out
    }
    /// Предмет или человек без фона.
    @available(macOS 14, *) private static func mask(_ img: CGImage) throws -> String {
        let rq = VNGenerateForegroundInstanceMaskRequest(), h = VNImageRequestHandler(cgImage: img)
        try h.perform([rq])
        guard let o = rq.results?.first, !o.allInstances.isEmpty else { throw Fail("не вижу здесь отдельного предмета") }
        let b = CIImage(cvPixelBuffer: try o.generateMaskedImage(ofInstances: o.allInstances, from: h, croppedToInstancesExtent: false))
        guard let c = CIContext().createCGImage(b, from: b.extent), let d = NSBitmapImageRep(cgImage: c).representation(using: .png, properties: [:]) else { throw Fail("не получилось вырезать") }
        return d.base64EncodedString()
    }
}
