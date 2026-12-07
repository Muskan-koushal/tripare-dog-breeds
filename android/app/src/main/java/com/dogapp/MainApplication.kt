@file:Suppress("DEPRECATION")

package com.dogapp

import android.app.Application
import com.facebook.cache.disk.DiskCacheConfig
import com.facebook.common.internal.Supplier
import com.facebook.imagepipeline.cache.MemoryCacheParams
import com.facebook.imagepipeline.core.DefaultExecutorSupplier
import com.facebook.imagepipeline.core.DownsampleMode
import com.facebook.imagepipeline.core.ImagePipelineConfig
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.bridge.BridgeReactContext
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.facebook.react.modules.fresco.FrescoModule
import com.facebook.react.shell.MainPackageConfig

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this, MainPackageConfig(imagePipelineConfig())).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
        },
    )
  }

  /**
   * Image cache limits (see docs/DECISIONS.md, "Image caching").
   *  - Decoded bitmaps in memory: capped at 24 MB / 96 entries (Fresco's
   *    default is a quarter of the heap), roughly three screens of cards.
   *    Cards scrolled back into view re-decode from disk in a few ms. This
   *    keeps the app inside its memory budget after scrolling all 283 breeds.
   *  - Encoded (compressed) bytes in memory: capped at 4 MB.
   *  - Decode-time downsampling for every image: a 1200px file shown in a
   *    490px card is decoded straight to ~600px on a background thread
   *    instead of as a 4 MB bitmap re-uploaded to the GPU on every scroll.
   *    JS asks for 1.5x the view size (resizeMultiplier), which keeps the
   *    decoded bitmap at or above the screen's pixel count: sharp, never soft.
   *  - Two decode threads: enough to keep up with a fast fling, while leaving
   *    cores free for the UI and render threads so scrolling never stalls.
   *  - Encoded files on disk: capped at 120 MB, evicted least-recently-used,
   *    shrinking to 60/20 MB when the device is low on storage. Enough for
   *    every list thumbnail and card image plus recently viewed photos.
   */
  private fun imagePipelineConfig(): ImagePipelineConfig {
    val mb = 1024 * 1024
    val bitmapCache = MemoryCacheParams(
      24 * mb, // max total size of cached bitmaps
      96, // max number of cached bitmaps
      6 * mb, // eviction queue size
      24, // eviction queue entries
      8 * mb, // max single bitmap
    )
    val encodedCache = MemoryCacheParams(4 * mb, 64, 2 * mb, 16, 1 * mb)
    val diskCache = DiskCacheConfig.newBuilder(this)
      .setBaseDirectoryPath(cacheDir)
      .setBaseDirectoryName("breed_images")
      .setMaxCacheSize(120L * mb)
      .setMaxCacheSizeOnLowDiskSpace(60L * mb)
      .setMaxCacheSizeOnVeryLowDiskSpace(20L * mb)
      .build()
    // RN's defaults (OkHttp fetcher, cookies, downsampling) plus our limits.
    // The builder only reads `applicationContext` from the context it is given.
    return FrescoModule.getDefaultConfigBuilder(BridgeReactContext(this))
      .setBitmapMemoryCacheParamsSupplier(Supplier { bitmapCache })
      .setEncodedMemoryCacheParamsSupplier(Supplier { encodedCache })
      .setDownsampleMode(DownsampleMode.ALWAYS)
      .setExecutorSupplier(DefaultExecutorSupplier(2))
      .setMainDiskCacheConfig(diskCache)
      .build()
  }

  override fun onCreate() {
    super.onCreate()
    loadReactNative(this)
  }
}
