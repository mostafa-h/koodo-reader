package io.github.mostafah.koodoreader

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import android.provider.DocumentsContract.Document
import android.util.Base64
import java.io.File
import java.io.FileNotFoundException
import java.io.IOException
import java.io.InputStream

/**
 * Reads and writes the library folder the user picked, through Android's
 * storage access framework. Paths are relative to that folder, such as
 * "config/books.db". Not thread safe: LocalFolder calls it from one thread.
 */
class FolderStore(private val context: Context) {
  class Child(val id: String, val name: String, val isDir: Boolean)

  private class Listing(val time: Long, val children: MutableMap<String, Child>)

  private val resolver = context.contentResolver
  private val prefs = context.getSharedPreferences("library_folder", Context.MODE_PRIVATE)
  private val listings = HashMap<String, Listing>()
  private val readers = HashMap<Int, InputStream>()
  private val targets = HashMap<Int, Uri>()

  // Never the number of a file still waiting from an earlier start.
  private var nextToken = (System.currentTimeMillis() / 1000).toInt()

  // Files wait here until they are completely in the folder.
  private val pending = File(context.filesDir, "folder-pending")

  /** The picked folder, or null when there is none or access was taken away. */
  fun root(): Uri? {
    val uri = prefs.getString("tree", null)?.let(Uri::parse) ?: return null
    val isAllowed = resolver.persistedUriPermissions.any {
      it.uri == uri && it.isReadPermission && it.isWritePermission
    }
    return if (isAllowed) uri else null
  }

  fun choose(uri: Uri) {
    val flags =
      Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
    resolver.takePersistableUriPermission(uri, flags)
    val previous = root()
    prefs.edit().putString("tree", uri.toString()).commit()
    if (previous != null && previous != uri) release(previous)
    refresh()
  }

  fun forget() {
    root()?.let(::release)
    prefs.edit().remove("tree").commit()
    refresh()
  }

  private fun release(uri: Uri) {
    try {
      resolver.releasePersistableUriPermission(
        uri,
        Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
      )
    } catch (e: SecurityException) {
      // Already gone.
    }
  }

  /** Other apps may have changed the folder. */
  fun refresh() = listings.clear()

  fun name(): String? {
    val tree = root() ?: return null
    return query(document(tree, rootId(tree)), Document.COLUMN_DISPLAY_NAME)
  }

  fun list(path: String): List<Child> {
    val tree = needRoot()
    val dir = find(tree, path)
    if (dir == null || !dir.isDir) throw FileNotFoundException(path)
    return children(tree, dir.id, 0).values.toList()
  }

  /** "dir", "file", or "" when there is nothing at that path. */
  fun kind(path: String): String {
    val entry = find(needRoot(), path) ?: return ""
    return if (entry.isDir) "dir" else "file"
  }

  fun makeDir(path: String) {
    ensureDir(needRoot(), path)
  }

  fun delete(path: String) {
    val tree = needRoot()
    val entry = find(tree, path) ?: throw FileNotFoundException(path)
    if (entry.id == rootId(tree)) throw IOException("Not deleting the library folder")
    refresh()
    if (!DocumentsContract.deleteDocument(resolver, document(tree, entry.id)))
      throw IOException("Could not delete $path")
  }

  fun openRead(path: String): Int {
    val tree = needRoot()
    var entry = find(tree, path) ?: throw FileNotFoundException(path)
    val stream = try {
      resolver.openInputStream(document(tree, entry.id))
    } catch (e: FileNotFoundException) {
      // Replaced by another app since it was listed.
      refresh()
      entry = find(tree, path) ?: throw e
      resolver.openInputStream(document(tree, entry.id))
    } ?: throw IOException("Could not open $path")
    readers[nextToken] = stream
    return nextToken++
  }

  /** The next part as base64; an empty one means the end. */
  fun readPart(token: Int): String {
    val stream = readers[token] ?: throw IOException("Not open")
    val buffer = ByteArray(PART)
    var size = 0
    while (size < PART) {
      val count = stream.read(buffer, size, PART - size)
      if (count < 0) break
      size += count
    }
    if (size == 0) closeRead(token)
    return Base64.encodeToString(buffer, 0, size, Base64.NO_WRAP)
  }

  fun closeRead(token: Int) {
    readers.remove(token)?.close()
  }

  fun openWrite(): Int {
    pending.mkdirs()
    val token = nextToken++
    dataFile(token).writeBytes(ByteArray(0))
    return token
  }

  fun writePart(token: Int, base64: String) {
    dataFile(token).appendBytes(Base64.decode(base64, Base64.DEFAULT))
  }

  /** Puts the written parts at [path], replacing what is there. */
  fun finishWrite(token: Int, path: String) {
    val tree = needRoot()
    // From here on an interrupted copy is finished by recover().
    val note = noteFile(token)
    val draft = File(pending, "$token.draft")
    draft.writeText("$tree\n$path")
    if (!draft.renameTo(note)) throw IOException("Could not prepare $path")
    try {
      copyIn(tree, path, dataFile(token))
    } finally {
      note.delete()
      dataFile(token).delete()
    }
    // An older copy still waiting for this place must not replace it later.
    pending.listFiles()?.filter { it.extension == "path" && it.readText() == "$tree\n$path" }
      ?.forEach {
        it.delete()
        File(pending, "${it.nameWithoutExtension}.data").delete()
      }
  }

  fun dropWrite(token: Int) {
    dataFile(token).delete()
  }

