"use client";

import { useState } from "react";

type ModelId = "gru" | "bilstm" | "svm";

interface TokenInfo {
  word: string;
  polarity: "pos" | "neu" | "neg" | "pivot";
  weight: string;
  note: string;
}

interface ReviewPreset {
  id: string;
  label: string;
  tokens: TokenInfo[];
  probs: Record<ModelId, { positive: number; neutral: number; negative: number }>;
  insight: Record<ModelId, string>;
}

const MODELS: { id: ModelId; label: string; meta: string }[] = [
  { id: "gru", label: "GRU", meta: "86.86% acc · 0.52 neutral recall" },
  { id: "bilstm", label: "BiLSTM", meta: "86.88% acc · 0.45 neutral recall" },
  { id: "svm", label: "TF-IDF + SVM", meta: "90.33% acc · 0.20 neutral recall" },
];

const REVIEWS: ReviewPreset[] = [
  {
    id: "mixed",
    label: "Mixed / Neutral",
    tokens: [
      { word: "pengiriman", polarity: "neu", weight: "+0.05", note: "Logistics subject; neutral until paired with modifier." },
      { word: "cepat", polarity: "pos", weight: "+0.58", note: "Strong positive cue—SVM over-weights this without sequence context." },
      { word: "tapi", polarity: "pivot", weight: "↺ pivot", note: "Conjunction flips attention: forward/backward states invert earlier praise." },
      { word: "kualitas", polarity: "neu", weight: "-0.08", note: "Product-quality subject linked backwards from 'standar'." },
      { word: "produk", polarity: "neu", weight: "0.00", note: "Object noun carried through hidden state." },
      { word: "standar", polarity: "neg", weight: "-0.46", note: "Tempers 'cepat' into an overall neutral 3-star verdict." },
    ],
    probs: {
      gru: { positive: 18, neutral: 74, negative: 8 },
      bilstm: { positive: 24, neutral: 66, negative: 10 },
      svm: { positive: 68, neutral: 21, negative: 11 },
    },
    insight: {
      gru: "Bidirectional gates link 'tapi' and 'standar' backwards to dampen 'cepat' → Neutral.",
      bilstm: "Captures the contrast after 'tapi', separating mixed praise from pure positive.",
      svm: "Bag-of-words sees 'cepat' in isolation and misclassifies this 3-star review as Positive.",
    },
  },
  {
    id: "positive",
    label: "Positive",
    tokens: [
      { word: "barang", polarity: "neu", weight: "+0.04", note: "Item noun anchor." },
      { word: "original", polarity: "pos", weight: "+0.72", note: "High-confidence authenticity signal across all models." },
      { word: "packing", polarity: "neu", weight: "+0.11", note: "Packaging subject." },
      { word: "rapi", polarity: "pos", weight: "+0.61", note: "Reinforces forward positive hidden state." },
      { word: "banget", polarity: "pos", weight: "+0.34", note: "Informal Indonesian intensifier amplified by backward pass." },
      { word: "mantap", polarity: "pos", weight: "+0.81", note: "Strong closing sentiment anchor." },
    ],
    probs: {
      gru: { positive: 96, neutral: 3, negative: 1 },
      bilstm: { positive: 95, neutral: 4, negative: 1 },
      svm: { positive: 94, neutral: 4, negative: 2 },
    },
    insight: {
      gru: "Consistent positive reinforcement across forward and backward passes → Positive.",
      bilstm: "All sentiment cues align smoothly without negation or contrast → Positive.",
      svm: "High positive n-gram density ('original', 'rapi', 'mantap') matches easily.",
    },
  },
  {
    id: "negative",
    label: "Negative",
    tokens: [
      { word: "pesanan", polarity: "neu", weight: "-0.05", note: "Order subject." },
      { word: "salah", polarity: "neg", weight: "-0.78", note: "Primary defect signal carried across the sequence." },
      { word: "kirim", polarity: "neu", weight: "-0.14", note: "Fulfillment verb contextualised by 'salah'." },
      { word: "respon", polarity: "neu", weight: "-0.09", note: "Seller response subject linked to 'lambat'." },
      { word: "penjual", polarity: "neu", weight: "-0.04", note: "Merchant entity." },
      { word: "lambat", polarity: "neg", weight: "-0.69", note: "Closing complaint reinforces negative hidden state." },
    ],
    probs: {
      gru: { positive: 3, neutral: 8, negative: 89 },
      bilstm: { positive: 4, neutral: 10, negative: 86 },
      svm: { positive: 5, neutral: 13, negative: 82 },
    },
    insight: {
      gru: "Both 'salah' and 'lambat' compound along the sequence → Negative.",
      bilstm: "Backward context binds 'lambat' directly to 'respon penjual' → Negative.",
      svm: "Detects negative keywords, though misses phrase-level dependency.",
    },
  },
];

