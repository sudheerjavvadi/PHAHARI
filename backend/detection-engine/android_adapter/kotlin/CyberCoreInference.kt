package com.prahari.cybercore

import java.text.Normalizer
import kotlin.math.exp
import kotlin.math.ln
import kotlin.math.roundToLong
import kotlin.math.sqrt

/**
 * PRAHARI M4 CyberCore — Kotlin Offline Inference Adapter.
 * Mirrors Python `cybercore.ml_inference` and TypeScript `cybercoreInference.ts`.
 */
object CyberCoreInference {

    private val invisibleRegex = Regex("[\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u206F\\uFEFF\\u00AD]")
    private val whitespaceRegex = Regex("\\s+")
    private val wordTokenRegex = Regex("[a-z0-9_<>]{2,}")

    private val urlTokenRegex = Regex("(https?://[^\\s/?#]+(?:/[^\\s?#]*)?)(\\?[^\\s#]*)?(#[^\\s]*)?", RegexOption.IGNORE_CASE)
    private val emailRegex = Regex("\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\b")
    private val upiIdRegex = Regex("\\b[A-Za-z0-9.\\-_]{2,64}@(?:ok[a-z]+|ybl|ibl|axl|paytm|upi|sbi|hdfcbank|icici|kotak|axisbank|apl|fbl)\\b", RegexOption.IGNORE_CASE)
    private val cardLikeRegex = Regex("\\b(?:\\d[ -]?){13,19}\\b")
    private val otpContextRegex = Regex("\\b(otp|one[\\s-]?time[\\s-]?pass(?:word|code)?|verification\\s+code|pin|cvv|mpin)\\s*(?:is|:|-|=)?\\s*([0-9]{4,8})\\b", RegexOption.IGNORE_CASE)
    private val phoneRegex = Regex("(?:(?:\\+|00)\\d{1,3}[\\s.-]?)?(?:\\(?\\d{3,5}\\)?[\\s.-]?){2,3}\\d{3,5}")
    private val secretKvRegex = Regex("\\b(token|auth|session|key|secret|password|passwd|pwd|bearer|code)=([^\\s&;,]+)", RegexOption.IGNORE_CASE)
    private val amountRegex = Regex("(?:rs\\.?|inr|₹|\\$|usd|£|gbp)\\s*\\d[\\d,]*(?:\\.\\d{1,2})?", RegexOption.IGNORE_CASE)
    private val standaloneNumRegex = Regex("(?<!\\d)\\d{4,8}(?!\\d)")

    fun redactForInference(text: String): String {
        if (text.isEmpty()) return ""
        var out = urlTokenRegex.replace(text) { m ->
            val base = m.groupValues[1]
            val query = m.groupValues[2]
            if (query.isNotEmpty()) "$base?<REDACTED_QUERY>" else base
        }
        out = secretKvRegex.replace(out) { m -> "${m.groupValues[1]}=<REDACTED_SECRET>" }
        out = upiIdRegex.replace(out, "<UPI_ID>")
        out = emailRegex.replace(out, "<EMAIL>")
        out = cardLikeRegex.replace(out, "<CARD_NUM>")
        out = otpContextRegex.replace(out) { m -> "${m.groupValues[1]} <OTP_CODE>" }
        out = phoneRegex.replace(out, "<PHONE>")
        out = amountRegex.replace(out, "<AMOUNT>")
        out = standaloneNumRegex.replace(out, "<NUM_CODE>")
        return out
    }

    fun normalizeText(text: String, lowercase: Boolean = true, collapseWhitespace: Boolean = true): String {
        var out = Normalizer.normalize(text, Normalizer.Form.NFKC)
        out = invisibleRegex.replace(out, "")
        if (lowercase) out = out.lowercase()
        if (collapseWhitespace) out = whitespaceRegex.replace(out, " ").trim()
        return out
    }

    fun extractNgrams(
        text: String,
        wordRange: IntRange = 1..2,
        charRange: IntRange = 3..5
    ): List<String> {
        val features = ArrayList<String>()
        val words = wordTokenRegex.findAll(text).map { it.value }.toList()
        for (n in wordRange) {
            for (i in 0..(words.size - n)) {
                features.add("w:" + words.subList(i, i + n).joinToString(" "))
            }
        }
        for (word in text.split(" ")) {
            if (word.isEmpty()) continue
            val padded = " $word "
            for (n in charRange) {
                if (padded.length < n) continue
                for (i in 0..(padded.length - n)) {
                    features.add("c:" + padded.substring(i, i + n))
                }
            }
        }
        return features
    }

    fun validateArtifact(artifact: LinearModelArtifact): Boolean {
        if (artifact.schemaVersion != "1.0.0") return false
        if (artifact.idf.isEmpty() || artifact.idf.size != artifact.weights.size) return false
        if (!artifact.intercept.isFinite() || !artifact.threshold.isFinite() ||
            !artifact.plattA.isFinite() || !artifact.plattB.isFinite()
        ) return false
        return artifact.idf.all { it.isFinite() } && artifact.weights.all { it.isFinite() }
    }

    fun scoreText(artifact: LinearModelArtifact, text: String): MLScoreResult {
        val prepared = if (artifact.privacyRedact) redactForInference(text) else text
        val normed = normalizeText(prepared, artifact.lowercase, artifact.collapseWhitespace)
        val tokens = extractNgrams(
            normed,
            artifact.wordNgramMin..artifact.wordNgramMax,
            artifact.charNgramMin..artifact.charNgramMax
        )

        val counts = HashMap<Int, Int>()
        for (tok in tokens) {
            val idx = artifact.vocabulary[tok] ?: continue
            counts[idx] = (counts[idx] ?: 0) + 1
        }

        val margin: Double = if (counts.isEmpty()) {
            artifact.intercept
        } else {
            val vec = HashMap<Int, Double>(counts.size)
            var sqSum = 0.0
            for ((idx, cnt) in counts) {
                val tf = if (artifact.sublinearTf) 1.0 + ln(cnt.toDouble()) else cnt.toDouble()
                val value = tf * artifact.idf[idx]
                vec[idx] = value
                sqSum += value * value
            }
            val invNorm = if (artifact.norm == "l2" && sqSum > 0.0) 1.0 / sqrt(sqSum) else 1.0
            var dot = 0.0
            for ((idx, value) in vec) {
                dot += (value * invNorm) * artifact.weights[idx]
            }
            dot + artifact.intercept
        }

        val logit = artifact.plattA * margin + artifact.plattB
        val prob = if (logit >= 0.0) {
            1.0 / (1.0 + exp(-logit))
        } else {
            val z = exp(logit)
            z / (1.0 + z)
        }

        return MLScoreResult(
            modelId = artifact.modelId,
            modelVersion = artifact.modelVersion,
            rawMargin = (margin * 1_000_000.0).roundToLong() / 1_000_000.0,
            probability = (prob * 1_000_000.0).roundToLong() / 1_000_000.0,
            predictedPositive = prob >= artifact.threshold
        )
    }
}
