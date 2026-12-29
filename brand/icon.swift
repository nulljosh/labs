// The icon: a paper bird joined up like the graph, on a dusk sky over dark hills. usage: icon <out.png> <size> [mac|full]
import Cocoa
let a = CommandLine.arguments, size = CGFloat(Int(a[2])!), mac = a.count > 3 && a[3] == "mac"
let cs = CGColorSpace(name: CGColorSpace.sRGB)!
let c = CGContext(data: nil, width: Int(size), height: Int(size), bitsPerComponent: 8, bytesPerRow: 0, space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
c.scaleBy(x: size / 1024, y: size / 1024); c.translateBy(x: 0, y: 1024); c.scaleBy(x: 1, y: -1)   // top-left, 1024 units
func rgb(_ h: Int, _ al: CGFloat = 1) -> CGColor {
    let r: CGFloat = CGFloat((h >> 16) & 255) / 255.0
    let g: CGFloat = CGFloat((h >> 8) & 255) / 255.0
    let b: CGFloat = CGFloat(h & 255) / 255.0
    return CGColor(srgbRed: r, green: g, blue: b, alpha: al)
}
func grad(_ cols: [CGColor], _ from: CGPoint, _ to: CGPoint) { c.drawLinearGradient(CGGradient(colorsSpace: cs, colors: cols as CFArray, locations: nil)!, start: from, end: to, options: [.drawsBeforeStartLocation, .drawsAfterEndLocation]) }
if mac {  // Apple's grid: 824 tile in a 1024 canvas, soft shadow
    let tile = CGPath(roundedRect: CGRect(x: 100, y: 100, width: 824, height: 824), cornerWidth: 185, cornerHeight: 185, transform: nil)
    c.saveGState(); c.setShadow(offset: CGSize(width: 0, height: -12 * size / 1024), blur: 28 * size / 1024, color: rgb(0x000000, 0.3)); c.addPath(tile); c.setFillColor(rgb(0x123a8c)); c.fillPath(); c.restoreGState()
    c.addPath(tile); c.clip(); c.translateBy(x: 100, y: 100); c.scaleBy(x: 824.0 / 1024, y: 824.0 / 1024)
}
grad([rgb(0x0b2a6f), rgb(0x1668d8), rgb(0x52c2f5)], CGPoint(x: 512, y: 0), CGPoint(x: 512, y: 860))
func dot(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat, _ col: CGColor) { c.setFillColor(col); c.fillEllipse(in: CGRect(x: x - r, y: y - r, width: 2 * r, height: 2 * r)) }
dot(700, 650, 205, rgb(0xff9f43)); dot(700, 650, 160, rgb(0xffc04d))   // sun
let hills: [Int] = [0x123a8c, 0x071c4d]
for (i, h) in hills.enumerated() {   // two hills
    let first: Bool = i == 0
    let y: CGFloat = first ? 770 : 870
    let lift1: CGFloat = first ? 130 : 20
    let lift2: CGFloat = first ? 10 : 90
    let dip: CGFloat = first ? 80 : 40
    let p = CGMutablePath()
    p.move(to: CGPoint(x: 0, y: y - 20))
    let end1 = CGPoint(x: 560, y: y + 10)
    let a1 = CGPoint(x: 190, y: y - lift1)
    let a2 = CGPoint(x: 360, y: y - lift2)
    p.addCurve(to: end1, control1: a1, control2: a2)
    let end2 = CGPoint(x: 1024, y: y - 60)
    let b1 = CGPoint(x: 740, y: y + dip)
    let b2 = CGPoint(x: 900, y: y - 90)
    p.addCurve(to: end2, control1: b1, control2: b2)
    p.addLine(to: CGPoint(x: 1024, y: 1024)); p.addLine(to: CGPoint(x: 0, y: 1024)); p.closeSubpath()
    c.addPath(p); c.setFillColor(rgb(h)); c.fillPath()
}
// the graph: a few joined dots
struct Node { let x: CGFloat; let y: CGFloat; let r: CGFloat; let c: Int }
let nodes: [Node] = [
    Node(x: 176, y: 236, r: 30, c: 0xffc04d), Node(x: 330, y: 132, r: 20, c: 0xffffff),
    Node(x: 862, y: 204, r: 26, c: 0xff5d8f), Node(x: 190, y: 632, r: 24, c: 0x6ee7b7),
    Node(x: 452, y: 746, r: 18, c: 0xffffff)]
c.setStrokeColor(rgb(0xffffff, 0.55)); c.setLineWidth(9)
let edges: [[CGFloat]] = [[176, 236, 330, 132], [176, 236, 318, 388], [862, 204, 770, 330], [190, 632, 318, 530], [190, 632, 452, 746]]
for e in edges { c.move(to: CGPoint(x: e[0], y: e[1])); c.addLine(to: CGPoint(x: e[2], y: e[3])) }
c.strokePath()
for n in nodes { dot(n.x, n.y, n.r, rgb(n.c)) }
// paper bird, folded facets
func face(_ v: [CGFloat], _ col: Int) {
    let p = CGMutablePath()
    var pts: [CGPoint] = []
    var k = 0
    while k < v.count { pts.append(CGPoint(x: v[k], y: v[k + 1])); k += 2 }
    p.addLines(between: pts); p.closeSubpath(); c.addPath(p); c.setFillColor(rgb(col)); c.fillPath()
}
c.saveGState(); c.setShadow(offset: CGSize(width: 0, height: -22 * size / 1024), blur: 40 * size / 1024, color: rgb(0x051338, 0.35)); c.beginTransparencyLayer(auxiliaryInfo: nil)
face([560, 468, 392, 206, 700, 392], 0xcfe4ff)            // far wing
face([232, 372, 560, 468, 512, 600], 0xe4f0ff)            // tail
face([560, 468, 812, 318, 660, 546, 512, 600], 0xffffff) // body and head
face([812, 318, 904, 356, 768, 382], 0xffc04d)            // beak
face([512, 600, 660, 546, 362, 704], 0xb4d3fb)            // under fold
face([560, 468, 318, 388, 318, 530, 512, 600], 0xffffff) // near wing
face([318, 530, 512, 600, 560, 468], 0xd9eaff)
c.endTransparencyLayer(); c.restoreGState()
dot(742, 372, 13, rgb(0x0b2a6f))   // eye
let img = c.makeImage()!
try! NSBitmapImageRep(cgImage: img).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[1]))
