import ExpoModulesCore
import Foundation
import Network

/// Sert l'application web embarquée (dossier `www` du paquet) sur http://127.0.0.1:<port>.
/// L'origine localhost est autorisée par le backend et compte comme contexte sécurisé (micro, presse-papiers).
public class WebHostModule: Module {
  private let server = LocalWebServer()

  public func definition() -> ModuleDefinition {
    Name("WebHost")

    AsyncFunction("start") { (preferredPort: Int, promise: Promise) in
      self.server.start(preferredPort: preferredPort) { result in
        switch result {
        case .success(let port): promise.resolve(port)
        case .failure(let error): promise.reject("ERR_WEB_HOST", error.localizedDescription)
        }
      }
    }

    Function("isRunning") { () -> Bool in
      self.server.isRunning
    }

    Function("stop") {
      self.server.stop()
    }

    OnDestroy {
      self.server.stop()
    }
  }
}

enum WebHostError: LocalizedError {
  case missingBundle
  case noPort

  var errorDescription: String? {
    switch self {
    case .missingBundle: return "Application web introuvable dans le paquet (lancer npm run sync-web)."
    case .noPort: return "Aucun port local disponible."
    }
  }
}

final class LocalWebServer {
  private let queue = DispatchQueue(label: "proversets.webhost")
  private var listener: NWListener?
  private var port: Int = 0
  private var ready = false
  private var waiting: [(Result<Int, Error>) -> Void] = []
  private let root: URL? = LocalWebServer.findRoot()

  var isRunning: Bool { queue.sync { ready && listener != nil } }

  func start(preferredPort: Int, completion: @escaping (Result<Int, Error>) -> Void) {
    queue.async {
      if self.ready, self.listener != nil {
        completion(.success(self.port))
        return
      }
      self.waiting.append(completion)
      if self.listener != nil { return } // Démarrage déjà en cours.
      guard self.root != nil else {
        self.finish(.failure(WebHostError.missingBundle))
        return
      }
      // Après une suspension, on reprend le même port : l'origine (et donc le localStorage) ne change pas.
      self.listen(on: self.port > 0 ? self.port : preferredPort, attemptsLeft: 10)
    }
  }

  func stop() {
    queue.async {
      self.listener?.cancel()
      self.listener = nil
      self.ready = false
    }
  }

  // MARK: - Écoute

  private func listen(on port: Int, attemptsLeft: Int) {
    guard attemptsLeft > 0, let endpointPort = NWEndpoint.Port(rawValue: UInt16(clamping: port)) else {
      finish(.failure(WebHostError.noPort))
      return
    }
    let parameters = NWParameters.tcp
    parameters.allowLocalEndpointReuse = true
    parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: endpointPort)