export function SequenceVisual({ label }: { label: string }) {
  const [model, setModel] = useState<ModelId>("gru");
  const [reviewId, setReviewId] = useState(REVIEWS[0].id);
  const [activeToken, setActiveToken] = useState(2);

  const review = REVIEWS.find((r) => r.id === reviewId) ?? REVIEWS[0];
  const probs = review.probs[model];
  const currentModel = MODELS.find((m) => m.id === model) ?? MODELS[0];
  const token = review.tokens[Math.min(activeToken, review.tokens.length - 1)];
  const bidirectional = model !== "svm";

  const rows: { key: "positive" | "neutral" | "negative"; label: string; value: number }[] = [
    { key: "positive", label: "positive", value: probs.positive },
    { key: "neutral", label: "neutral", value: probs.neutral },
    { key: "negative", label: "negative", value: probs.negative },
  ];
  const winner = rows.reduce((best, r) => (r.value > best.value ? r : best), rows[0]).key;

  return (
    <div className="viz-canvas flex h-full flex-col justify-between gap-4 p-4 sm:p-5 md:p-6" role="region" aria-label={label}>
      {/* Model tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Select sentiment model">
          {MODELS.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={model === m.id}
              onClick={() => setModel(m.id)}
              className="viz-pill chip cursor-pointer text-[0.75rem] transition-colors duration-200 hover:border-line-strong hover:text-fg aria-selected:border-fg aria-selected:bg-fg aria-selected:text-bg"
            >
              {m.label}
            </button>
          ))}
        </div>
        <span className="t-data text-[0.7rem] text-accent-text">{currentModel.meta}</span>
      </div>

      {/* Interactive token strip + hidden state flow */}
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          {review.tokens.map((t, idx) => {
            const selected = idx === activeToken;
            const toneClass =
              t.polarity === "pivot"
                ? "border-accent/65 text-fg"
                : t.polarity === "pos"
                  ? "border-line-strong text-fg"
                  : t.polarity === "neg"
                    ? "border-line-strong text-fg"
                    : "border-line text-muted";
            return (
              <button
                key={`${review.id}-${t.word}-${idx}`}
                type="button"
                aria-pressed={selected}
                onClick={() => setActiveToken(idx)}
                onMouseEnter={() => setActiveToken(idx)}
                className={`flex cursor-pointer flex-col items-center gap-1 rounded-[6px] border px-2 py-2 transition-all duration-250 ${toneClass} ${
                  selected ? "bg-accent/15 ring-1 ring-accent/70" : "bg-bg/75 hover:border-line-strong"
                }`}
              >
                <span className="truncate text-xs font-[500] text-fg">{t.word}</span>
                <span
                  className={`t-data text-[0.65rem] ${
                    t.polarity === "pivot" ? "text-accent-text" : "text-muted"
                  }`}
                >
                  {t.weight}
                </span>
                {/* Recurrent directional gates */}
                <div className="mt-0.5 flex items-center gap-1" aria-hidden="true">
                  <span
                    className={`h-1.5 w-3.5 rounded-full transition-colors duration-300 ${
                      bidirectional && idx <= activeToken ? "bg-accent" : "bg-line-strong"
                    }`}
                  />
                  <span
                    className={`h-1.5 w-3.5 rounded-full transition-colors duration-300 ${
                      bidirectional && idx >= activeToken ? "bg-fg/75" : "bg-line"
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-line bg-bg/55 px-3 py-2">
          <p className="t-small text-[0.8125rem] text-muted">
            <span className="font-[520] text-fg">{token.word}:</span> {token.note}
          </p>
          <span className="t-data text-[0.6875rem] text-faint">
            {bidirectional ? "forward → / ← backward" : "static unigrams (no order)"}
          </span>
        </div>
      </div>

      {/* Class probabilities */}
      <div className="flex flex-col gap-2">
        {rows.map((row) => {
          const isWinner = row.key === winner;
          return (
            <div key={row.key} className="grid grid-cols-[4.75rem_1fr_2.75rem] items-center gap-3">
              <span className={`t-data text-xs ${isWinner ? "text-fg" : "text-muted"}`}>{row.label}</span>
              <div className="relative h-2 overflow-hidden rounded-full bg-line">
                <div
                  className={`h-full rounded-full transition-all duration-500 ease-[var(--ease-out-expo)] ${
                    isWinner ? "bg-accent" : "bg-fg-faint/60"
                  }`}
                  style={{ width: `${row.value}%` }}
                />
              </div>
              <span className={`t-data text-right tabular-nums ${isWinner ? "text-accent-text" : "text-muted"}`}>
                {row.value}%
              </span>
            </div>
          );
        })}
        <p className="t-small mt-0.5 text-[0.8125rem] text-muted">{review.insight[model]}</p>
      </div>

      {/* Review presets */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select Tokopedia review sample">
          {REVIEWS.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={r.id === reviewId}
              onClick={() => {
                setReviewId(r.id);
                setActiveToken(r.id === "mixed" ? 2 : 1);
              }}
              className="viz-pill chip cursor-pointer text-[0.75rem] transition-colors duration-200 hover:border-line-strong hover:text-fg aria-pressed:border-fg aria-pressed:bg-fg aria-pressed:text-bg"
            >
              {r.label}
            </button>
          ))}
        </div>
        <span className="t-data text-[0.6875rem] text-faint">45,510 scraped reviews</span>
      </div>
    </div>
  );
}
