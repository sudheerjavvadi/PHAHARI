package com.prahari.cybercore

data class LinearModelArtifact(
    val schemaVersion: String,
    val modelId: String,
    val modelVersion: String,
    val task: String,
    val lowercase: Boolean,
    val collapseWhitespace: Boolean,
    val privacyRedact: Boolean,
    val wordNgramMin: Int,
    val wordNgramMax: Int,
    val charNgramMin: Int,
    val charNgramMax: Int,
    val sublinearTf: Boolean,
    val norm: String,
    val vocabulary: Map<String, Int>,
    val idf: DoubleArray,
    val weights: DoubleArray,
    val intercept: Double,
    val threshold: Double,
    val plattA: Double,
    val plattB: Double
)

data class MLScoreResult(
    val modelId: String,
    val modelVersion: String,
    val rawMargin: Double,
    val probability: Double,
    val predictedPositive: Boolean
)
