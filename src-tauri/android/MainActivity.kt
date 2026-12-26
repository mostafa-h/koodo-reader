package io.github.mostafah.koodoreader

import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.annotation.Keep
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

/**
 * Android draws apps under the status bar and the navigation buttons. This
 * tells the page how tall those bars are, so it can keep its own controls
 * clear of them (src/utils/mobile/systemBars.ts), and lets the page pick bar
 * icons that stay readable on its colours.
 *
 * scripts/setup-android.mjs copies the files of this folder into the generated
 * project, this one over its MainActivity.
 */
class MainActivity : TauriActivity() {
  private var page: WebView? = null
  private var folder: LocalFolder? = null
  @Volatile private var topInset = 0f
  @Volatile private var bottomInset = 0f

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      // No grey strip behind the navigation buttons.
      window.isNavigationBarContrastEnforced = false
    }
    @Suppress("DEPRECATION")
    window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)

    val content = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val bars = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
      )
      val keyboard = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
      val isTyping = keyboard > bars.bottom
      // The page ends above the keyboard, and beside a camera or side buttons.
      view.setPadding(bars.left, 0, bars.right, if (isTyping) keyboard else 0)
      val density = resources.displayMetrics.density
      topInset = bars.top / density
      bottomInset = if (isTyping) 0f else bars.bottom / density
      page?.evaluateJavascript(
        "window.__EBUCK_SET_INSETS__ && window.__EBUCK_SET_INSETS__($topInset, $bottomInset)",
        null
      )
      WindowInsetsCompat.CONSUMED
    }
    ViewCompat.requestApplyInsets(content)
  }

  override fun onWebViewCreate(webView: WebView) {
    page = webView
    webView.addJavascriptInterface(SystemBars(), "EbuckSystemBars")
    folder?.close()
    folder = LocalFolder(this, webView).also {
      webView.addJavascriptInterface(it, "EbuckFolder")
    }
  }

  override fun onResume() {
    super.onResume()
    folder?.refresh()
  }

  @Keep
  inner class SystemBars {
    @JavascriptInterface
    fun top(): Float = topInset

    @JavascriptInterface
    fun bottom(): Float = bottomInset

    /** Keeps the screen on while a book is read (src/utils/mobile/keepAwake.ts). */
    @JavascriptInterface
    fun keepScreenOn(isOn: Boolean) {
      runOnUiThread {
        val flag = WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
        if (isOn) window.addFlags(flag) else window.clearFlags(flag)
      }
    }

    /** [color] is "#rrggbb"; dark icons go on light colours. */
    @JavascriptInterface
    fun setColor(color: String, isDark: Boolean) {
      val parsed = try {
        Color.parseColor(color)
      } catch (e: IllegalArgumentException) {
        return
      }
      runOnUiThread {
        findViewById<View>(android.R.id.content).setBackgroundColor(parsed)
        val bars = WindowCompat.getInsetsController(window, window.decorView)
        bars.isAppearanceLightStatusBars = !isDark
        bars.isAppearanceLightNavigationBars = !isDark
      }
    }
  }
}
