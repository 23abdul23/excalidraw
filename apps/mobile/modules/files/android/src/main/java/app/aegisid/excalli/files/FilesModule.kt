package app.aegisid.excalli.files

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import android.view.DragEvent
import android.view.View
import androidx.core.content.FileProvider
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.IOException

/** FileProvider under its own name, so that it never clashes with another library's. */
class FilesProvider : FileProvider()

private const val OPEN = 7301
private const val CREATE = 7302

/**
 * Files of other apps: the system's file picker and "create document" (with a
 * lasting permission, to save back), the share sheet, the clipboard, files
 * shared to the app and drag and drop.
 */
class FilesModule : Module() {
  private var pending: Promise? = null

  private val context: Context
    get() = appContext.reactContext ?: throw IOException("The app isn't running")

  private fun start(promise: Promise, intent: Intent, code: Int) {
    if (pending != null) {
      promise.reject("ERR_BUSY", "A file is already being chosen", null)
      return
    }
    pending = promise
    appContext.throwingActivity.startActivityForResult(intent, code)
  }

  private fun getName(uri: Uri): String {
    try {
      context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
        if (it.moveToFirst() && !it.isNull(0)) {
          return it.getString(0)
        }
      }
    } catch (_: Exception) {
      // (some apps share files without a name)
    }
    return uri.lastPathSegment?.substringAfterLast('/') ?: ""
  }

  private fun read(uri: Uri): ByteArray =
    context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
      ?: throw IOException("Can't read $uri")

  /** a file of the app's cache that other apps may read once granted */
  private fun toShared(name: String, bytes: ByteArray): Uri {
    val folder = File(context.cacheDir, "shared")
    folder.deleteRecursively()
    folder.mkdirs()
    // (only the name's last part, so that it stays in the folder)
    val file = File(folder, File(name).name.ifEmpty { "file" })
    file.writeBytes(bytes)
    return FileProvider.getUriForFile(context, "${context.packageName}.excalli.files", file)
  }

  /** the file of a share to the app, or null */
  private fun getSharedUri(intent: Intent?): String? {
    if (intent?.action != Intent.ACTION_SEND) {
      return null
    }
    @Suppress("DEPRECATION")
    val uri = intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM) ?: return null
    // (once only, also if the activity is made again)
    intent.action = Intent.ACTION_MAIN
    return uri.toString()
  }

  /** Copies the dropped files to the cache, where JavaScript reads them. */
  private fun onDrop(activity: Activity, view: View, event: DragEvent): Boolean {
    val clip = event.clipData ?: return false
    val permissions = activity.requestDragAndDropPermissions(event)
    val density = view.resources.displayMetrics.density
    val x = event.x / density
    val y = event.y / density
    val items = (0 until clip.itemCount).map { clip.getItemAt(it) }
    val resolver = context.contentResolver
    Thread {
      val folder = File(context.cacheDir, "dropped")
      folder.deleteRecursively()
      folder.mkdirs()
      val dropped = items.mapIndexedNotNull { i, item ->
        try {
          val uri = item.uri
          if (uri != null) {
            val file = File(folder, "$i")
            file.writeBytes(read(uri))
            mapOf("uri" to Uri.fromFile(file).toString(), "mimeType" to (resolver.getType(uri) ?: ""), "name" to getName(uri))
          } else {
            item.text?.let { mapOf("text" to it.toString()) }
          }
        } catch (_: Exception) {
          null
        }
      }
      permissions?.release()
      sendEvent("onDrop", mapOf("x" to x, "y" to y, "items" to dropped))
    }.start()
    return true
  }

  override fun definition() = ModuleDefinition {
    Name("Files")
    Events("onShared", "onDrop")

    /** a document from the system's file picker: {uri, name}, or null */
    AsyncFunction("open") { mimeTypes: List<String>, promise: Promise ->
      start(
        promise,
        Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
          addCategory(Intent.CATEGORY_OPENABLE)
          type = "*/*"
          putExtra(Intent.EXTRA_MIME_TYPES, mimeTypes.toTypedArray())
        },
        OPEN
      )
    }

    /** a new document where the user chooses: {uri, name}, or null */
    AsyncFunction("create") { name: String, mimeType: String, promise: Promise ->
      start(
        promise,
        Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
          addCategory(Intent.CATEGORY_OPENABLE)
          type = mimeType
          putExtra(Intent.EXTRA_TITLE, name)
        },
        CREATE
      )
    }

    OnActivityResult { _, (requestCode, resultCode, data) ->
      if (requestCode != OPEN && requestCode != CREATE) {
        return@OnActivityResult
      }
      val promise = pending ?: return@OnActivityResult
      pending = null
      val uri = data?.data
      if (resultCode != Activity.RESULT_OK || data == null || uri == null) {
        promise.resolve(null)
        return@OnActivityResult
      }
      // kept after a restart too, to save back to it
      val flags = data.flags and (Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
      try {
        context.contentResolver.takePersistableUriPermission(uri, flags)
      } catch (_: SecurityException) {
        // (a provider that grants it only for now)
      }
      promise.resolve(mapOf("uri" to uri.toString(), "name" to getName(uri)))
    }

    AsyncFunction("read") { uri: String -> read(Uri.parse(uri)) }

    AsyncFunction("readText") { uri: String -> String(read(Uri.parse(uri)), Charsets.UTF_8) }

    AsyncFunction("getName") { uri: String -> getName(Uri.parse(uri)) }

    /** Replaces the file's content ("wt": a longer old content is cut off). */
    AsyncFunction("write") { uri: String, bytes: ByteArray ->
      val stream = context.contentResolver.openOutputStream(Uri.parse(uri), "wt")
        ?: throw IOException("Can't write $uri")
      stream.use { it.write(bytes) }
    }

    AsyncFunction("share") { name: String, mimeType: String, bytes: ByteArray ->
      val uri = toShared(name, bytes)
      val intent = Intent(Intent.ACTION_SEND).apply {
        type = mimeType
        putExtra(Intent.EXTRA_STREAM, uri)
        clipData = ClipData.newRawUri(name, uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      appContext.throwingActivity.startActivity(Intent.createChooser(intent, null))
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("copyFile") { name: String, bytes: ByteArray ->
      val uri = toShared(name, bytes)
      val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
      clipboard.setPrimaryClip(ClipData.newUri(context.contentResolver, name, uri))
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("copyText") { text: String ->
      val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
      clipboard.setPrimaryClip(ClipData.newPlainText("", text))
    }.runOnQueue(Queues.MAIN)

    /** the clipboard's first item: {text}, {mimeType, bytes}, or null */
    AsyncFunction("paste") {
      val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
      val item = clipboard.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)
      val uri = item?.uri
      when {
        uri != null -> mapOf("mimeType" to (context.contentResolver.getType(uri) ?: ""), "bytes" to read(uri))
        item?.text != null -> mapOf("text" to item.text.toString())
        else -> null
      }
    }

    /** the file shared to the app when it started, once; or null */
    AsyncFunction("getShared") { getSharedUri(appContext.currentActivity?.intent) }

    OnNewIntent { intent ->
      getSharedUri(intent)?.let { sendEvent("onShared", mapOf("uri" to it)) }
    }

    /** Sends "onDrop" for what other apps drop on the app (split screen). */
    AsyncFunction("watchDrops") {
      val activity = appContext.throwingActivity
      val view = activity.findViewById<View>(android.R.id.content)
      view.setOnDragListener { _, event ->
        when (event.action) {
          DragEvent.ACTION_DRAG_STARTED -> true
          DragEvent.ACTION_DROP -> onDrop(activity, view, event)
          else -> true
        }
      }
    }.runOnQueue(Queues.MAIN)
  }
}
