import AppKit
// Рисует иконку приложения: лист сайта с блоками и направляющей по центру.
let out = CommandLine.arguments[1]
let sizes = [("16x16", 16), ("16x16@2x", 32), ("32x32", 32), ("32x32@2x", 64), ("128x128", 128), ("128x128@2x", 256), ("256x256", 256), ("256x256@2x", 512), ("512x512", 512), ("512x512@2x", 1024)]
for (n, s) in sizes {
    let r = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: s, pixelsHigh: s, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: r)
    let k = CGFloat(s) / 1024
    func box(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ rad: CGFloat, _ c: NSColor) {
        c.setFill()
        NSBezierPath(roundedRect: NSRect(x: x * k, y: y * k, width: w * k, height: h * k), xRadius: rad * k, yRadius: rad * k).fill()
    }
    let green = NSColor(srgbRed: 0.04, green: 0.48, blue: 0.36, alpha: 1), light = NSColor(srgbRed: 0.80, green: 0.86, blue: 0.84, alpha: 1)
    box(100, 100, 824, 824, 185, green)
    box(230, 230, 564, 564, 44, .white)
    box(290, 610, 444, 124, 22, green)
    box(290, 450, 208, 110, 22, light)
    box(526, 450, 208, 110, 22, light)
    box(290, 290, 444, 110, 22, light)
    box(503, 170, 18, 684, 9, NSColor(srgbRed: 0.90, green: 0, blue: 0.49, alpha: 1))
    try! r.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(out)/icon_\(n).png"))
}
