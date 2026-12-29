package app.aegisid.excalli.pen

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.graphics.Color
import android.os.Debug
import android.view.KeyEvent
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PenModule : Module() {
  private fun forwardKeys() {
    val window = appContext.currentActivity?.window ?: return
    val callback = window.callback
    if (callback != null && callback !is KeyForwarder) {
      window.callback = KeyForwarder(callback) { event ->
        sendEvent(
          "onKey",
          mapOf(
            "code" to KeyEvent.keyCodeToString(event.keyCode),
            "ctrl" to event.isCtrlPressed,
            "shift" to event.isShiftPressed,
            "alt" to event.isAltPressed
          )
        )
      }
    }
  }

  override fun definition() = ModuleDefinition {
    Name("Pen")

    // V12: keys of a hardware keyboard, as "KEYCODE_Z" with the modifiers
    Events("onKey")
    OnCreate { forwardKeys() }
    OnActivityEntersForeground { forwardKeys() }

    // memory of the whole app in MB, graphics included (runs off the main thread)
    AsyncFunction("memory") {
      val info = Debug.MemoryInfo()
      Debug.getMemoryInfo(info)
      mapOf(
        "total" to info.totalPss / 1024,
        "graphics" to (info.getMemoryStat("summary.graphics")?.toIntOrNull() ?: 0) / 1024
      )
    }

    // O08: the system clipboard, as text (the website's clipboard JSON, or any text)
    AsyncFunction("setClipboardText") { text: String ->
      clipboard().setPrimaryClip(ClipData.newPlainText("Excalidraw", text))
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("getClipboardText") {
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      clipboard().primaryClip
        ?.takeIf { it.itemCount > 0 }
        ?.getItemAt(0)
        ?.coerceToText(context)
        ?.toString()
    }.runOnQueue(Queues.MAIN)

    View(PenView::class) {
      Events("onStroke", "onPenChange", "onViewChange", "onPoint", "onPointMove", "onFingerTap")

      Prop("brushWidth") { view: PenView, value: Float -> view.brushWidth = value }
      Prop("pressurePen") { view: PenView, value: Boolean -> view.pressurePen = value }
      Prop("inkColor") { view: PenView, value: String -> view.inkColor = Color.parseColor(value) }
      Prop("eraser") { view: PenView, value: Boolean -> view.eraser = value }
      Prop("eraserWidth") { view: PenView, value: Float -> view.eraserWidth = value }
      Prop("mode") { view: PenView, value: String? -> view.mode = value ?: "ink" }
      Prop("fingerDraws") { view: PenView, value: Boolean -> view.fingerDraws = value }
      Prop("pageLeft") { view: PenView, value: Float -> view.pageLeft = value }
      Prop("pageTop") { view: PenView, value: Float -> view.pageTop = value }
      Prop("minScale") { view: PenView, value: Float -> view.minScale = value }
      Prop("pageWidth") { view: PenView, value: Float -> view.pageWidth = value }
      Prop("pageHeight") { view: PenView, value: Float -> view.pageHeight = value }
      OnViewDidUpdateProps { view: PenView -> view.applyPage() }

      AsyncFunction("show") { view: PenView, x: Float, y: Float, scale: Float -> view.show(x, y, scale) }
      AsyncFunction("release") { view: PenView, id: Int -> view.release(id) }
      AsyncFunction("stats") { view: PenView -> view.stats() }
      AsyncFunction("resetStats") { view: PenView -> view.resetStats() }
    }
  }

  private fun clipboard(): ClipboardManager {
    val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
    return context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
  }
}
