package expo.modules.webhost

import android.content.res.AssetManager
import android.net.Uri
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.ByteArrayOutputStream
import java.io.FileNotFoundException
import java.io.IOException
import java.io.InputStream
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.Executors
import kotlin.concurrent.thread

class LocalWebServer(private val assets: AssetManager) {
  @Volatile private var socket: ServerSocket? = null
  private var port = 0
  private val workers = Executors.newCachedThreadPool()

  val isRunning: Boolean
    get() = socket?.isClosed == false

  @Synchronized
  fun start(preferredPort: Int): Int {
    socket?.let { if (!it.isClosed) return port }
    // Même port qu'avant si possible : l'origine (et donc le localStorage) ne change pas.
    val first = if (port > 0) port else preferredPort
    var lastError: IOException? = null
    for (candidate in first until first + 10) {
      try {
        val server = ServerSocket()
        server.reuseAddress = true
        server.bind(InetSocketAddress(InetAddress.getByName("127.0.0.1"), candidate), 64)
        socket = server
        port = candidate
        thread(name = "webhost-accept", isDaemon = true) { acceptLoop(server) }
        return candidate
      } catch (error: IOException) {
        lastError = error
      }
    }
    throw IOException("Aucun port local disponible.", lastError)
  }

  @Synchronized
  fun stop() {
    try {
      socket?.close()
    } catch (_: IOException) {
    }
    socket = null
  }

  private fun acceptLoop(server: ServerSocket) {
    while (!server.isClosed) {
      val client = try {
        server.accept()
      } catch (_: IOException) {
        break
      }
      workers.execute { handle(client) }
    }
  }

  private fun handle(client: Socket) {
    try {
      client.use { connection ->
        connection.soTimeout = 15_000
        val head = readHead(BufferedInputStream(connection.getInputStream())) ?: return
        val parts = head.substringBefore("\r\n").split(" ")
        val output = BufferedOutputStream(connection.getOutputStream())
        if (parts.size < 2) {
          send(output, "400 Bad Request", "text/plain; charset=utf-8", "Bad request".toByteArray(), true)
          return
        }
        val method = parts[0]
        if (method != "GET" && method != "HEAD") {
          send(output, "405 Method Not Allowed", "text/plain; charset=utf-8", "Method not allowed".toByteArray(), true)
          return
        }
        val file = resolve(parts[1])
        if (file == null) {
          send(output, "404 Not Found", "text/plain; charset=utf-8", "Not found".toByteArray(), method == "GET")
          return
        }
        send(output, "200 OK", mimeType(file.first), file.second, method == "GET")
      }
    } catch (_: IOException) {
      // Connexion interrompue par la WebView : rien à faire.
    }
  }

  private fun readHead(input: InputStream): String? {
    val buffer = ByteArrayOutputStream()
    var matched = 0
    val end = byteArrayOf('\r'.code.toByte(), '\n'.code.toByte(), '\r'.code.toByte(), '\n'.code.toByte())
    while (buffer.size() < 65_536) {
      val value = input.read()
      if (value < 0) return null
      buffer.write(value)
      matched = if (value.toByte() == end[matched]) matched + 1 else if (value.toByte() == end[0]) 1 else 0
      if (matched == end.size) return buffer.toString(Charsets.UTF_8.name())
    }
    return null
  }

  /** Renvoie (chemin de l'asset, contenu) ou null. */
  private fun resolve(target: String): Pair<String, ByteArray>? {
    var path = target.substringBefore('?').substringBefore('#')
    path = Uri.decode(path)
    val segments = path.split('/').filter { it.isNotEmpty() && it != "." }
    if (segments.any { it == ".." }) return null
    val relative = segments.joinToString("/")
    val candidates = when {
      relative.isEmpty() -> listOf("index.html")
      path.endsWith("/") -> listOf("$relative/index.html")
      else -> listOf(relative, "$relative/index.html")
    }
    for (candidate in candidates) {
      try {
        val bytes = assets.open("www/$candidate").use { it.readBytes() }
        return candidate to bytes
      } catch (_: FileNotFoundException) {
      } catch (_: IOException) {
      }
    }
    return null
  }

  private fun send(output: BufferedOutputStream, status: String, type: String, body: ByteArray, includeBody: Boolean) {
    val header = "HTTP/1.1 $status\r\n" +
      "Content-Type: $type\r\n" +
      "Content-Length: ${body.size}\r\n" +
      "Cache-Control: no-cache\r\n" +
      "X-Content-Type-Options: nosniff\r\n" +
      "Connection: close\r\n\r\n"
    output.write(header.toByteArray(Charsets.UTF_8))
    if (includeBody) output.write(body)
    output.flush()
  }

  private fun mimeType(path: String): String =
    MIME_TYPES[path.substringAfterLast('.', "").lowercase()] ?: "application/octet-stream"

  companion object {
    private val MIME_TYPES = mapOf(
      "html" to "text/html; charset=utf-8",
      "js" to "text/javascript; charset=utf-8",
      "mjs" to "text/javascript; charset=utf-8",
      "css" to "text/css; charset=utf-8",
      "json" to "application/json; charset=utf-8",
      "webmanifest" to "application/manifest+json; charset=utf-8",
      "svg" to "image/svg+xml",
      "webp" to "image/webp",
      "png" to "image/png",
      "jpg" to "image/jpeg",
      "jpeg" to "image/jpeg",
      "gif" to "image/gif",
      "ico" to "image/x-icon",
      "md" to "text/markdown; charset=utf-8",
      "txt" to "text/plain; charset=utf-8",
      "pdf" to "application/pdf",
      "wasm" to "application/wasm",
      "gz" to "application/gzip",
      "woff" to "font/woff",
      "woff2" to "font/woff2",
      "mp3" to "audio/mpeg",
      "m4a" to "audio/mp4",
      "wav" to "audio/wav",
      "mp4" to "video/mp4"
    )
  }
}
