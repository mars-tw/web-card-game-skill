import UIKit
import WebKit
import Capacitor

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        guard let screen = scene as? UIWindowScene else { return }
        window = UIWindow(windowScene: screen)
        let host = UIViewController()
        host.view.backgroundColor = UIColor(red: 0.02, green: 0.07, blue: 0.11, alpha: 1)
        let game = CAPBridgeViewController()
        host.addChild(game)
        host.view.addSubview(game.view)
        game.webView?.allowsLinkPreview = false
        game.webView?.scrollView.showsVerticalScrollIndicator = false
        game.webView?.scrollView.showsHorizontalScrollIndicator = false
        game.webView?.scrollView.pinchGestureRecognizer?.isEnabled = false
        game.view.translatesAutoresizingMaskIntoConstraints = false
        let safe = host.view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            game.view.topAnchor.constraint(equalTo: safe.topAnchor),
            game.view.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            game.view.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            game.view.bottomAnchor.constraint(equalTo: safe.bottomAnchor)
        ])
        game.didMove(toParent: host)
        window?.rootViewController = host
        window?.makeKeyAndVisible()
        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }
    func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: contexts)
    }
    func scene(_ scene: UIScene, continue activity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: activity)
    }
}
