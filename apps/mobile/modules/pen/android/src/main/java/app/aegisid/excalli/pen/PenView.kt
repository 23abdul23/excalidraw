package app.aegisid.excalli.pen

import android.content.Context
import android.graphics.Color
import android.graphics.Matrix
import android.os.SystemClock
import android.view.MotionEvent
import android.view.VelocityTracker
import android.view.ViewConfiguration
import android.widget.OverScroller
import androidx.ink.authoring.InProgressStrokeId
import androidx.ink.authoring.InProgressStrokesFinishedListener
import androidx.ink.authoring.InProgressStrokesView
import androidx.ink.brush.Brush
import androidx.ink.brush.StockBrushes
import androidx.ink.strokes.Stroke
import androidx.input.motionprediction.MotionEventPredictor
import com.facebook.react.uimanager.events.NativeGestureUtil
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.round

/**
 * Takes all touches on the page. The pen draws, live and on this thread, and
 * its points go to JavaScript once it lifts. Fingers scroll and zoom: the
 * position is kept here, so neither depends on JavaScript.
 *
 * Page coordinates are those of the elements; `pageX`, `pageY` and `scale` place
 * the page in this view, in physical pixels.
 */
class PenView(context: Context, appContext: AppContext) :
  ExpoView(context, appContext), InProgressStrokesFinishedListener {

  // React Native doesn't lay out the views that Ink adds
  override val shouldUseAndroidLayout: Boolean
    get() = true

  var brushWidth = 1f
  var pressurePen = false
  var inkColor = Color.BLACK
  /** the pen erases, not only its eraser end */
  var eraser = false
  var eraserWidth = 1f
  /** "ink": the pen writes or erases; "point": it points at the page, as for
   * selecting, and fingers tap too; "pan": the pen scrolls like a finger */
  var mode = INK
  /** in the "ink" mode, one finger writes like the pen; two scroll and zoom */
  var fingerDraws = false
  /**
   * Where one can scroll, in page coordinates, and the smallest zoom (1 being
   * 100%). They change together: `applyPage` keeps the page in them once all
   * are set, as one of them alone would push it far away (as off the screen).
   */
  var pageLeft = 0f
    set(value) {
      field = value
      isPageChanged = true
    }
  var pageTop = 0f
    set(value) {
      field = value
      isPageChanged = true
    }
  var pageWidth = 1000f
    set(value) {
      field = value
      isPageChanged = true
    }
  var pageHeight = 1000f
    set(value) {
      field = value
      isPageChanged = true
    }
  var minScale = 1f
    set(value) {
      field = value
      isPageChanged = true
    }
  private var isPageChanged = false

  /** after an update of the props */
  fun applyPage() {
    if (!isPageChanged) return
    isPageChanged = false
    moveTo(pageX, pageY, scale)
  }

  private val onStroke by EventDispatcher<Map<String, Any>>()
  /** when the pen comes down or lifts, not while it moves */
  private val onPenChange by EventDispatcher<Map<String, Any>>()
  private val onViewChange by EventDispatcher<Map<String, Any>> { 0 }
  /** in the "point" mode: the pen comes down, lifts or is canceled, a finger taps */
  private val onPoint by EventDispatcher<Map<String, Any>>()
  /** in the "point" mode, for a worklet: the pen moves */
  private val onPointMove by EventDispatcher<Map<String, Any>> { 0 }
  /** two or three fingers tapped together, as for undo and redo */
  private val onFingerTap by EventDispatcher<Map<String, Any>>()

  private val density = resources.displayMetrics.density
  private val ink = InProgressStrokesView(context)
  private val frames = FrameTimes(this)

  init {
    ink.addFinishedStrokesListener(this)
    addView(ink, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    ink.eagerInit()
    frames.start(appContext.currentActivity?.window)
  }

  override fun onDetachedFromWindow() {
    stopFling()
    cancelFingerLongPress()
    removeCallbacks(penLongPress)
    frames.stop()
    super.onDetachedFromWindow()
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    if (scale == 0f) {
      // where the page was before it grew: centered, or at the left if narrower
      moveTo(max((w - HOME_WIDTH * density) / 2, 0f), 0f, density)
    } else {
      moveTo(pageX, pageY, scale)
    }
  }

  // --- input -----------------------------------------------------------------

  override fun onInterceptTouchEvent(event: MotionEvent) = true

  override fun onTouchEvent(event: MotionEvent): Boolean {
    val index = event.actionIndex
    countPenPoints(event)
    val isCanceled = event.flags and MotionEvent.FLAG_CANCELED != 0
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN, MotionEvent.ACTION_POINTER_DOWN -> {
        // keeps React Native from sending every move to JavaScript
        NativeGestureUtil.notifyNativeGestureStarted(this, event)
        if (drawingFinger >= 0) stopFingerStroke(event, index)
        else if (fingerDraws && mode == INK && !penDown &&
          event.actionMasked == MotionEvent.ACTION_DOWN &&
          event.getToolType(index) == MotionEvent.TOOL_TYPE_FINGER
        ) {
          drawingFinger = event.getPointerId(index)
          // (the first touch: nothing else is down)
          ignoredTouches.clear()
        }
        if (!isPen(event, index)) startTouch(event, index)
        // (the pen's eraser end erases with any tool but the hand)
        else if (mode == INK || event.getToolType(index) == MotionEvent.TOOL_TYPE_ERASER) {
          startStroke(event, index)
        } else startPointing(event, index)
      }
      MotionEvent.ACTION_MOVE -> {
        val pen = penIndex(event)
        if (pen >= 0) {
          if (isPointing) movePointing(event, pen) else extendStroke(event, pen)
        }
        moveTouches(event)
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_POINTER_UP ->
        if (isPen(event, index)) {
          if (isPointing) endPointing(event, index, isCanceled)
          else if (isCanceled) cancelStroke(event) else finishStroke(event, index)
        } else {
          endTouch(event.getPointerId(index), isCanceled)
        }
      // (the pen and the fingers can be separate streams of events)
      MotionEvent.ACTION_CANCEL ->
        for (i in 0 until event.pointerCount) {
          if (!isPen(event, i)) endTouch(event.getPointerId(i), true)
          else if (isPointing) endPointing(event, i, true)
          else cancelStroke(event)
        }
    }
    val action = event.actionMasked
    if (action == MotionEvent.ACTION_CANCEL || (action == MotionEvent.ACTION_UP ||
        action == MotionEvent.ACTION_POINTER_UP) && event.getPointerId(index) == drawingFinger
    ) {
      drawingFinger = -1
    }
    return true
  }

  /** the pen, or the finger that writes like it; in "pan", a finger too */
  private fun isPen(event: MotionEvent, index: Int): Boolean {
    if (mode == PAN) return false
    val type = event.getToolType(index)
    return type == MotionEvent.TOOL_TYPE_STYLUS || type == MotionEvent.TOOL_TYPE_ERASER ||
      event.getPointerId(index) == drawingFinger
  }

  /** the finger that writes like the pen, or -1 */
  private var drawingFinger = -1

  /**
   * Something else touched while a finger writes: a second finger means the
   * two scroll or zoom (or tap, as for undo), the pen takes over. The stroke
   * so far is dropped.
   */
  private fun stopFingerStroke(event: MotionEvent, index: Int) {
    val finger = event.findPointerIndex(drawingFinger)
    drawingFinger = -1
    cancelStroke(event)
    if (finger >= 0 && !isPen(event, index)) startTouch(event, finger)
  }

  private fun penIndex(event: MotionEvent): Int {
    for (i in 0 until event.pointerCount) {
      if (isPen(event, i)) return i
    }
    return -1
  }

  // --- pen -------------------------------------------------------------------

  private val predictor = MotionEventPredictor.newInstance(this)
  private var penDown = false
  private var isErasing = false
  /** the live stroke, or the trail of the eraser */
  private var liveStroke: InProgressStrokeId? = null

  /** x, y and pressure of each point of the stroke, in page coordinates */
  private var points = DoubleArray(3 * 1024)
  private var pointsSize = 0

  private var lastStroke = 0
  /** strokes that JavaScript hasn't drawn yet */
  private val handedOver = HashMap<Int, InProgressStrokeId>()
  /** strokes that JavaScript has drawn, and Ink may still show */
  private val released = HashSet<InProgressStrokeId>()

  private var penStrokes = 0
  private var canceledStrokes = 0
  private var receivedPoints = 0

  /** apart from what is kept of the points, so that the two can be compared */
  private fun countPenPoints(event: MotionEvent) {
    if (event.actionMasked == MotionEvent.ACTION_CANCEL) return
    val index = penIndex(event)
    if (index >= 0 && event.getToolType(index) == MotionEvent.TOOL_TYPE_STYLUS && !eraser &&
      !isPointing && mode == INK
    ) {
      receivedPoints += event.historySize + 1
    }
  }

  private fun startStroke(event: MotionEvent, index: Int) {
    stopFling()
    // what is touching the screen now is a palm, until it lifts
    ignoredTouches += touches
    touches.clear()
    setMoving(false)
    inkX = drawnX
    inkY = drawnY
    inkScale = scale
    placeInk()

    requestUnbufferedDispatch(event)
    predictor.record(event)
    penDown = true
    isErasing = eraser || event.getToolType(index) == MotionEvent.TOOL_TYPE_ERASER
    onPenChange(mapOf("isDown" to true))
    pointsSize = 0
    addPoints(event, index)
    val toPage = Matrix()
    toPage.setTranslate(-drawnX, -drawnY)
    toPage.postScale(1 / scale, 1 / scale)
    val family = if (pressurePen && !isErasing) StockBrushes.pressurePen() else StockBrushes.marker()
    val brush = Brush.createWithColorIntArgb(
      family,
      if (isErasing) ERASER_COLOR else inkColor,
      if (isErasing) eraserWidth else brushWidth,
      0.1f / scale
    )
    liveStroke = ink.startStroke(event, event.getPointerId(index), brush, toPage)
  }

  private fun extendStroke(event: MotionEvent, index: Int) {
    if (!penDown) return
    predictor.record(event)
    addPoints(event, index)
    liveStroke?.let {
      val prediction = predictor.predict()
      ink.addToStroke(event, event.getPointerId(index), it, prediction)
      prediction?.recycle()
    }
  }

  private fun finishStroke(event: MotionEvent, index: Int) {
    if (!penDown) return
    predictor.record(event)
    addPoints(event, index)
    penDown = false
    val id = ++lastStroke
    liveStroke?.let {
      if (isErasing) {
        ink.cancelStroke(it, event)
      } else {
        ink.finishStroke(event, event.getPointerId(index), it)
        handedOver[id] = it
        penStrokes++
      }
    }
    liveStroke = null
    onStroke(mapOf("id" to id, "points" to points.copyOf(pointsSize), "erase" to isErasing))
    onPenChange(mapOf("isDown" to false))
  }

  private fun cancelStroke(event: MotionEvent) {
    if (!penDown) return
    predictor.record(event)
    penDown = false
    liveStroke?.let {
      ink.cancelStroke(it, event)
      canceledStrokes++
    }
    liveStroke = null
    onPenChange(mapOf("isDown" to false))
  }

  /** adds all points of the event, also those between two frames */
  private fun addPoints(event: MotionEvent, index: Int) {
    for (i in 0 until event.historySize) {
      addPoint(
        event.getHistoricalX(index, i),
        event.getHistoricalY(index, i),
        event.getHistoricalPressure(index, i)
      )
    }
    addPoint(event.getX(index), event.getY(index), event.getPressure(index))
  }

  private fun addPoint(viewX: Float, viewY: Float, pressure: Float) {
    if (pointsSize == points.size) points = points.copyOf(2 * pointsSize)
    points[pointsSize++] = ((viewX - drawnX) / scale).toDouble()
    points[pointsSize++] = ((viewY - drawnY) / scale).toDouble()
    points[pointsSize++] = pressure.toDouble()
  }

  /** To be called once JavaScript has drawn the stroke. */
  fun release(id: Int) {
    // shortcut: a fixed delay until Skia's frame is on the screen. Both copies
    // show meanwhile, so it can only be too short; wait for the frame if the
    // ink blinks.
    postDelayed({
      handedOver.remove(id)?.let {
        released += it
        removeReleased()
      }
    }, 100)
  }

  // Ink finishes strokes in groups, so this can come after `release`
  override fun onStrokesFinished(strokes: Map<InProgressStrokeId, Stroke>) = removeReleased()

  private fun removeReleased() {
    val strokes = released intersect ink.getFinishedStrokes().keys
    if (strokes.isEmpty()) return
    ink.removeFinishedStrokes(strokes)
    released -= strokes
    placeInk()
  }

  // --- pointing --------------------------------------------------------------

  private var isPointing = false
  /** where the pen came down with its side button held, while it may be a long press */
  private var penPress: Touch? = null
  private var hasPenLongPressed = false

  private val penLongPress = Runnable {
    val press = penPress ?: return@Runnable
    penPress = null
    if (!isPointing) return@Runnable
    hasPenLongPressed = true
    onPoint(pointAt("longpress", press.x, press.y, false, null))
  }

  private fun startPointing(event: MotionEvent, index: Int) {
    stopFling()
    cancelFingerLongPress()
    // what is touching the screen now is a palm, until it lifts
    ignoredTouches += touches
    touches.clear()
    setMoving(false)
    isPointing = true
    hasPenLongPressed = false
    onPenChange(mapOf("isDown" to true))
    onPoint(pointAt("down", event.getX(index), event.getY(index), false, event))
    if (event.buttonState and MotionEvent.BUTTON_STYLUS_PRIMARY != 0) {
      penPress = Touch(event.getX(index), event.getY(index), 0f)
      postDelayed(penLongPress, longPressTimeout)
    }
  }

  private fun movePointing(event: MotionEvent, index: Int) {
    val press = penPress
    if (press != null &&
      hypot(event.getX(index) - press.x, event.getY(index) - press.y) > touchSlop
    ) {
      removeCallbacks(penLongPress)
      penPress = null
    }
    onPointMove(pointAt("move", event.getX(index), event.getY(index), false, event))
  }

  private fun endPointing(event: MotionEvent, index: Int, isCanceled: Boolean) {
    isPointing = false
    removeCallbacks(penLongPress)
    penPress = null
    // (a long press ends nothing else)
    val phase = if (isCanceled || hasPenLongPressed) "cancel" else "up"
    onPoint(pointAt(phase, event.getX(index), event.getY(index), false, event))
    onPenChange(mapOf("isDown" to false))
  }

  /** in page coordinates */
  private fun pointAt(phase: String, viewX: Float, viewY: Float, isFinger: Boolean, event: MotionEvent?) =
    mapOf(
      "phase" to phase,
      "x" to ((viewX - drawnX) / scale).toDouble(),
      "y" to ((viewY - drawnY) / scale).toDouble(),
      "isFinger" to isFinger,
      "isSideButton" to (event != null &&
        event.buttonState and MotionEvent.BUTTON_STYLUS_PRIMARY != 0)
    )

  /** where the page was when the pen last came down */
  private var inkX = 0f
  private var inkY = 0f
  private var inkScale = 1f

  /**
   * Moves the strokes that Ink still shows along with the page: that can be
   * for half a second after writing, or longer if JavaScript is busy.
   *
   * shortcut: writing again before they are gone puts those older ones back
   * where they were on the screen until then; give each group its own view if
   * that is visible.
   */
  private fun placeInk() {
    val isEmpty = handedOver.isEmpty() && released.isEmpty()
    val zoom = if (isEmpty) 1f else scale / inkScale
    ink.pivotX = 0f
    ink.pivotY = 0f
    ink.scaleX = zoom
    ink.scaleY = zoom
    ink.translationX = if (isEmpty) 0f else drawnX - inkX * zoom
    ink.translationY = if (isEmpty) 0f else drawnY - inkY * zoom
  }

  // --- fingers ---------------------------------------------------------------

  private class Touch(val x: Float, val y: Float, val spread: Float)

  private var pageX = 0f
  private var pageY = 0f
  private var scale = 0f
  // whole pixels, or the cached page would be blurred
  private val drawnX get() = round(pageX)
  private val drawnY get() = round(pageY)
  private var isMoving = false

  /** ids of the touches that scroll and zoom */
  private val touches = LinkedHashSet<Int>()
  /** ids of the touches to ignore until they lift */
  private val ignoredTouches = HashSet<Int>()
  private var lastTouch: Touch? = null
  private var hasZoomed = false
  private var startPosition = floatArrayOf(0f, 0f, 0f)
  /** where one finger came down, while it may be a tap */
  private var tap: Touch? = null
  /** where each finger came down, while they may tap together */
  private val fingerDowns = HashMap<Int, Touch>()
  private var fingersDownTime = 0L
  private var haveFingersMoved = false

  private val longPressTimeout = ViewConfiguration.getLongPressTimeout().toLong()

  /** One finger held still: it neither scrolls nor taps any more. */
  private val fingerLongPress = Runnable {
    val id = touches.singleOrNull() ?: return@Runnable
    val down = fingerDowns[id] ?: return@Runnable
    if (penDown || isPointing || haveFingersMoved) return@Runnable
    tap = null
    touches.clear()
    ignoredTouches += id
    moveTo(startPosition[0], startPosition[1], startPosition[2])
    setMoving(false)
    onPoint(pointAt("longpress", down.x, down.y, true, null))
  }

  private fun cancelFingerLongPress() = removeCallbacks(fingerLongPress)

  private val scroller = OverScroller(context)
  private val velocity = VelocityTracker.obtain()
  private val touchSlop = ViewConfiguration.get(context).scaledTouchSlop

  private fun startTouch(event: MotionEvent, index: Int) {
    val id = event.getPointerId(index)
    if (event.actionMasked == MotionEvent.ACTION_DOWN) {
      touches.clear()
      ignoredTouches.clear()
    }
    if (penDown || isPointing) {
      ignoredTouches += id
      return
    }
    stopFling()
    if (touches.isEmpty()) {
      velocity.clear()
      hasZoomed = false
      startPosition = floatArrayOf(pageX, pageY, scale)
    }
    tap = if (touches.isEmpty()) Touch(event.getX(index), event.getY(index), 0f) else null
    if (touches.isEmpty()) {
      fingerDowns.clear()
      fingersDownTime = SystemClock.uptimeMillis()
      haveFingersMoved = false
    }
    fingerDowns[id] = Touch(event.getX(index), event.getY(index), 0f)
    touches += id
    lastTouch = null
    cancelFingerLongPress()
    if (touches.size == 1) postDelayed(fingerLongPress, longPressTimeout)
  }

  private fun moveTouches(event: MotionEvent) {
    val indices = touches.map { event.findPointerIndex(it) }
    if (indices.isEmpty() || indices.any { it < 0 || isPen(event, it) }) return
    velocity.addMovement(event)
    for (id in touches) {
      val down = fingerDowns[id] ?: continue
      val i = event.findPointerIndex(id)
      if (hypot(event.getX(i) - down.x, event.getY(i) - down.y) > touchSlop) {
        haveFingersMoved = true
        cancelFingerLongPress()
      }
    }

    val centerX = indices.map { event.getX(it) }.average().toFloat()
    val centerY = indices.map { event.getY(it) }.average().toFloat()
    val spread = indices.map { hypot(event.getX(it) - centerX, event.getY(it) - centerY) }
      .average().toFloat()
    val touch = Touch(centerX, centerY, spread)
    val last = lastTouch
    if (last == null) {
      lastTouch = touch
      return
    }
    if (!isMoving) {
      val moved = hypot(centerX - last.x, centerY - last.y)
      if (indices.size == 1 && moved < touchSlop) return
      setMoving(true)
      lastTouch = touch
      return
    }
    lastTouch = touch
    val zoom = if (indices.size > 1 && last.spread > 0) spread / last.spread else 1f
    if (indices.size > 1) hasZoomed = true
    val newScale = limitScale(scale * zoom)
    // the point of the page under the fingers stays there
    moveTo(
      centerX - (last.x - pageX) * newScale / scale,
      centerY - (last.y - pageY) * newScale / scale,
      newScale
    )
  }

  private fun endTouch(id: Int, isCanceled: Boolean) {
    if (ignoredTouches.remove(id) || !touches.remove(id)) return
    cancelFingerLongPress()
    lastTouch = null
    val tapped = tap
    tap = null
    if (mode == POINT && tapped != null && !isCanceled && !isMoving && touches.isEmpty()) {
      onPoint(pointAt("tap", tapped.x, tapped.y, true, null))
    }
    if (isCanceled) haveFingersMoved = true
    if (touches.isEmpty() && !haveFingersMoved && fingerDowns.size in 2..3 &&
      SystemClock.uptimeMillis() - fingersDownTime < FINGER_TAP_MS
    ) {
      onFingerTap(mapOf("fingers" to fingerDowns.size))
    }
    if (isCanceled) {
      // Android took it for a palm
      moveTo(startPosition[0], startPosition[1], startPosition[2])
    }
    if (touches.isNotEmpty() || !isMoving) return
    if (isCanceled || hasZoomed) {
      setMoving(false)
      return
    }
    velocity.computeCurrentVelocity(1000)
    scroller.fling(
      pageX.toInt(), pageY.toInt(),
      velocity.getXVelocity(id).toInt(), velocity.getYVelocity(id).toInt(),
      minX().toInt(), maxX().toInt(), minY().toInt(), maxY().toInt()
    )
    frames.isRecording = true
    postOnAnimation(flingStep)
  }

  private val flingStep = object : Runnable {
    override fun run() {
      if (scroller.computeScrollOffset()) {
        moveTo(scroller.currX.toFloat(), scroller.currY.toFloat(), scale)
        postOnAnimation(this)
      } else {
        stopFling()
        setMoving(false)
      }
    }
  }

  private fun stopFling() {
    removeCallbacks(flingStep)
    scroller.forceFinished(true)
    frames.isRecording = false
  }

  private fun setMoving(value: Boolean) {
    if (isMoving == value) return
    isMoving = value
    sendPosition()
  }

  // pageX and pageY place the point 0, 0, which can be anywhere on the page
  private fun minX() = min(width - (pageLeft + pageWidth) * scale, maxX())

  // a page narrower than the view is centered
  private fun maxX() = max((width - pageWidth * scale) / 2, 0f) - pageLeft * scale

  private fun minY() = min(height - (pageTop + pageHeight) * scale, maxY())

  private fun maxY() = -pageTop * scale

  private fun limitScale(value: Float) =
    value.coerceIn(minScale * density, MAX_ZOOM * density)

  private fun moveTo(newX: Float, newY: Float, newScale: Float) {
    if (width == 0 || height == 0 || newScale == 0f) return
    scale = limitScale(newScale)
    pageX = newX.coerceIn(minX(), maxX())
    pageY = newY.coerceIn(minY(), maxY())
    placeInk()
    sendPosition()
  }

  private fun sendPosition() =
    onViewChange(
      mapOf(
        "x" to drawnX / density,
        "y" to drawnY / density,
        "scale" to scale / density,
        "isMoving" to isMoving
      )
    )

  /** Moves the page to a position in dp, as for zoom buttons; within the limits. */
  fun show(x: Float, y: Float, newScale: Float) = post {
    if (penDown || isPointing) return@post
    stopFling()
    cancelFingerLongPress()
    // fingers on the page stop moving it until they lift
    ignoredTouches += touches
    touches.clear()
    setMoving(false)
    moveTo(x * density, y * density, newScale * density)
  }

  // --- test panel ------------------------------------------------------------

  fun stats(): Map<String, Any> = mapOf<String, Any>(
    "strokes" to penStrokes,
    "canceled" to canceledStrokes,
    "points" to receivedPoints
  ) + frames.stats()

  fun resetStats() {
    penStrokes = 0
    canceledStrokes = 0
    receivedPoints = 0
    frames.reset()
  }

  private companion object {
    const val ERASER_COLOR = 0x40868e96
    const val MAX_ZOOM = 10f
    /** PAGE_WIDTH in JavaScript: the page's width before the canvas grew */
    const val HOME_WIDTH = 1000f
    const val INK = "ink"
    const val POINT = "point"
    const val PAN = "pan"
    const val FINGER_TAP_MS = 400L
  }
}
