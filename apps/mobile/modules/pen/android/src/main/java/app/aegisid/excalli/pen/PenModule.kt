package app.aegisid.excalli.pen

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
      Events("onStroke", "onViewChange")

      Prop("brushWidth") { view: PenView, value: Float -> view.brushWidth = value }
      Prop("pressurePen") { view: PenView, value: Boolean -> view.pressurePen = value }
      Prop("pageWidth") { view: PenView, value: Float -> view.pageWidth = value }
      Prop("pageHeight") { view: PenView, value: Float -> view.pageHeight = value }

      AsyncFunction("release") { view: PenView, id: Int -> view.release(id) }
      AsyncFunction("stats") { view: PenView -> view.stats() }
      AsyncFunction("resetStats") { view: PenView -> view.resetStats() }
    }
  }
}