  /** Remembers a file the user made in Android's save screen. */
  fun addTarget(uri: Uri): Int {
    targets[nextToken] = uri
    return nextToken++
  }

  /** Puts the written parts in that file. */
  fun finishTarget(token: Int, target: Int) {
    val uri = targets[target] ?: throw IOException("No file was chosen")
    val output = resolver.openOutputStream(uri, "wt") ?: throw IOException("Could not write")
    output.use { out -> dataFile(token).inputStream().use { it.copyTo(out) } }
    targets.remove(target)
    dataFile(token).delete()
  }

  /** Removes a chosen file that could not be written. */
  fun dropTarget(target: Int) {
    val uri = targets.remove(target) ?: return
    DocumentsContract.deleteDocument(resolver, uri)
  }

  /** Completes copies that were cut off when the app was closed. */
  fun recover() {
    val files = pending.listFiles() ?: return
    val tree = root()
    for (note in files.filter { it.extension == "path" }.sortedBy { it.lastModified() }) {
      val (uri, path) = note.readText().split("\n", limit = 2)
      val data = File(pending, "${note.nameWithoutExtension}.data")
      if (tree != null && uri == tree.toString() && data.exists()) copyIn(tree, path, data)
    }
    files.forEach { it.delete() }
  }

  private fun dataFile(token: Int) = File(pending, "$token.data")

  private fun noteFile(token: Int) = File(pending, "$token.path")

  private fun copyIn(tree: Uri, path: String, data: File) {
    val name = path.substringAfterLast('/')
    val parent = ensureDir(tree, path.substringBeforeLast('/', ""))
    var entry = childOf(tree, parent.id, name)
    if (entry == null) entry = create(tree, parent.id, name, FILE_TYPE)
    if (entry.isDir) throw IOException("$path is a folder")
    // "wt" empties the file first, so a shorter one leaves no old tail.
    val target = resolver.openOutputStream(document(tree, entry.id), "wt")
      ?: throw IOException("Could not write $path")
    target.use { output -> data.inputStream().use { it.copyTo(output) } }
  }

  private fun needRoot() = root() ?: throw SecurityException("No folder access")

  private fun rootId(tree: Uri) = DocumentsContract.getTreeDocumentId(tree)

  private fun document(tree: Uri, id: String) =
    DocumentsContract.buildDocumentUriUsingTree(tree, id)

  private fun parts(path: String): List<String> {
    val parts = path.split('/').filter { it.isNotEmpty() }
    if (parts.any { it == "." || it == ".." }) throw IOException("Bad path")
    return parts
  }

  private fun find(tree: Uri, path: String): Child? {
    var current = Child(rootId(tree), "", true)
    for (part in parts(path)) {
      if (!current.isDir) return null
      current = childOf(tree, current.id, part) ?: return null
    }
    return current
  }

  private fun ensureDir(tree: Uri, path: String): Child {
    var current = Child(rootId(tree), "", true)
    for (part in parts(path)) {
      current = childOf(tree, current.id, part)
        ?: create(tree, current.id, part, Document.MIME_TYPE_DIR)
      if (!current.isDir) throw IOException("$part is not a folder")
    }
    return current
  }

  private fun childOf(tree: Uri, parentId: String, name: String): Child? =
    children(tree, parentId, KEEP_MS)[name]
      // Not there: look again, unless the list was only just read.
      ?: children(tree, parentId, RECENT_MS)[name]

  private fun create(tree: Uri, parentId: String, name: String, type: String): Child {
    val uri = DocumentsContract.createDocument(resolver, document(tree, parentId), type, name)
      ?: throw IOException("Could not create $name")
    val created = query(uri, Document.COLUMN_DISPLAY_NAME)
    if (created != name) {
      // Android picked another name, such as "books (1).db".
      DocumentsContract.deleteDocument(resolver, uri)
      refresh()
      throw IOException("Could not create $name")
    }
    val child = Child(DocumentsContract.getDocumentId(uri), name, type == Document.MIME_TYPE_DIR)
    listings[parentId]?.children?.put(name, child)
    return child
  }

  private fun children(tree: Uri, parentId: String, maxAge: Long): Map<String, Child> {
    val now = System.nanoTime() / 1_000_000
    listings[parentId]?.let { if (now - it.time < maxAge) return it.children }
    val found = LinkedHashMap<String, Child>()
    val cursor = resolver.query(
      DocumentsContract.buildChildDocumentsUriUsingTree(tree, parentId),
      arrayOf(
        Document.COLUMN_DOCUMENT_ID,
        Document.COLUMN_DISPLAY_NAME,
        Document.COLUMN_MIME_TYPE
      ),
      null, null, null
    ) ?: throw IOException("Could not list the folder")
    cursor.use {
      while (it.moveToNext()) {
        val name = it.getString(1) ?: continue
        found[name] = Child(it.getString(0), name, it.getString(2) == Document.MIME_TYPE_DIR)
      }
    }
    listings[parentId] = Listing(now, found)
    return found
  }

  private fun query(uri: Uri, column: String): String? =
    resolver.query(uri, arrayOf(column), null, null, null)?.use {
      if (it.moveToFirst()) it.getString(0) else null
    }

  companion object {
    // A multiple of 3, so every part is complete base64 of its own.
    const val PART = 768 * 1024
    private const val KEEP_MS = 60_000L
    private const val RECENT_MS = 1_500L

    // Android adds no extension of its own to files of this type.
    const val FILE_TYPE = "application/octet-stream"
  }
}
