package com.dogapp

import android.os.Build
import android.os.Bundle
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.swmansion.rnscreens.fragment.restoration.RNScreensFragmentFactory
import com.zoontek.rnbootsplash.RNBootSplash

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "DogApp"

  override fun onCreate(savedInstanceState: Bundle?) {
    // react-native-screens: restore fragments safely after process death.
    supportFragmentManager.fragmentFactory = RNScreensFragmentFactory()
    // Keeps the native splash on screen until JS calls BootSplash.hide().
    RNBootSplash.init(this, R.style.BootTheme)
    super.onCreate(savedInstanceState)
    preferHighestRefreshRate()
  }

  /**
   * Android runs apps at the display's default mode (often 60 Hz) unless the
   * window asks otherwise. Request the fastest mode at the current resolution
   * (90/120 Hz where available) so scrolling and animations can use it; the
   * system still drops to a lower rate when idle or in battery saver.
   */
  @Suppress("DEPRECATION")
  private fun preferHighestRefreshRate() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return
    val display = (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) display else windowManager.defaultDisplay)
      ?: return
    val current = display.mode
    val best = display.supportedModes
      .filter { it.physicalWidth == current.physicalWidth && it.physicalHeight == current.physicalHeight }
      .maxByOrNull { it.refreshRate } ?: return
    window.attributes = window.attributes.apply { preferredDisplayModeId = best.modeId }
  }

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
