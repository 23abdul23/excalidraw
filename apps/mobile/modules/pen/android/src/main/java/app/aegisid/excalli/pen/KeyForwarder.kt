package app.aegisid.excalli.pen

import android.view.ActionMode
import android.view.KeyEvent
import android.view.KeyboardShortcutGroup
import android.view.Menu
import android.view.SearchEvent
import android.view.Window

/**
 * V12: hears the keys of a hardware keyboard before the window handles them
 * as usual (nothing is taken away: text fields still get every key).
 */
class KeyForwarder(
  val base: Window.Callback,
  private val onKey: (KeyEvent) -> Unit
) : Window.Callback by base {
  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (event.action == KeyEvent.ACTION_DOWN) {
      onKey(event)
    }
    return base.dispatchKeyEvent(event)
  }

  // (Java's default methods are not delegated by `by base`)
  override fun onSearchRequested(searchEvent: SearchEvent?) =
    base.onSearchRequested(searchEvent)

  override fun onWindowStartingActionMode(callback: ActionMode.Callback?, type: Int) =
    base.onWindowStartingActionMode(callback, type)

  override fun onProvideKeyboardShortcuts(
    data: MutableList<KeyboardShortcutGroup>?,
    menu: Menu?,
    deviceId: Int
  ) = base.onProvideKeyboardShortcuts(data, menu, deviceId)

  override fun onPointerCaptureChanged(hasCapture: Boolean) =
    base.onPointerCaptureChanged(hasCapture)
}
