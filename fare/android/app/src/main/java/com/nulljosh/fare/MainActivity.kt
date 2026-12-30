package com.nulljosh.fare

import android.annotation.SuppressLint
import android.app.Activity
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.webkit.CookieManager
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

private const val HOME = "https://www.compasscard.ca/ManageCards"

class MainActivity : Activity() {
    private lateinit var web: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val prefs = getPreferences(MODE_PRIVATE)
        val banner = TextView(this).apply {
            gravity = Gravity.CENTER
            textSize = 40f
            typeface = Typeface.DEFAULT_BOLD
            fontFeatureSettings = "tnum"
            setTextColor(Color.WHITE)
            setPadding(0, 48, 0, 48)
            background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(0xff005daa.toInt(), 0xff005daa.toInt()))
        }

        fun show(value: String) {
            val amount = value.toDoubleOrNull()
            banner.text = when {
                amount == null -> "Sign in to see your balance"
                value.startsWith("-") -> "-$" + value.drop(1)
                else -> "$$value"
            }
            val start = if (amount != null && amount < 5) 0xffb85400.toInt() else 0xff005daa.toInt()
            banner.background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(start, start))
            if (amount != null && amount < 5) banner.append(" · under $5")
        }
        show(prefs.getString("balance", "")!!)

        val script = assets.open("balance.js").bufferedReader().readText()
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView, url: String) {
                    CookieManager.getInstance().flush()
                    if (Uri.parse(url).host != "www.compasscard.ca") return
                    view.evaluateJavascript("($script\n)(document.body.innerText)") { result ->
                        val value = result.trim('"')
                        if (value.toDoubleOrNull() != null) {
                            prefs.edit().putString("balance", value).apply()
                            show(value)
                        }
                    }
                }
            }
        }

        // `--ez fixture true` on a debug build: the balance path on a local page, for screenshots.
        val debuggable = applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE != 0
        if (debuggable && intent.getBooleanExtra("fixture", false)) {
            web.loadDataWithBaseURL(HOME, "<meta name=viewport content='width=device-width'><h2>Stored Value</h2><p>$12.40</p>", "text/html", "utf-8", HOME)
        } else {
            web.loadUrl(HOME)
        }

        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.WHITE)
            fitsSystemWindows = true
            addView(banner, LinearLayout.LayoutParams(MATCH_PARENT, -2))
            addView(android.view.View(context).apply { setBackgroundColor(0xfffcf042.toInt()) },
                LinearLayout.LayoutParams(MATCH_PARENT, (6 * resources.displayMetrics.density).toInt()))
            addView(Button(context).apply {
                text = "Add value"
                isAllCaps = false
                setTextColor(Color.WHITE)
                background = GradientDrawable().apply { setColor(0xff005daa.toInt()) }
                minHeight = (48 * resources.displayMetrics.density).toInt()
                typeface = Typeface.DEFAULT_BOLD
                setOnClickListener { web.evaluateJavascript("document.querySelector('[id$=btnAddValue]')?.click()", null) }
            }, LinearLayout.LayoutParams(MATCH_PARENT, -2))
            addView(web, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
        })
    }

    @Deprecated("Back walks the site first")
    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack() else super.onBackPressed()
    }
}
