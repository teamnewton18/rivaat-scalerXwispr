package com.rivaat.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayList;
import java.util.Locale;
import java.util.regex.Pattern;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private static final int REQ_RECORD_AUDIO = 4102;
    private static final Pattern SAFE_BCP47_PATTERN = Pattern.compile("^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,4})?$");
    private SpeechRecognizer speechRecognizer;
    private TextToSpeech textToSpeech;
    private boolean textToSpeechReady = false;
    private String pendingVoiceLang = null;

    private final ActivityResultLauncher<Intent> voiceFallbackLauncher =
        registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
            if (result.getResultCode() == RESULT_OK && result.getData() != null) {
                ArrayList<String> matches =
                    result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                if (matches != null && !matches.isEmpty()) {
                    emitVoiceResult(matches.get(0), true);
                    return;
                }
            }
            emitVoiceError("Voice capture cancelled or no speech heard.");
        });

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            WebSettings settings = webView.getSettings();
            settings.setAllowFileAccessFromFileURLs(false);
            settings.setAllowUniversalAccessFromFileURLs(false);
            settings.setGeolocationEnabled(false);
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            webView.addJavascriptInterface(new RivaatJsBridge(), "RivaatAndroid");
        }

        this.textToSpeech = new TextToSpeech(this, status -> {
            textToSpeechReady = (status == TextToSpeech.SUCCESS);
        });

        forwardDeepLinkQuery(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        forwardDeepLinkQuery(intent);
    }

    @Override
    public void onRequestPermissionsResult(
        int requestCode,
        @NonNull String[] permissions,
        @NonNull int[] grantResults
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_RECORD_AUDIO) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                String lang = pendingVoiceLang != null ? pendingVoiceLang : "en-IN";
                pendingVoiceLang = null;
                beginNativeSpeechRecognition(lang);
            } else {
                pendingVoiceLang = null;
                emitVoiceError("Microphone permission is needed for voice commands.");
            }
        }
    }

    @Override
    public void onDestroy() {
        if (speechRecognizer != null) {
            speechRecognizer.destroy();
            speechRecognizer = null;
        }
        if (textToSpeech != null) {
            textToSpeech.stop();
            textToSpeech.shutdown();
            textToSpeech = null;
        }
        super.onDestroy();
    }

    private void forwardDeepLinkQuery(Intent intent) {
        if (intent == null || this.bridge == null || this.bridge.getWebView() == null) return;
        Uri data = intent.getData();
        if (data == null) return;

        String scheme = data.getScheme();
        if ("https".equalsIgnoreCase(scheme)) {
            if (!"rivaat.vercel.app".equalsIgnoreCase(data.getHost())) return;
        } else if (!"rivaat".equalsIgnoreCase(scheme)) {
            return;
        }

        String query = data.getEncodedQuery();
        if (query == null || query.isEmpty() || query.length() > 2048) return;
        int hashIndex = query.indexOf('#');
        if (hashIndex >= 0) {
            query = query.substring(0, hashIndex);
        }
        if (query.isEmpty()) return;

        final String targetUrl = "https://localhost/?" + query;
        this.bridge.getWebView().post(() -> this.bridge.getWebView().loadUrl(targetUrl));
    }

    private boolean isTrustedWebViewOrigin(WebView webView) {
        if (webView == null) return false;
        String currentUrl = webView.getUrl();
        if (currentUrl == null) return false;
        Uri uri = Uri.parse(currentUrl);
        return "https".equalsIgnoreCase(uri.getScheme()) && "localhost".equalsIgnoreCase(uri.getHost());
    }

    private void beginNativeSpeechRecognition(String langTag) {
        runOnUiThread(() -> {
            String resolvedLang = (langTag == null || langTag.isEmpty()) ? "en-IN" : langTag;

            if (!SpeechRecognizer.isRecognitionAvailable(this)) {
                Intent fallbackIntent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                fallbackIntent.putExtra(
                    RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                    RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
                );
                fallbackIntent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, resolvedLang);
                fallbackIntent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak a Rivaat command");
                try {
                    voiceFallbackLauncher.launch(fallbackIntent);
                } catch (Exception ex) {
                    emitVoiceError("Speech recognition service unavailable on this device.");
                }
                return;
            }

            if (speechRecognizer != null) {
                speechRecognizer.destroy();
                speechRecognizer = null;
            }

            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
            speechRecognizer.setRecognitionListener(new RecognitionListener() {
                @Override
                public void onReadyForSpeech(Bundle params) {}

                @Override
                public void onBeginningOfSpeech() {}

                @Override
                public void onRmsChanged(float rmsdB) {}

                @Override
                public void onBufferReceived(byte[] buffer) {}

                @Override
                public void onEndOfSpeech() {}

                @Override
                public void onError(int error) {
                    String msg = "Could not capture voice (" + error + "). Please try again.";
                    if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                        msg = "No speech heard. Tap the mic and speak clearly.";
                    } else if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                        msg = "Microphone permission is needed for voice commands.";
                    }
                    emitVoiceError(msg);
                }

                @Override
                public void onResults(Bundle results) {
                    ArrayList<String> matches =
                        results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (matches != null && !matches.isEmpty()) {
                        emitVoiceResult(matches.get(0), true);
                    } else {
                        emitVoiceError("No matching command heard.");
                    }
                }

                @Override
                public void onPartialResults(Bundle partialResults) {
                    ArrayList<String> partial =
                        partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (partial != null && !partial.isEmpty()) {
                        emitVoiceResult(partial.get(0), false);
                    }
                }

                @Override
                public void onEvent(int eventType, Bundle params) {}
            });

            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(
                RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
            );
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, resolvedLang);
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            speechRecognizer.startListening(intent);
        });
    }

    private void emitVoiceResult(String transcript, boolean isFinal) {
        if (bridge == null || bridge.getWebView() == null) return;
        String js = "window.__onRivaatVoiceNativeResult && window.__onRivaatVoiceNativeResult("
            + JSONObject.quote(transcript != null ? transcript : "")
            + ", "
            + (isFinal ? "true" : "false")
            + ");";
        bridge.getWebView().post(() -> bridge.getWebView().evaluateJavascript(js, null));
    }

    private void emitVoiceError(String message) {
        if (bridge == null || bridge.getWebView() == null) return;
        String js = "window.__onRivaatVoiceNativeError && window.__onRivaatVoiceNativeError("
            + JSONObject.quote(message != null ? message : "Voice input error")
            + ");";
        bridge.getWebView().post(() -> bridge.getWebView().evaluateJavascript(js, null));
    }

    public class RivaatJsBridge {
        @JavascriptInterface
        public void printPage() {
            runOnUiThread(() -> {
                if (bridge == null || bridge.getWebView() == null) return;
                WebView webView = bridge.getWebView();
                if (!isTrustedWebViewOrigin(webView)) return;
                PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                if (printManager == null) return;
                String jobName = "Rivaat_Invoice";
                printManager.print(
                    jobName,
                    webView.createPrintDocumentAdapter(jobName),
                    new PrintAttributes.Builder().build()
                );
            });
        }

        @JavascriptInterface
        public void startVoiceRecognition(String langTag) {
            final String safeLang = (langTag != null && SAFE_BCP47_PATTERN.matcher(langTag).matches())
                ? langTag
                : "en-IN";
            runOnUiThread(() -> {
                if (bridge == null || !isTrustedWebViewOrigin(bridge.getWebView())) return;
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                    != PackageManager.PERMISSION_GRANTED) {
                    pendingVoiceLang = safeLang;
                    ActivityCompat.requestPermissions(
                        MainActivity.this,
                        new String[]{Manifest.permission.RECORD_AUDIO},
                        REQ_RECORD_AUDIO
                    );
                    return;
                }
                beginNativeSpeechRecognition(safeLang);
            });
        }

        @JavascriptInterface
        public void stopVoiceRecognition() {
            runOnUiThread(() -> {
                if (bridge == null || !isTrustedWebViewOrigin(bridge.getWebView())) return;
                if (speechRecognizer != null) {
                    try {
                        speechRecognizer.stopListening();
                    } catch (Exception ignored) {
                        // ignore stop race
                    }
                }
            });
        }

        @JavascriptInterface
        public void speak(String text, String langTag) {
            runOnUiThread(() -> {
                if (bridge == null || !isTrustedWebViewOrigin(bridge.getWebView())) return;
                if (!textToSpeechReady || textToSpeech == null || text == null || text.isEmpty()) return;
                String clampedText = text.length() > 400 ? text.substring(0, 400) : text;
                String safeLang = (langTag != null && SAFE_BCP47_PATTERN.matcher(langTag).matches())
                    ? langTag
                    : "en-IN";
                try {
                    textToSpeech.setLanguage(Locale.forLanguageTag(safeLang));
                    textToSpeech.speak(clampedText, TextToSpeech.QUEUE_FLUSH, null, "rivaat-voice");
                } catch (Exception ignored) {
                    // ignore TTS failure
                }
            });
        }
    }
}
