package io.github.mostafah.koodoreader

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.DocumentsContract
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.annotation.Keep
import java.io.FileNotFoundException
import java.util.UUID
import java.util.concurrent.Executors
import org.json.JSONArray
import org.json.JSONObject

/**
 * Lets the page keep its library in a folder of the phone. The webview offers
 * showDirectoryPicker() but leaves the picking to the app, and forgets the
 * folder afterwards. Downloads are left to the app too, so backups and exports
 * are saved from here. The page's side is src/utils/mobile/nativeFolder.ts.
 */
@Keep
class LocalFolder(private val activity: MainActivity, private val page: WebView) {
  private val store = FolderStore(activity.applicationContext)
  private val worker = Executors.newSingleThreadExecutor()

  // Frames inside the page, such as a book's, see this object too. Answers
  // and this key only reach the page itself, and calls without it do nothing.
  private val key = UUID.randomUUID().toString()

  init {
    worker.execute {
      try {
        store.recover()
      } catch (e: Exception) {
        // The folder is out of reach now; the next start tries again.
      }
    }
  }

  fun refresh() = worker.execute { store.refresh() }

  fun close() = worker.shutdown()

  @JavascriptInterface
  fun connect() = send("window.__EBUCK_FOLDER_KEY__ && window.__EBUCK_FOLDER_KEY__('$key')")

  @JavascriptInterface
  fun call(callKey: String, id: Int, method: String, args: String) {
    if (callKey != key) return
    if (method == "pick") {
      activity.runOnUiThread { pick(id) }
      return
    }
    if (method == "pickTarget") {
      val name = JSONArray(args).getString(0)
      activity.runOnUiThread { pickTarget(id, name) }
      return
    }
    worker.execute { answer(id) { run(method, JSONArray(args)) } }
  }

  private fun run(method: String, args: JSONArray): Any? = when (method) {
    "name" -> store.name()
    "forget" -> store.forget().let { null }
    "kind" -> store.kind(args.getString(0))
    "makeDir" -> store.makeDir(args.getString(0)).let { null }
    "delete" -> store.delete(args.getString(0)).let { null }
    "list" -> JSONArray(
      store.list(args.getString(0)).map {
        JSONObject().put("name", it.name).put("isDir", it.isDir)
      }
    )
    "openRead" -> store.openRead(args.getString(0))
    "readPart" -> store.readPart(args.getInt(0))
    "closeRead" -> store.closeRead(args.getInt(0)).let { null }
    "openWrite" -> store.openWrite()
    "writePart" -> store.writePart(args.getInt(0), args.getString(1)).let { null }
    "finishWrite" -> store.finishWrite(args.getInt(0), args.getString(1)).let { null }
    "dropWrite" -> store.dropWrite(args.getInt(0)).let { null }
    "finishTarget" -> store.finishTarget(args.getInt(0), args.getInt(1)).let { null }
    "dropTarget" -> store.dropTarget(args.getInt(0)).let { null }
    else -> throw IllegalArgumentException(method)
  }

  private fun pick(id: Int) {
    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
      .putExtra(Intent.EXTRA_LOCAL_ONLY, true)
      .addFlags(
        Intent.FLAG_GRANT_READ_URI_PERMISSION or
          Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
          Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION or
          Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
      )
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      intent.putExtra(
        DocumentsContract.EXTRA_INITIAL_URI,
        DocumentsContract.buildDocumentUri(
          "com.android.externalstorage.documents",
          "primary:Documents"
        )
      )
    }
    launch(id, intent) { uri ->
      store.choose(uri)
      store.name() ?: ""
    }
  }

  private fun pickTarget(id: Int, name: String) {
    val intent = Intent(Intent.ACTION_CREATE_DOCUMENT)
      .addCategory(Intent.CATEGORY_OPENABLE)
      .setType(FolderStore.FILE_TYPE)
      .putExtra(Intent.EXTRA_TITLE, name)
    launch(id, intent, store::addTarget)
  }

  /** Answers with null when the user goes back without choosing. */
  private fun launch(id: Int, intent: Intent, onChosen: (Uri) -> Any) {
    try {
      activity.launchActivityForResult(intent) { result ->
        val uri = if (result?.resultCode == Activity.RESULT_OK) result.data?.data else null
        worker.execute { answer(id) { uri?.let(onChosen) } }
      }
    } catch (e: ActivityNotFoundException) {
      worker.execute { answer(id) { throw e } }
    }
  }

  private fun answer(id: Int, work: () -> Any?) {
    val reply = try {
      JSONObject().put("value", work() ?: JSONObject.NULL)
    } catch (e: Exception) {
      val name = when (e) {
        is FileNotFoundException -> "NotFoundError"
        is SecurityException -> "NotAllowedError"
        else -> "OperationError"
      }
      JSONObject().put("error", name).put("message", e.message ?: e.toString())
    }
    send("window.__EBUCK_FOLDER_REPLY__ && window.__EBUCK_FOLDER_REPLY__($id, $reply)")
  }

  private fun send(script: String) = activity.runOnUiThread {
    page.evaluateJavascript(script, null)
  }
}
