"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import type { DeckDTO } from "@/types/study";

interface GenerateDeckModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDeckCreated: (deck: DeckDTO) => void;
}

interface AttachedFileItem {
  id: string;
  file: File;
  kind: "pdf" | "image";
  previewUrl?: string;
}

const MAX_FILES = 5;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_SIZE_BYTES = 20 * 1024 * 1024;

const SAMPLE_TOPIC = "Cellular Respiration & ATP Synthesis";
const SAMPLE_NOTES = `Cellular respiration is the metabolic pathway cells use to convert glucose and oxygen into usable chemical energy in the form of ATP.

1. Glycolysis occurs in the cytoplasm without requiring oxygen (anaerobic). One 6-carbon glucose molecule is broken down into two 3-carbon pyruvate molecules, yielding a net gain of 2 ATP and 2 NADH.

2. Pyruvate Oxidation & the Krebs (Citric Acid) Cycle take place inside the mitochondrial matrix. Pyruvate is converted into Acetyl-CoA, releasing CO2. Each turn of the Krebs cycle generates NADH, FADH2, and GTP/ATP while releasing additional CO2.

3. Oxidative Phosphorylation occurs across the inner mitochondrial membrane. The Electron Transport Chain (ETC) uses high-energy electrons from NADH and FADH2 to pump protons (H+) into the intermembrane space, creating an electrochemical gradient. Oxygen acts as the final electron acceptor, forming water.

4. Chemiosmosis via ATP Synthase allows protons to flow back into the matrix down their gradient, driving the synthesis of roughly 28 to 34 ATP molecules per glucose.`;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function classifyFile(file: File): "pdf" | "image" | null {
  const mime = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  if (mime === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (
    mime.startsWith("image/") ||
    name.endsWith(".png") ||
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg") ||
    name.endsWith(".webp") ||
    name.endsWith(".gif")
  ) {
    return "image";
  }
  return null;
}

export function GenerateDeckModal({
  isOpen,
  onClose,
  onDeckCreated,
}: GenerateDeckModalProps) {
  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [cardCount, setCardCount] = useState(6);
  const [attachedFiles, setAttachedFiles] = useState<AttachedFileItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [manualCards, setManualCards] = useState([
    { question: "", answer: "" },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const clearAttachedFiles = () => {
    setAttachedFiles((prev) => {
      for (const item of prev) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
      return [];
    });
  };

  const resetForm = () => {
    setTopic("");
    setNotes("");
    setCardCount(6);
    clearAttachedFiles();
    setManualCards([{ question: "", answer: "" }]);
    setError(null);
  };

  const handleClose = () => {
    if (loading) return;
    setError(null);
    onClose();
  };

  const addFiles = (incomingList: FileList | File[]) => {
    setError(null);
    const incoming = Array.from(incomingList);
    if (incoming.length === 0) return;

    const next = [...attachedFiles];
    let currentTotalBytes = next.reduce((acc, item) => acc + item.file.size, 0);
    let validationError: string | null = null;

    for (const file of incoming) {
      if (next.length >= MAX_FILES) {
        validationError = `Maximum ${MAX_FILES} files allowed per generation.`;
        break;
      }
      const kind = classifyFile(file);
      if (!kind) {
        validationError = `"${file.name}" is not supported. Upload PDF, PNG, JPG, WEBP, or GIF files.`;
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        validationError = `"${file.name}" exceeds the 10 MB per-file limit.`;
        continue;
      }
      if (currentTotalBytes + file.size > MAX_TOTAL_SIZE_BYTES) {
        validationError = "Total file size cannot exceed 20 MB.";
        break;
      }

      const isDuplicate = next.some(
        (item) =>
          item.file.name === file.name &&
          item.file.size === file.size &&
          item.file.lastModified === file.lastModified
      );
      if (isDuplicate) continue;

      currentTotalBytes += file.size;
      next.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
        file,
        kind,
        previewUrl:
          kind === "image" ? URL.createObjectURL(file) : undefined,
      });
    }

    if (validationError) {
      setError(validationError);
    }
    setAttachedFiles(next);
  };

  const removeFile = (id: string) => {
    setAttachedFiles((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (mode !== "ai") return;
    const clipboardFiles = Array.from(e.clipboardData.files);
    if (clipboardFiles.length > 0) {
      e.preventDefault();
      addFiles(clipboardFiles);
    }
  };

  const handleFillSample = () => {
    setTopic(SAMPLE_TOPIC);
    setNotes(SAMPLE_NOTES);
    setError(null);
  };

  const handleSubmitAI = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (topic.trim().length < 2) {
      setError("Please enter a topic (at least 2 characters).");
      return;
    }
    if (attachedFiles.length === 0 && notes.trim().length < 30) {
      setError(
        "Upload at least one photo or PDF, or paste at least 30 characters of study notes."
      );
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("topic", topic.trim());
      formData.append("notes", notes.trim());
      formData.append("cardCount", String(cardCount));
      for (const item of attachedFiles) {
        formData.append("files", item.file);
      }

      const res = await fetch("/api/decks/generate", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to generate flashcards.");
        return;
      }

      onDeckCreated(data.deck);
      resetForm();
      onClose();
    } catch {
      setError("Network error while generating flashcards. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (topic.trim().length < 2) {
      setError("Please enter a topic (at least 2 characters).");
      return;
    }

    const validCards = manualCards.filter(
      (c) => c.question.trim().length >= 3 && c.answer.trim().length >= 1
    );
    if (validCards.length === 0) {
      setError("Add at least one flashcard with a question and answer.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/decks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topic.trim(),
          sourceNotes: notes.trim(),
          flashcards: validCards,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save deck.");
        return;
      }

      onDeckCreated(data.deck);
      resetForm();
      onClose();
    } catch {
      setError("Network error while creating deck.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          onPaste={handlePaste}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Create Study Deck
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Upload photos, PDFs, or paste notes to generate flashcards
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex gap-2 border-b border-slate-100 bg-slate-50/70 px-6 py-2.5 dark:border-slate-800 dark:bg-slate-950/40">
              <button
                type="button"
                onClick={() => {
                  setMode("ai");
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  mode === "ai"
                    ? "bg-white text-indigo-600 shadow-xs ring-1 ring-slate-200 dark:bg-slate-800 dark:text-indigo-400 dark:ring-slate-700"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Wand2 className="h-3.5 w-3.5" />
                AI Notes / Photo / PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("manual");
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  mode === "manual"
                    ? "bg-white text-indigo-600 shadow-xs ring-1 ring-slate-200 dark:bg-slate-800 dark:text-indigo-400 dark:ring-slate-700"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Manual Cards
              </button>
            </div>

            <form
              onSubmit={mode === "ai" ? handleSubmitAI : handleSubmitManual}
              className="flex-1 space-y-4 overflow-y-auto p-6"
            >
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Study Topic
                  </label>
                  {mode === "ai" && (
                    <button
                      type="button"
                      onClick={handleFillSample}
                      className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Try sample notes
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Operating Systems: Virtual Memory"
                  maxLength={120}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              {mode === "ai" ? (
                <>
                  {/* Photo & PDF Upload Dropzone */}
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Upload Photos or PDFs
                      </label>
                      <span className="text-[11px] text-slate-400">
                        {attachedFiles.length}/{MAX_FILES} files · Max 10 MB each
                      </span>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept="application/pdf,image/png,image/jpeg,image/webp,image/gif,.pdf,.png,.jpg,.jpeg,.webp,.gif"
                      onChange={(e) => {
                        if (e.target.files) {
                          addFiles(e.target.files);
                          e.target.value = "";
                        }
                      }}
                      className="hidden"
                    />

                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => fileInputRef.current?.click()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          fileInputRef.current?.click();
                        }
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        addFiles(e.dataTransfer.files);
                      }}
                      className={`mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition ${
                        isDragging
                          ? "border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-500/10"
                          : "border-slate-200 bg-slate-50/60 hover:border-indigo-400 hover:bg-indigo-50/30 dark:border-slate-700 dark:bg-slate-950/40 dark:hover:border-indigo-500/60"
                      }`}
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                        <Upload className="h-5 w-5" />
                      </div>
                      <p className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Drop notebook photos or PDFs here, click to browse, or
                        paste (<kbd className="font-mono">Ctrl+V</kbd>)
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Supports PDF documents, PNG, JPG, WEBP, GIF
                      </p>
                    </div>

                    {attachedFiles.length > 0 && (
                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {attachedFiles.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs dark:border-slate-700 dark:bg-slate-950"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              {item.kind === "image" && item.previewUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={item.previewUrl}
                                  alt={item.file.name}
                                  className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                                />
                              ) : (
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
                                  {item.kind === "pdf" ? (
                                    <FileText className="h-5 w-5" />
                                  ) : (
                                    <ImageIcon className="h-5 w-5" />
                                  )}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                                  {item.file.name}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {item.kind.toUpperCase()} ·{" "}
                                  {formatBytes(item.file.size)}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeFile(item.id)}
                              title="Remove file"
                              className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Optional/Primary Study Notes */}
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {attachedFiles.length > 0
                          ? "Additional Notes or Focus Instructions (optional)"
                          : "Or Paste Study Notes"}
                      </label>
                      <span className="text-[11px] text-slate-400">
                        {notes.length.toLocaleString()} / 15,000 chars
                      </span>
                    </div>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={attachedFiles.length > 0 ? 4 : 6}
                      maxLength={15000}
                      placeholder={
                        attachedFiles.length > 0
                          ? "Optional: Add extra context or tell AI which chapters/formulas to focus on..."
                          : "Paste lecture notes, textbook summaries, or key concepts here (minimum 30 characters)..."
                      }
                      className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Number of Flashcards
                      </label>
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                        {cardCount} cards
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {[4, 6, 8, 10, 12, 15].map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setCardCount(count)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                            cardCount === count
                              ? "bg-indigo-600 text-white shadow-xs"
                              : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {count}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Flashcards
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setManualCards((prev) => [
                          ...prev,
                          { question: "", answer: "" },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-500/10 dark:text-indigo-400"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Card
                    </button>
                  </div>

                  {manualCards.map((card, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Card {idx + 1}
                        </span>
                        {manualCards.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setManualCards((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={card.question}
                        onChange={(e) =>
                          setManualCards((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, question: e.target.value }
                                : item
                            )
                          )
                        }
                        placeholder="Question..."
                        className="mb-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <textarea
                        rows={2}
                        value={card.answer}
                        onChange={(e) =>
                          setManualCards((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, answer: e.target.value }
                                : item
                            )
                          )
                        }
                        placeholder="Answer..."
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={loading}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 transition hover:from-indigo-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>
                        {mode === "ai"
                          ? "Analyzing & generating..."
                          : "Saving deck..."}
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>
                        {mode === "ai" ? "Generate Flashcards" : "Save Deck"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
