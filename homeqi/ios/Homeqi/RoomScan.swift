#if os(iOS)
import RoomPlan
import simd
import SwiftUI

/// Walk round the room with a LiDAR iPhone; hands back the planner's room as JSON, measured rather than guessed.
struct RoomScan: View {
    static var supported: Bool { RoomCaptureSession.isSupported }
    let done: (String?) -> Void
    @StateObject private var scanner = Scanner()

    var body: some View {
        ZStack(alignment: .bottom) {
            ScanView(view: scanner.view).ignoresSafeArea()
            HStack {
                Button("Cancel") { scanner.done = nil; scanner.view.captureSession.stop(); done(nil) }
                    .buttonStyle(.bordered)
                Spacer()
                Button("Done") { scanner.view.captureSession.stop() }
                    .buttonStyle(.borderedProminent)
            }
            .controlSize(.large)
            .padding()
        }
        .onAppear { scanner.start(done) }
    }
}

private struct ScanView: UIViewRepresentable {
    let view: RoomCaptureView
    func makeUIView(context: Context) -> RoomCaptureView { view }
    func updateUIView(_ view: RoomCaptureView, context: Context) {}
}

private final class Scanner: NSObject, ObservableObject, RoomCaptureSessionDelegate {
    let view = RoomCaptureView(frame: .zero)
    var done: ((String?) -> Void)?

    func start(_ done: @escaping (String?) -> Void) {
        self.done = done
        view.captureSession.delegate = self
        view.captureSession.run(configuration: RoomCaptureSession.Configuration())
    }

    func captureSession(_ session: RoomCaptureSession, didEndWith data: CapturedRoomData, error: (any Error)?) {
        Task {
            let room = try? await RoomBuilder(options: [.beautifyObjects]).capturedRoom(from: data)
            await MainActor.run { done?(room.flatMap(plan)) }
        }
    }
}

/// RoomPlan measures in metres with y up. The planner wants feet on a flat plan with the walls square to the page.
private func plan(_ room: CapturedRoom) -> String? {
    guard let long = room.walls.max(by: { $0.dimensions.x < $1.dimensions.x }) else { return nil }
    let angle = atan2(long.transform.columns.0.z, long.transform.columns.0.x)
    let (c, s) = (cos(angle), sin(angle))
    func flat(_ p: SIMD4<Float>) -> SIMD2<Float> { SIMD2(c * p.x + s * p.z, c * p.z - s * p.x) * 3.28084 }

    let ends = room.walls.flatMap { wall -> [SIMD2<Float>] in
        let centre = flat(wall.transform.columns.3), half = flat(wall.transform.columns.0) * (wall.dimensions.x / 2)
        return [centre - half, centre + half]
    }
    let low = ends.reduce(ends[0]) { simd_min($0, $1) }
    let size = ends.reduce(ends[0]) { simd_max($0, $1) } - low

    var items: [[String: Any]] = []
    func add(_ type: String, _ transform: simd_float4x4, _ back: Int = 0) {
        let p = flat(transform.columns.3) - low
        items.append(["t": type, "x": p.x, "y": p.y, "r": back])
    }
    room.doors.forEach { add("door", $0.transform) }
    room.windows.forEach { add("window", $0.transform) }
    room.openings.forEach { add("arch", $0.transform) }

    for thing in room.objects {
        let p = flat(thing.transform.columns.3) - low
        let long = flat(thing.dimensions.x > thing.dimensions.z ? thing.transform.columns.0 : thing.transform.columns.2)
        let sideways = abs(long.x) > abs(long.y)
        // the planner's "back": the nearest wall, and for a bed only the walls its headboard can be on
        var walls = [p.y, size.x - p.x, size.y - p.y, p.x]
        if thing.category == .bed {
            walls = walls.enumerated().map { ($0.offset % 2 == 1) == sideways ? $0.element : .infinity }
        }
        let near = walls.min() ?? 0
        var back = walls.firstIndex(of: near) ?? 0
        let type: String
        switch thing.category {
        case .bed: type = "bed"
        case .sofa: type = "couch"
        case .chair: type = "seat"
        case .television: type = "tv"
        case .table:
            if thing.dimensions.y < 0.6 { type = "coffee" }
            else if near < 2 { type = "desk"; back = (back + 2) % 4 } // you sit facing the wall it is against
            else { type = "dining"; back = sideways ? 0 : 1 }
        case .storage: type = thing.dimensions.y > 1.4 ? "shelf" : "dresser"
        case .refrigerator: type = "fridge"
        case .stove, .oven: type = "stove"
        case .sink: type = "sink"
        case .toilet: type = "toilet"
        case .bathtub: type = "tub"
        case .fireplace: type = "fire"
        case .stairs: type = "stairs"
        default: type = "box"
        }
        add(type, thing.transform, back)
    }
    let out: [String: Any] = ["w": size.x, "d": size.y, "items": items]
    return (try? JSONSerialization.data(withJSONObject: out)).flatMap { String(data: $0, encoding: .utf8) }
}
#endif