    let created: NWListener
    do {
      created = try NWListener(using: parameters)
    } catch {
      listen(on: port + 1, attemptsLeft: attemptsLeft - 1)
      return
    }
    listener = created
    created.stateUpdateHandler = { [weak self, weak created] state in
      guard let self, let created, self.listener === created else { return }
      switch state {
      case .ready:
        self.port = port
        self.ready = true
        self.finish(.success(port))
      case .failed, .waiting:
        created.cancel()
        self.listener = nil
        if self.ready {
          // Socket récupéré par le système (application suspendue) : le prochain start() le recrée.
          self.ready = false
        } else {
          self.listen(on: port + 1, attemptsLeft: attemptsLeft - 1)
        }
      default:
        break
      }
    }
    created.newConnectionHandler = { [weak self] connection in
      self?.accept(connection)
    }
    created.start(queue: queue)
  }

  private func finish(_ result: Result<Int, Error>) {
    let callbacks = waiting
    waiting = []
    callbacks.forEach { $0(result) }
  }

  // MARK: - Requêtes

  private func accept(_ connection: NWConnection) {
    connection.start(queue: queue)
    receive(connection, buffer: Data())
  }

  private func receive(_ connection: NWConnection, buffer: Data) {
    connection.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
      guard let self else {
        connection.cancel()
        return
      }
      var buffer = buffer
      if let data { buffer.append(data) }
      if let end = buffer.range(of: Data("\r\n\r\n".utf8)) {
        let head = buffer.subdata(in: buffer.startIndex..<end.lowerBound)
        DispatchQueue.global(qos: .userInitiated).async {
          self.respond(connection, head: head)
        }
        return
      }
      if error != nil || isComplete || buffer.count > 65536 {
        connection.cancel()
        return
      }
      self.receive(connection, buffer: buffer)
    }
  }

  private func respond(_ connection: NWConnection, head: Data) {
    let requestLine = String(decoding: head, as: UTF8.self).components(separatedBy: "\r\n").first ?? ""
    let parts = requestLine.split(separator: " ")
    guard parts.count >= 2 else {
      send(connection, status: "400 Bad Request", type: "text/plain; charset=utf-8", body: Data("Bad request".utf8), includeBody: true)
      return
    }
    let method = String(parts[0])
    guard method == "GET" || method == "HEAD" else {
      send(connection, status: "405 Method Not Allowed", type: "text/plain; charset=utf-8", body: Data("Method not allowed".utf8), includeBody: true)
      return
    }
    var target = String(parts[1])
    if let cut = target.firstIndex(where: { $0 == "?" || $0 == "#" }) { target = String(target[..<cut]) }
    var path = target.removingPercentEncoding ?? target
    if path.hasSuffix("/") { path += "index.html" }

    guard let file = resolve(path), let body = try? Data(contentsOf: file) else {
      send(connection, status: "404 Not Found", type: "text/plain; charset=utf-8", body: Data("Not found".utf8), includeBody: method == "GET")
      return
    }
    send(connection, status: "200 OK", type: LocalWebServer.mimeType(for: file.pathExtension), body: body, includeBody: method == "GET")
  }

  private func resolve(_ path: String) -> URL? {
    guard let root else { return nil }
    let base = root.standardizedFileURL
    var candidate = base.appendingPathComponent(String(path.drop(while: { $0 == "/" }))).standardizedFileURL
    guard candidate.path.hasPrefix(base.path + "/") else { return nil }
    var isDirectory: ObjCBool = false
    guard FileManager.default.fileExists(atPath: candidate.path, isDirectory: &isDirectory) else { return nil }
    if isDirectory.boolValue {
      candidate = candidate.appendingPathComponent("index.html")
      guard FileManager.default.fileExists(atPath: candidate.path) else { return nil }
    }
    return candidate
  }

  private func send(_ connection: NWConnection, status: String, type: String, body: Data, includeBody: Bool) {
    let header = "HTTP/1.1 \(status)\r\n"
      + "Content-Type: \(type)\r\n"
      + "Content-Length: \(body.count)\r\n"
      + "Cache-Control: no-cache\r\n"
      + "X-Content-Type-Options: nosniff\r\n"
      + "Connection: close\r\n\r\n"
    var payload = Data(header.utf8)
    if includeBody { payload.append(body) }
    connection.send(content: payload, contentContext: .finalMessage, isComplete: true, completion: .contentProcessed { _ in
      connection.cancel()
    })
  }

  // MARK: - Outils

  private static func findRoot() -> URL? {
    let bundles = [Bundle.main, Bundle(for: LocalWebServer.self)] + Bundle.allBundles + Bundle.allFrameworks
    for bundle in bundles {
      if let url = bundle.url(forResource: "www", withExtension: nil),
         FileManager.default.fileExists(atPath: url.appendingPathComponent("index.html").path) {
        return url
      }
    }
    return nil
  }

  private static let mimeTypes: [String: String] = [
    "html": "text/html; charset=utf-8",
    "js": "text/javascript; charset=utf-8",
    "mjs": "text/javascript; charset=utf-8",
    "css": "text/css; charset=utf-8",
    "json": "application/json; charset=utf-8",
    "webmanifest": "application/manifest+json; charset=utf-8",
    "svg": "image/svg+xml",
    "webp": "image/webp",
    "png": "image/png",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "gif": "image/gif",
    "ico": "image/x-icon",
    "md": "text/markdown; charset=utf-8",
    "txt": "text/plain; charset=utf-8",
    "pdf": "application/pdf",
    "wasm": "application/wasm",
    "gz": "application/gzip",
    "woff": "font/woff",
    "woff2": "font/woff2",
    "mp3": "audio/mpeg",
    "m4a": "audio/mp4",
    "wav": "audio/wav",
    "mp4": "video/mp4"
  ]

  static func mimeType(for ext: String) -> String {
    mimeTypes[ext.lowercased()] ?? "application/octet-stream"
  }
}
