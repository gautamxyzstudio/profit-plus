"use client";

import React, { useState } from "react";
import { Plus, Trash2, Code2, HelpCircle, Sparkles } from "lucide-react";
import { BlogFaqItem, parseFaqSchemaInput } from "@/app/lib/blogFaq";

interface BlogFaqEditorProps {
  faqs: BlogFaqItem[];
  onChange: (faqs: BlogFaqItem[]) => void;
}

function generateClientFaqId(): string {
  return `faq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function BlogFaqEditor({ faqs, onChange }: BlogFaqEditorProps) {
  const [showSchemaImport, setShowSchemaImport] = useState(false);
  const [schemaInput, setSchemaInput] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  const handleAddFaq = () => {
    setImportError(null);
    setImportSuccess(null);
    onChange([
      ...faqs,
      {
        id: generateClientFaqId(),
        question: "",
        answer: "",
      },
    ]);
  };

  const handleUpdateFaq = (
    index: number,
    field: "question" | "answer",
    value: string,
  ) => {
    const next = faqs.map((item, idx) =>
      idx === index ? { ...item, [field]: value } : item,
    );
    onChange(next);
  };

  const handleRemoveFaq = (index: number) => {
    onChange(faqs.filter((_, idx) => idx !== index));
  };

  const handleImportSchema = () => {
    setImportError(null);
    setImportSuccess(null);

    const parsed = parseFaqSchemaInput(schemaInput);
    if (parsed.length === 0) {
      setImportError(
        'Could not find valid FAQ questions in that schema. Paste a <script type="application/ld+json"> FAQPage block or valid JSON.',
      );
      return;
    }

    // Merge with any non-empty existing FAQs while avoiding duplicates
    const existingNonEmpty = faqs.filter(
      (item) => item.question.trim() || item.answer.trim(),
    );
    const seen = new Set(
      existingNonEmpty.map((item) => item.question.trim().toLowerCase()),
    );
    const newItems = parsed
      .filter((item) => !seen.has(item.question.trim().toLowerCase()))
      .map((item) => ({
        ...item,
        id: generateClientFaqId(),
      }));

    const merged = [...existingNonEmpty, ...newItems];
    onChange(merged);
    setSchemaInput("");
    setShowSchemaImport(false);
    setImportSuccess(
      `Imported ${newItems.length} FAQ${newItems.length === 1 ? "" : "s"} cleanly. Raw code will stay hidden and proper FAQs will display on the blog.`,
    );
  };

  return (
    <div className="p-6 sm:p-8 rounded-3xl bg-white border border-zinc-200/80 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#199250]" />
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider font-['Outfit']">
              Blog FAQs &amp; Schema
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-mono font-semibold border border-emerald-200">
              {faqs.length} {faqs.length === 1 ? "FAQ" : "FAQs"}
            </span>
          </div>
          <p className="text-xs text-zinc-500 font-['Manrope'] mt-1">
            Displays clean interactive FAQs on the blog page and automatically
            generates hidden{" "}
            <code className="text-[11px] bg-zinc-100 px-1.5 py-0.5 rounded text-emerald-800">
              FAQPage
            </code>{" "}
            JSON-LD schema for SEO.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowSchemaImport((prev) => !prev);
              setImportError(null);
            }}
            className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200/80 text-zinc-700 font-['Manrope'] font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5 text-[#199250]" />
            <span>{showSchemaImport ? "Close Importer" : "Paste FAQ Schema"}</span>
          </button>

          <button
            type="button"
            onClick={handleAddFaq}
            className="px-3.5 py-2 rounded-xl bg-[#199250] hover:bg-[#147a42] text-white font-['Outfit'] font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add FAQ</span>
          </button>
        </div>
      </div>

      {/* Status Banner */}
      {importSuccess && (
        <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-['Manrope'] flex items-center gap-2">
          <Sparkles className="w-4 h-4 shrink-0 text-[#199250]" />
          <span>{importSuccess}</span>
        </div>
      )}

      {/* JSON-LD Schema Importer */}
      {showSchemaImport && (
        <div className="p-4 sm:p-5 rounded-2xl bg-zinc-50 border border-emerald-200/80 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-zinc-800 font-['Outfit'] uppercase tracking-wider">
              Paste FAQ Schema (&lt;script type=&quot;application/ld+json&quot;&gt; or JSON)
            </label>
          </div>
          <textarea
            rows={6}
            value={schemaInput}
            onChange={(e) => {
              setSchemaInput(e.target.value);
              setImportError(null);
            }}
            placeholder={`<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "FAQPage",\n  "mainEntity": [\n    {\n      "@type": "Question",\n      "name": "Your question?",\n      "acceptedAnswer": { "@type": "Answer", "text": "Your answer." }\n    }\n  ]\n}\n</script>`}
            className="w-full px-3.5 py-3 rounded-xl bg-white border border-zinc-300 text-zinc-800 font-mono text-xs focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 leading-relaxed"
          />
          {importError && (
            <p className="text-xs text-rose-600 font-['Manrope'] font-medium">
              {importError}
            </p>
          )}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowSchemaImport(false);
                setImportError(null);
              }}
              className="px-3.5 py-2 rounded-xl bg-zinc-200 hover:bg-zinc-300 text-zinc-700 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleImportSchema}
              className="px-4 py-2 rounded-xl bg-[#199250] hover:bg-[#147a42] text-white text-xs font-['Outfit'] font-bold cursor-pointer shadow-xs"
            >
              Convert Schema to FAQs
            </button>
          </div>
        </div>
      )}

      {/* FAQ Items List */}
      {faqs.length === 0 ? (
        <div className="p-6 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/60 text-center space-y-2">
          <p className="text-xs sm:text-sm text-zinc-600 font-['Manrope']">
            No FAQs added yet. Click <strong>Add FAQ</strong> to write questions
            manually, or click <strong>Paste FAQ Schema</strong> to convert
            existing JSON-LD schema into visible FAQs.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {faqs.map((faq, index) => (
            <div
              key={faq.id}
              className="p-4 sm:p-5 rounded-2xl bg-zinc-50/80 border border-zinc-200/90 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold font-['Outfit'] uppercase tracking-wider text-emerald-800">
                  FAQ #{index + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveFaq(index)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  title="Remove FAQ"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block font-['Outfit'] font-semibold text-[11px] uppercase tracking-wider text-zinc-600 mb-1.5">
                  Question
                </label>
                <input
                  type="text"
                  value={faq.question}
                  onChange={(e) =>
                    handleUpdateFaq(index, "question", e.target.value)
                  }
                  placeholder="e.g. What is the difference between AI trading software and traditional trading?"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-300 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-xs sm:text-sm font-['Outfit'] font-semibold transition-all"
                />
              </div>

              <div>
                <label className="block font-['Outfit'] font-semibold text-[11px] uppercase tracking-wider text-zinc-600 mb-1.5">
                  Answer
                </label>
                <textarea
                  rows={3}
                  value={faq.answer}
                  onChange={(e) =>
                    handleUpdateFaq(index, "answer", e.target.value)
                  }
                  placeholder="Write a clear, helpful answer..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-300 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-xs sm:text-sm font-['Manrope'] leading-relaxed transition-all"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
