import Vision
import CoreImage
import Foundation

// lift <in> <out.png>: cuts the main figure out of a picture, keeps full resolution.
let a = CommandLine.arguments
let ci = CIImage(contentsOf: URL(fileURLWithPath: a[1]))!
let h = VNImageRequestHandler(ciImage: ci)
let r = VNGenerateForegroundInstanceMaskRequest()
try h.perform([r])
guard let o = r.results?.first else { print("no subject"); exit(1) }
print(a[1], "instances", o.allInstances.count)
let m = try o.generateScaledMaskForImage(forInstances: o.allInstances, from: h)
let ctx = CIContext()
try ctx.writePNGRepresentation(of: CIImage(cvPixelBuffer: m), to: URL(fileURLWithPath: a[2]), format: .L8, colorSpace: CGColorSpace(name: CGColorSpace.linearGray)!)
