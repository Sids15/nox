package app.nox.widget

import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.util.Base64
import java.io.ByteArrayOutputStream
import kotlin.math.roundToInt
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** The longest side a picture is sent at: enough to read a chat screenshot. */
private const val MAX_SIDE = 2000

/**
 * The app → widget bridge, plus "Share to Nox".
 *
 * Widget: the app hands over a JSON snapshot of what the widget should show (built in JS from the
 * same settings as the desktop widget); it's stored on the device and the widget redraws from it.
 *
 * Share: when text or a link is shared to Nox from another app, the app asks for it with
 * takeSharedText() (on start) or hears "onShare" (when already open) and opens "Add to Nox". A
 * shared picture works the same way through takeSharedImage(), and opens the brain dump to be read.
 * Pictures are shrunk to JPEG here (readImage) before the app sends them to Nox AI.
 * Nothing is sent anywhere from here.
 */
class NoxWidgetModule : Module() {
  /** Shared text that arrived while the app was open, until the app takes it. */
  private var pending: String? = null
  /** A shared picture that arrived while the app was open, until the app takes it. */
  private var pendingImage: Uri? = null

  private fun sharedImage(intent: Intent?): Uri? {
    if (intent == null || intent.action != Intent.ACTION_SEND) return null
    if (intent.type?.startsWith("image/") != true) return null
    return if (Build.VERSION.SDK_INT >= 33) {
      intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
    } else {
      @Suppress("DEPRECATION")
      intent.getParcelableExtra(Intent.EXTRA_STREAM) as? Uri
    }
  }

  /** The picture at [uri], at most MAX_SIDE px on its long side, as JPEG base64; null if unreadable. */
  private fun readImage(uri: Uri): String? {
    val resolver = appContext.reactContext?.contentResolver ?: return null
    return try {
      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
      if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
      var sample = 1
      while (maxOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= MAX_SIDE) sample *= 2
      val decoded = resolver.openInputStream(uri)?.use {
        BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample })
      } ?: return null
      val long = maxOf(decoded.width, decoded.height)
      val bitmap = if (long > MAX_SIDE) {
        val scale = MAX_SIDE.toFloat() / long
        Bitmap.createScaledBitmap(
          decoded,
          (decoded.width * scale).roundToInt().coerceAtLeast(1),
          (decoded.height * scale).roundToInt().coerceAtLeast(1),
          true,
        )
      } else {
        decoded
      }
      val out = ByteArrayOutputStream()
      bitmap.compress(Bitmap.CompressFormat.JPEG, 80, out)
      if (bitmap !== decoded) bitmap.recycle()
      decoded.recycle()
      Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
    } catch (e: Exception) {
      null
    }
  }

  private fun sharedText(intent: Intent?): String? {
    if (intent == null || intent.action != Intent.ACTION_SEND) return null
    if (intent.type?.startsWith("text/") != true) return null
    val text = intent.getStringExtra(Intent.EXTRA_TEXT)?.trim().orEmpty()
    val subject = intent.getStringExtra(Intent.EXTRA_SUBJECT)?.trim().orEmpty()
    val out = if (text.isNotEmpty()) text else subject
    return out.takeIf { it.isNotEmpty() }?.take(4000)
  }

  override fun definition() = ModuleDefinition {
    Name("NoxWidget")

    Events("onShare")

    Function("setSnapshot") { json: String ->
      val context = appContext.reactContext ?: return@Function false
      NoxWidgetProvider.store(context, json)
      NoxWidgetProvider.refreshAll(context)
      true
    }

    Function("clear") {
      val context = appContext.reactContext ?: return@Function false
      NoxWidgetProvider.store(context, null)
      NoxWidgetProvider.refreshAll(context)
      true
    }

    /** What was shared to Nox (the launch intent, or one received since), once; then null. */
    Function("takeSharedText") {
      val waiting = pending
      pending = null
      if (waiting != null) return@Function waiting
      val activity = appContext.currentActivity ?: return@Function null
      val text = sharedText(activity.intent)
      if (text != null) {
        // Taken: don't offer the same share again when the app comes back.
        activity.intent = Intent(Intent.ACTION_MAIN)
      }
      text
    }

    /** What picture was shared to Nox (the launch intent, or one received since), once; then null. */
    AsyncFunction("takeSharedImage") {
      val waiting = pendingImage
      pendingImage = null
      val uri = waiting ?: appContext.currentActivity?.let { activity ->
        sharedImage(activity.intent)?.also { activity.intent = Intent(Intent.ACTION_MAIN) }
      }
      uri?.let { readImage(it) }
    }

    /** A picked picture, shrunk the same way. */
    AsyncFunction("readImage") { uri: String -> readImage(Uri.parse(uri)) }

    OnNewIntent { intent ->
      val image = sharedImage(intent)
      if (image != null) {
        pendingImage = image
        sendEvent("onShare", mapOf("kind" to "image"))
        return@OnNewIntent
      }
      val text = sharedText(intent) ?: return@OnNewIntent
      pending = text
      sendEvent("onShare", mapOf("text" to text))
    }
  }
}
