import AVFoundation
import SwiftUI

/// Reads brightness from the camera's own exposure settings.
@Observable @MainActor
final class LightMeter {
    var lux: Double?
    var problem: String?
    private let session = AVCaptureSession()

    func run() async {
        guard let camera = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back) else {
            problem = "No camera on this device."
            return
        }
        guard await AVCaptureDevice.requestAccess(for: .video) else {
            problem = "Allow the camera in Settings to measure light."
            return
        }
        guard let input = try? AVCaptureDeviceInput(device: camera), session.canAddInput(input) else {
            problem = "Couldn't open the camera."
            return
        }
        session.addInput(input)
        let output = AVCaptureVideoDataOutput()
        if session.canAddOutput(output) { session.addOutput(output) }
        nonisolated(unsafe) let session = session
        await Task.detached { session.startRunning() }.value
        while !Task.isCancelled {
            lux = Self.lux(aperture: Double(camera.lensAperture), seconds: camera.exposureDuration.seconds, iso: Double(camera.iso))
            try? await Task.sleep(for: .milliseconds(400))
        }
        await Task.detached { session.stopRunning() }.value
    }

    // ponytail: reflected-light estimate off one constant. Check against a real meter and tune `calibration`.
    nonisolated static let calibration = 0.5  // for white paper; 2.5 would suit a grey card
    nonisolated static func lux(aperture: Double, seconds: Double, iso: Double) -> Double {
        guard seconds > 0, iso > 0 else { return 0 }
        return calibration * aperture * aperture / seconds * 100 / iso
    }

    nonisolated static func verdict(_ lux: Double) -> (title: String, detail: String, icon: String) {
        switch lux {
        case ..<500: ("Low light", "Snake plant and ZZ plant cope here. Most others will sulk.", "moon")
        case ..<2_500: ("Medium light", "Good for pothos, ferns and peace lilies.", "cloud.sun")
        case ..<15_000: ("Bright, indirect", "The sweet spot for most houseplants.", "sun.min")
        default: ("Direct sun", "Cactus, succulents and herbs. Others may scorch.", "sun.max")
        }
    }
}

struct LightView: View {
    @State private var meter = LightMeter()

    var body: some View {
        Group {
            if let problem = meter.problem {
                ContentUnavailableView("Can't measure light", systemImage: "camera.metering.unknown", description: Text(problem))
            } else if let lux = meter.lux {
                let v = LightMeter.verdict(lux)
                VStack(spacing: 12) {
                    Image(systemName: v.icon).font(.largeTitle).imageScale(.large).foregroundStyle(.tint).accessibilityHidden(true)
                    Text(v.title).font(.largeTitle.bold())
                    Text(v.detail).foregroundStyle(.secondary)
                    Text("About \(Int(lux).formatted(.number.precision(.significantDigits(2)))) lux").monospacedDigit()
                    Text("Stand where the plant goes and point the camera at a sheet of white paper. This is a rough reading.")
                        .font(.footnote).foregroundStyle(.secondary).padding(.top)
                }
                .multilineTextAlignment(.center).padding()
            } else {
                ProgressView()
            }
        }
        .navigationTitle("Light meter")
        .navigationBarTitleDisplayMode(.inline)
        .task { await meter.run() }
    }
}
