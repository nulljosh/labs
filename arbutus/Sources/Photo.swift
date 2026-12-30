import PhotosUI
import SwiftUI

extension UIImage {
    /// Upright and small enough to store and to send to the model.
    var tidied: UIImage {
        let scale = min(1, 1280 / max(size.width, size.height))
        let target = CGSize(width: size.width * scale, height: size.height * scale)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.preferredRange = .standard  // iPhones default to 16-bit wide colour
        return UIGraphicsImageRenderer(size: target, format: format).image { _ in draw(in: CGRect(origin: .zero, size: target)) }
    }
}

/// A button that takes a photo or picks one, then hands it over.
struct PhotoMenu<Label: View, Extra: View>: View {
    let onPhoto: (UIImage) -> Void
    @ViewBuilder var extra: Extra
    @ViewBuilder var label: Label
    @State private var camera = false
    @State private var library = false
    @State private var picked: PhotosPickerItem?
    @State private var failed = false
    @State private var shot: UIImage?

    var body: some View {
        Menu {
            if UIImagePickerController.isSourceTypeAvailable(.camera) {
                Button("Take a photo", systemImage: "camera") { camera = true }
            }
            Button("Choose a photo", systemImage: "photo") { library = true }
            extra
        } label: { label }
        .photosPicker(isPresented: $library, selection: $picked, matching: .images)
        .fullScreenCover(isPresented: $camera, onDismiss: {
            // Hand over after the camera is gone, or the next sheet can't open.
            if let shot { self.shot = nil; onPhoto(shot) }
        }) { Camera { shot = $0.tidied }.ignoresSafeArea() }
        .alert("Couldn't open that photo", isPresented: $failed) {}
        .onChange(of: picked) { _, item in
            guard let item else { return }
            picked = nil
            Task {
                if let data = try? await item.loadTransferable(type: Data.self), let image = UIImage(data: data) {
                    onPhoto(image.tidied)
                } else {
                    failed = true
                }
            }
        }
    }
}

extension PhotoMenu where Extra == EmptyView {
    init(onPhoto: @escaping (UIImage) -> Void, @ViewBuilder label: () -> Label) {
        self.init(onPhoto: onPhoto, extra: { EmptyView() }, label: label)
    }
}

private struct Camera: UIViewControllerRepresentable {
    let onPhoto: (UIImage) -> Void
    @Environment(\.dismiss) private var dismiss

    func makeCoordinator() -> Coordinator { Coordinator(self) }
    func makeUIViewController(context: Context) -> UIImagePickerController {
        let c = UIImagePickerController()
        c.sourceType = .camera
        c.delegate = context.coordinator
        return c
    }
    func updateUIViewController(_: UIImagePickerController, context: Context) {}

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let parent: Camera
        init(_ parent: Camera) { self.parent = parent }
        func imagePickerController(_: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            parent.dismiss()
            if let image = info[.originalImage] as? UIImage { parent.onPhoto(image) }
        }
        func imagePickerControllerDidCancel(_: UIImagePickerController) { parent.dismiss() }
    }
}

/// Puts the photo behind the whole screen, with the list's rows as frosted glass over it.
struct PhotoBackdrop: ViewModifier {
    let photo: UIImage?
    let label: String

    func body(content: Content) -> some View {
        if let photo {
            content
                .scrollContentBackground(.hidden)
                .background {
                    Color.clear
                        .overlay { Image(uiImage: photo).resizable().scaledToFill().accessibilityLabel(label) }
                        .clipped()
                        .ignoresSafeArea()
                }
        } else {
            content
        }
    }
}

/// Empty space at the top of the list, so the photo is seen before the words.
struct PhotoGap: View {
    var body: some View {
        Color.clear
            .containerRelativeFrame(.vertical) { height, _ in height * 0.3 }
            .listRowBackground(Color.clear)
            .accessibilityHidden(true)
    }
}

extension View {
    /// Frosted rows over a photo, the usual rows without one.
    @ViewBuilder func glassRows(_ on: Bool) -> some View {
        if on { listRowBackground(Rectangle().fill(.thinMaterial)).environment(\.onPhoto, true).tint(Color("OnGlass")) } else { self }
    }
}

extension EnvironmentValues {
    @Entry var onPhoto = false
}

/// Section headings and footnotes sit outside the rows, so over a photo they need their own glass.
struct Caption: View {
    let text: String
    @Environment(\.onPhoto) private var onPhoto

    init(_ text: String) { self.text = text }

    var body: some View {
        if onPhoto {
            Text(text).foregroundStyle(.primary).padding(.horizontal, 12).padding(.vertical, 6)
                .glassEffect(.regular, in: .rect(cornerRadius: 16))
        } else {
            Text(text)
        }
    }
}
