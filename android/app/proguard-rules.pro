# Add project specific ProGuard rules here.
# Preserve native WebView @JavascriptInterface bridges under R8 minification.
-keepattributes *Annotation*
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep public class app.sdlabs.calmclock.MainActivity$CalmNativeBridge {
    *;
}
