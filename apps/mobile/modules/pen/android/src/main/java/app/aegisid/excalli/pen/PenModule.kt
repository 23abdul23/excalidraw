package app.aegisid.excalli.pen

import android.graphics.Color
import android.os.Debug
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PenModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("Pen")

    // memory of the whole app in MB, graphics included (runs off the main thread)
    AsyncFunction("memory") {
      val info = Debug.MemoryInfo()
      Debug.getMemoryInfo(info)
      mapOf(
        "total" to info.totalPss / 1024,
        "graphics" to (info.getMemoryStat("summary.graphics")?.toIntOrNull() ?: 0) / 1024
      )
    }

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
}
