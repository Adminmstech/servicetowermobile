package com.trademate

import android.content.ActivityNotFoundException
import android.content.Intent
import android.provider.CalendarContract
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

/**
 * Opens the phone's calendar app on a pre-filled "new event" screen. The user reviews and saves it,
 * so no calendar permission is needed.
 */
class CalendarModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  override fun getName() = NAME

  @ReactMethod
  fun addEvent(title: String, startMs: Double, endMs: Double, location: String?, promise: Promise) {
    val intent =
      Intent(Intent.ACTION_INSERT)
        .setData(CalendarContract.Events.CONTENT_URI)
        .putExtra(CalendarContract.Events.TITLE, title)
        .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, startMs.toLong())
        .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, endMs.toLong())
        .apply { if (!location.isNullOrBlank()) putExtra(CalendarContract.Events.EVENT_LOCATION, location) }
    try {
      val activity = ctx.currentActivity
      if (activity != null) activity.startActivity(intent)
      else ctx.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      promise.resolve(true)
    } catch (e: ActivityNotFoundException) {
      promise.reject("NO_CALENDAR_APP", "No calendar app is installed", e)
    }
  }

  companion object {
    const val NAME = "TMCalendar"
  }
}

class CalendarPackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
    if (name == CalendarModule.NAME) CalendarModule(reactContext) else null

  override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
    mapOf(
      CalendarModule.NAME to
        ReactModuleInfo(CalendarModule.NAME, CalendarModule::class.java.name, false, false, false, false),
    )
  }
}
