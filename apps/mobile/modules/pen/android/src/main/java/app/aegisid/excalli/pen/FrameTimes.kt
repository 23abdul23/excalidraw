package app.aegisid.excalli.pen

import android.os.Handler
import android.os.Looper
import android.view.FrameMetrics
import android.view.View
import android.view.Window
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Counts the frames the window drew and missed while a fling is going on: the
 * page moves in each of its frames then, so a gap is a missed one.
 */
class FrameTimes(private val view: View) : Window.OnFrameMetricsAvailableListener {
  var isRecording = false
    set(value) {
      field = value
      lastVsync = 0
    }

  private var window: Window? = null
  private var lastVsync = 0L
  private var drawn = 0
  private var missed = 0
  private var worstGapMs = 0.0

  fun start(window: Window?) {
    this.window = window
    window?.addOnFrameMetricsAvailableListener(this, Handler(Looper.getMainLooper()))
  }

  fun stop() {
    window?.removeOnFrameMetricsAvailableListener(this)
    window = null
  }

  override fun onFrameMetricsAvailable(window: Window, metrics: FrameMetrics, dropped: Int) {
    if (!isRecording) return
    val vsync = metrics.getMetric(FrameMetrics.INTENDED_VSYNC_TIMESTAMP)
    if (lastVsync != 0L) {
      val gapMs = (vsync - lastVsync) / 1e6
      val refreshRate = view.display?.refreshRate ?: 60f
      drawn++
      missed += max((gapMs * refreshRate / 1000).roundToInt() - 1 - dropped, 0)
      worstGapMs = max(worstGapMs, gapMs)
    }
    lastVsync = vsync
  }

  fun stats(): Map<String, Any> = mapOf(
    "framesDrawn" to drawn,
    "framesMissed" to missed,
    "worstGapMs" to worstGapMs,
    "refreshRate" to (view.display?.refreshRate ?: 0f)
  )

  fun reset() {
    drawn = 0
    missed = 0
    worstGapMs = 0.0
  }
}
