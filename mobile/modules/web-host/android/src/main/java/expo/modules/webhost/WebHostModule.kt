package expo.modules.webhost

import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Sert l'application web embarquée (assets/www) sur http://127.0.0.1:<port>.
 * L'origine localhost est autorisée par le backend et compte comme contexte sécurisé.
 */
class WebHostModule : Module() {
  private var server: LocalWebServer? = null

  private fun server(): LocalWebServer {
    server?.let { return it }
    val assets = appContext.reactContext?.assets ?: throw Exceptions.ReactContextLost()
    return LocalWebServer(assets).also { server = it }
  }

  override fun definition() = ModuleDefinition {
    Name("WebHost")

    AsyncFunction("start") { preferredPort: Int ->
      server().start(preferredPort)
    }

    Function("isRunning") {
      server?.isRunning == true
    }

    Function("stop") {
      server?.stop()
    }

    OnDestroy {
      server?.stop()
    }
  }
}
