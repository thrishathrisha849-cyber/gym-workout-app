# Capacitor & WebView ProGuard / R8 keep rules for release builds
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.getcapacitor.** { *; }
-keep interface com.getcapacitor.** { *; }
-keep class com.ironlog.workout.** { *; }
-dontwarn com.google.errorprone.annotations.**
