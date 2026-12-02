import { playSound } from "../../utils/audio/soundMapping.ts";
import { hapticService } from "../../utils/audio/hapticService.ts";
import {
  ButtonActionConfig,
  ButtonActionMode,
  OutputFormat,
  sanitizeActionLinkUrl,
  sanitizeWebhookUrl,
} from "../../types/customization.ts";

interface MagicPanelProps {
  action: ButtonActionConfig;
  onActionChange: (next: ButtonActionConfig) => void;
  onSuggestLabel?: (label: string) => void;
  hasPaid?: boolean;
  onUnlockPremium?: () => void;
}

const actionModes: {
  id: ButtonActionMode;
  label: string;
  hint: string;
}[] = [
  { id: "voice", label: "Voice", hint: "Talk into structured notes" },
  { id: "webhook", label: "Webhook", hint: "Fire any HTTP endpoint" },
  { id: "log", label: "Log", hint: "Offline tap counter + CSV" },
  { id: "link", label: "Shortcut", hint: "Skin a URL or iOS Shortcut" },
];

const outputPresets: {
  label: string;
  prompt: string;
  format: OutputFormat;
}[] = [
  {
    label: "Diary",
    prompt:
      "Turn this recording into a warm diary entry with a short title, a reflective tone, and one small takeaway at the end.",
    format: "text",
  },
  {
    label: "Recipe",
    prompt:
      "Turn this recording into a recipe with a title, ingredients, steps, and any timing or serving notes that were mentioned.",
    format: "sections",
  },
  {
    label: "Reflection",
    prompt:
      "Turn this recording into a clear reflection with the main idea, what it might mean, and one next step.",
    format: "text",
  },
  {
    label: "Meeting notes",
    prompt:
      "Turn this recording into meeting notes with decisions, action items, owners, and open questions.",
    format: "sections",
  },
  {
    label: "To-do list",
    prompt:
      "Turn this recording into a tidy to-do list. Group related tasks and make each item start with an action verb.",
    format: "list",
  },
  {
    label: "Clean text",
    prompt:
      "Transcribe this audio clearly, remove filler words, fix obvious punctuation, and return only the cleaned-up text.",
    format: "text",
  },
];

const webhookPresets: {
  label: string;
  buttonLabel: string;
  url: string;
  method: "POST" | "GET";
  input: "none" | "note";
  payload: string;
  needsAuth: boolean;
  noCors: boolean;
}[] = [
  {
    label: "ntfy ping",
    buttonLabel: "Ping!",
    url: "https://ntfy.sh/my-buttonspa-topic",
    method: "POST",
    input: "note",
    payload: "{{note}}",
    needsAuth: false,
    noCors: false,
  },
  {
    label: "Discord",
    buttonLabel: "Send Note",
    url: "https://discord.com/api/webhooks/ID/TOKEN",
    method: "POST",
    input: "note",
    payload: '{"content": "{{note}}"}',
    needsAuth: false,
    noCors: false,
  },
  {
    label: "n8n / Home",
    buttonLabel: "Run Flow",
    url: "https://example.com/webhook/button-tap",
    method: "POST",
    input: "none",
    payload: '{"event": "button_tap", "at": "{{timestamp}}"}',
    needsAuth: true,
    noCors: false,
  },
  {
    label: "Fire & forget",
    buttonLabel: "Trigger",
    url: "https://hook.make.com/replace-me",
    method: "POST",
    input: "none",
    payload: '{"source": "buttonspa", "at": "{{timestamp}}"}',
    needsAuth: false,
    noCors: true,
  },
];

const logPresets: {
  label: string;
  buttonLabel: string;
  unit: string;
  withNote: boolean;
}[] = [
  { label: "Water", buttonLabel: "Water", unit: "glass", withNote: false },
  { label: "Meds", buttonLabel: "Meds", unit: "dose", withNote: false },
  { label: "Fed cat", buttonLabel: "Fed Cat", unit: "meal", withNote: false },
  { label: "Mood", buttonLabel: "Check-in", unit: "note", withNote: true },
];

const linkPresets: {
  label: string;
  buttonLabel: string;
  url: string;
  newTab: boolean;
}[] = [
  {
    label: "iOS Shortcut",
    buttonLabel: "Run Shortcut",
    url: "shortcuts://run-shortcut?name=My%20Shortcut",
    newTab: false,
  },
  {
    label: "Quick Email",
    buttonLabel: "Mail Me",
    url: "mailto:hello@example.com?subject=Quick%20note",
    newTab: false,
  },
  {
    label: "Bookmark",
    buttonLabel: "Open Site",
    url: "https://example.com",
    newTab: true,
  },
];

const outputPlaceholder = [
  "Diary entry with a warm title",
  "Recipe with ingredients and steps",
  "Short reflection with one takeaway",
].join("\n");

export default function MagicPanel({
  action,
  onActionChange,
  onSuggestLabel,
  hasPaid = false,
  onUnlockPremium,
}: MagicPanelProps) {
  const patch = (partial: Partial<ButtonActionConfig>) => {
    onActionChange({ ...action, ...partial });
  };

  const webhookRaw = action.webhookUrl || "";
  const webhookValid = !webhookRaw.trim() ||
    Boolean(sanitizeWebhookUrl(webhookRaw));
  const linkRaw = action.linkUrl || "";
  const linkValid = !linkRaw.trim() || Boolean(sanitizeActionLinkUrl(linkRaw));

  return (
    <div class="space-y-4">
      {/* Mode Switcher */}
      <div>
        <div
          class="grid grid-cols-2 sm:grid-cols-4 gap-2"
          role="tablist"
          aria-label="Button action mode"
        >
          {actionModes.map((m) => {
            const active = action.mode === m.id;
            return (
              <button
                type="button"
                role="tab"
                aria-selected={active}
                key={m.id}
                onClick={() => {
                  patch({ mode: m.id });
                  playSound.primaryClick();
                  hapticService.buttonPress();
                }}
                onMouseEnter={() => playSound.hover()}
                class={`min-h-[44px] rounded-xl border-2 px-3 py-2 text-sm font-black transition-all active:scale-95 ${
                  active
                    ? "bg-[#1e1714] text-[#fffef7] border-black"
                    : "bg-white text-black/85 border-black/80 hover:bg-[#FFF3B8]"
                }`}
                style={active
                  ? { boxShadow: "3px 3px 0px #C2185B" }
                  : { boxShadow: "2px 2px 0px rgba(0,0,0,0.8)" }}
              >
                {m.label}
              </button>
            );
          })}
        </div>
        <p class="mt-2 text-xs font-bold text-black/65">
          {actionModes.find((m) => m.id === action.mode)?.hint}
        </p>
      </div>

      {/* VOICE MODE */}
      {action.mode === "voice" && (
        <div class="space-y-4">
          <div>
            <div class="flex items-center gap-3 mb-2">
              <span
                class={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black border-2 ${
                  hasPaid
                    ? "bg-[#F4C0D5] border-black/80 text-black"
                    : "bg-[#F3E9DD] border-black/40 text-black/75"
                }`}
              >
                {hasPaid ? "Supporter" : "Free"}
              </span>
              <span class="text-sm text-gray-700 font-medium">
                {hasPaid ? "Unlimited · every model" : "20 a day, on the house"}
              </span>
            </div>
            {!hasPaid && onUnlockPremium && (
              <button
                type="button"
                onClick={() => {
                  onUnlockPremium();
                  playSound.primaryClick();
                  hapticService.buttonPress();
                }}
                onMouseEnter={() => playSound.hover()}
                class="text-sm font-bold text-black/75 hover:text-black underline decoration-dotted underline-offset-4 transition-colors"
              >
                Want more? Chip in and go unlimited →
              </button>
            )}
          </div>

          <div>
            <h2 class="text-base font-black text-gray-900 mb-2">
              Output Style
            </h2>
            <div class="grid grid-cols-2 gap-2 mb-3">
              {outputPresets.map((preset) => {
                const isSelected = (action.customPrompt || "").trim() ===
                  preset.prompt;
                return (
                  <button
                    type="button"
                    key={preset.label}
                    onClick={() => {
                      patch({
                        customPrompt: preset.prompt,
                        format: preset.format,
                      });
                      playSound.primaryClick();
                      hapticService.buttonPress();
                    }}
                    onMouseEnter={() => playSound.hover()}
                    class={`min-h-[44px] rounded-xl border-2 border-black px-3 py-2 text-sm font-black text-left active:scale-95 transition-all ${
                      isSelected
                        ? "bg-[#F4C0D5] text-black"
                        : "bg-white hover:bg-purple-50 text-black"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <textarea
              aria-label="Output style instructions"
              value={action.customPrompt || ""}
              onInput={(e) =>
                patch({
                  customPrompt: (e.target as HTMLTextAreaElement).value,
                })}
              onFocus={() => {
                playSound.primaryClick();
                hapticService.buttonPress();
              }}
              placeholder={outputPlaceholder}
              rows={4}
              class="w-full px-4 py-3 rounded-xl border-2 border-black font-mono text-sm focus:outline-none focus:ring-4 focus:ring-purple-300 bg-white resize-none"
            />
          </div>
        </div>
      )}

      {/* WEBHOOK MODE */}
      {action.mode === "webhook" && (
        <div class="space-y-3">
          <div>
            <p class="text-xs font-black uppercase tracking-wide text-black/60 mb-2">
              Quick templates
            </p>
            <div class="grid grid-cols-2 gap-2">
              {webhookPresets.map((preset) => (
                <button
                  type="button"
                  key={preset.label}
                  onClick={() => {
                    patch({
                      webhookUrl: preset.url,
                      webhookMethod: preset.method,
                      webhookInput: preset.input,
                      webhookPayload: preset.payload,
                      webhookNeedsAuth: preset.needsAuth,
                      webhookNoCors: preset.noCors,
                    });
                    onSuggestLabel?.(preset.buttonLabel);
                    playSound.primaryClick();
                    hapticService.buttonPress();
                  }}
                  onMouseEnter={() => playSound.hover()}
                  class="min-h-[40px] rounded-xl border-2 border-black bg-white px-3 py-2 text-xs font-black text-left hover:bg-[#FFF3B8] active:scale-95 transition-all"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              for="webhook-url-input"
              class="block text-xs font-black uppercase tracking-wide text-black/70 mb-1"
            >
              Endpoint URL
            </label>
            <input
              id="webhook-url-input"
              type="url"
              value={webhookRaw}
              onInput={(e) =>
                patch({ webhookUrl: (e.target as HTMLInputElement).value })}
              placeholder="https://ntfy.sh/your-topic"
              class={`w-full px-3 py-2.5 rounded-xl border-2 font-mono text-sm bg-white focus:outline-none focus:ring-4 ${
                webhookValid
                  ? "border-black focus:ring-amber-200"
                  : "border-rose-700 focus:ring-rose-200"
              }`}
            />
            {!webhookValid && (
              <p class="mt-1 text-xs font-bold text-rose-800">
                Needs an http:// or https:// URL with no embedded password.
              </p>
            )}
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <span class="block text-xs font-black uppercase tracking-wide text-black/70 mb-1">
                Method
              </span>
              <div class="grid grid-cols-2 gap-1.5">
                {(["POST", "GET"] as const).map((method) => {
                  const active = (action.webhookMethod || "POST") === method;
                  return (
                    <button
                      type="button"
                      key={method}
                      onClick={() => {
                        patch({ webhookMethod: method });
                        playSound.primaryClick();
                      }}
                      class={`min-h-[40px] rounded-xl border-2 border-black text-xs font-black transition-all ${
                        active ? "bg-[#F4C0D5]" : "bg-white hover:bg-amber-50"
                      }`}
                    >
                      {method}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span class="block text-xs font-black uppercase tracking-wide text-black/70 mb-1">
                Tap behavior
              </span>
              <div class="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: "none", label: "Instant" },
                    { id: "note", label: "+ Note" },
                  ] as const
                ).map((opt) => {
                  const active = (action.webhookInput || "none") === opt.id;
                  return (
                    <button
                      type="button"
                      key={opt.id}
                      onClick={() => {
                        patch({ webhookInput: opt.id });
                        playSound.primaryClick();
                      }}
                      class={`min-h-[40px] rounded-xl border-2 border-black text-xs font-black transition-all ${
                        active ? "bg-[#D4E6A8]" : "bg-white hover:bg-amber-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {(action.webhookMethod || "POST") === "POST" && (
            <div>
              <label
                for="webhook-payload-input"
                class="block text-xs font-black uppercase tracking-wide text-black/70 mb-1"
              >
                Body (JSON or text)
              </label>
              <textarea
                id="webhook-payload-input"
                value={action.webhookPayload || ""}
                onInput={(e) =>
                  patch({
                    webhookPayload: (e.target as HTMLTextAreaElement).value,
                  })}
                placeholder='{"event": "tap", "note": "{{note}}", "at": "{{timestamp}}"}'
                rows={3}
                class="w-full px-3 py-2.5 rounded-xl border-2 border-black font-mono text-xs bg-white focus:outline-none focus:ring-4 focus:ring-amber-200 resize-none"
              />
              <p class="mt-1 text-[11px] font-bold text-black/55">
                Tokens: <code>{"{{note}}"}</code> ·{" "}
                <code>{"{{timestamp}}"}</code> · <code>{"{{label}}"}</code>
              </p>
            </div>
          )}

          <div class="space-y-2 pt-1">
            <label class="flex items-start gap-2.5 cursor-pointer rounded-xl border-2 border-black/20 bg-white/70 p-2.5">
              <input
                type="checkbox"
                checked={Boolean(action.webhookNeedsAuth)}
                onChange={(e) => {
                  patch({
                    webhookNeedsAuth: (e.target as HTMLInputElement).checked,
                  });
                  playSound.primaryClick();
                }}
                class="mt-0.5 h-4 w-4 accent-[#C2185B]"
              />
              <span class="text-xs font-bold text-black/80 leading-snug">
                Require Bearer token on device
                <span class="block text-[11px] font-medium text-black/60">
                  Saved only in the phone's localStorage — never put in the
                  link.
                </span>
              </span>
            </label>

            <label class="flex items-start gap-2.5 cursor-pointer rounded-xl border-2 border-black/20 bg-white/70 p-2.5">
              <input
                type="checkbox"
                checked={Boolean(action.webhookNoCors)}
                onChange={(e) => {
                  patch({
                    webhookNoCors: (e.target as HTMLInputElement).checked,
                  });
                  playSound.primaryClick();
                }}
                class="mt-0.5 h-4 w-4 accent-[#C2185B]"
              />
              <span class="text-xs font-bold text-black/80 leading-snug">
                Fire &amp; forget (skip CORS)
                <span class="block text-[11px] font-medium text-black/60">
                  For IFTTT, Make, or endpoints that block browser response
                  reading.
                </span>
              </span>
            </label>
          </div>
        </div>
      )}

      {/* LOG / COUNTER MODE */}
      {action.mode === "log" && (
        <div class="space-y-3">
          <div>
            <p class="text-xs font-black uppercase tracking-wide text-black/60 mb-2">
              Quick templates
            </p>
            <div class="grid grid-cols-2 gap-2">
              {logPresets.map((preset) => (
                <button
                  type="button"
                  key={preset.label}
                  onClick={() => {
                    patch({
                      logUnit: preset.unit,
                      logWithNote: preset.withNote,
                    });
                    onSuggestLabel?.(preset.buttonLabel);
                    playSound.primaryClick();
                    hapticService.buttonPress();
                  }}
                  onMouseEnter={() => playSound.hover()}
                  class="min-h-[40px] rounded-xl border-2 border-black bg-white px-3 py-2 text-xs font-black text-left hover:bg-[#D4E6A8] active:scale-95 transition-all"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              for="log-unit-input"
              class="block text-xs font-black uppercase tracking-wide text-black/70 mb-1"
            >
              What one tap counts
            </label>
            <input
              id="log-unit-input"
              type="text"
              maxLength={40}
              value={action.logUnit || ""}
              onInput={(e) =>
                patch({ logUnit: (e.target as HTMLInputElement).value })}
              placeholder="glass, dose, meal, checkin"
              class="w-full px-3 py-2.5 rounded-xl border-2 border-black font-bold text-sm bg-white focus:outline-none focus:ring-4 focus:ring-lime-200"
            />
          </div>

          <label class="flex items-start gap-2.5 cursor-pointer rounded-xl border-2 border-black/20 bg-white/70 p-2.5">
            <input
              type="checkbox"
              checked={Boolean(action.logWithNote)}
              onChange={(e) => {
                patch({ logWithNote: (e.target as HTMLInputElement).checked });
                playSound.primaryClick();
              }}
              class="mt-0.5 h-4 w-4 accent-[#C2185B]"
            />
            <span class="text-xs font-bold text-black/80 leading-snug">
              Include optional quick note field
              <span class="block text-[11px] font-medium text-black/60">
                Type a brief note before tapping, or leave blank for one-tap
                timestamp.
              </span>
            </span>
          </label>

          <p class="text-xs font-bold text-black/65 bg-[#F3E9DD] rounded-xl border-2 border-black/20 px-3 py-2">
            Offline-first. Keeps daily count, full history, copy, and CSV export
            right on the device.
          </p>
        </div>
      )}

      {/* LINK / SHORTCUT MODE */}
      {action.mode === "link" && (
        <div class="space-y-3">
          <div>
            <p class="text-xs font-black uppercase tracking-wide text-black/60 mb-2">
              Quick templates
            </p>
            <div class="grid grid-cols-3 gap-2">
              {linkPresets.map((preset) => (
                <button
                  type="button"
                  key={preset.label}
                  onClick={() => {
                    patch({
                      linkUrl: preset.url,
                      linkNewTab: preset.newTab,
                    });
                    onSuggestLabel?.(preset.buttonLabel);
                    playSound.primaryClick();
                    hapticService.buttonPress();
                  }}
                  onMouseEnter={() => playSound.hover()}
                  class="min-h-[40px] rounded-xl border-2 border-black bg-white px-2.5 py-2 text-xs font-black text-left hover:bg-[#BFE8FF] active:scale-95 transition-all"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              for="link-url-input"
              class="block text-xs font-black uppercase tracking-wide text-black/70 mb-1"
            >
              Destination URL or Shortcut
            </label>
            <input
              id="link-url-input"
              type="text"
              value={linkRaw}
              onInput={(e) =>
                patch({ linkUrl: (e.target as HTMLInputElement).value })}
              placeholder="shortcuts://run-shortcut?name=Morning"
              class={`w-full px-3 py-2.5 rounded-xl border-2 font-mono text-sm bg-white focus:outline-none focus:ring-4 ${
                linkValid
                  ? "border-black focus:ring-sky-200"
                  : "border-rose-700 focus:ring-rose-200"
              }`}
            />
            {!linkValid
              ? (
                <p class="mt-1 text-xs font-bold text-rose-800">
                  Allowed schemes: https://, http://, shortcuts://, mailto:,
                  tel:, sms:
                </p>
              )
              : (
                <p class="mt-1 text-[11px] font-bold text-black/55">
                  Works with web links, <code>shortcuts://</code>,{" "}
                  <code>mailto:</code>, <code>tel:</code>, and{" "}
                  <code>sms:</code>.
                </p>
              )}
          </div>

          <label class="flex items-center gap-2.5 cursor-pointer rounded-xl border-2 border-black/20 bg-white/70 p-2.5">
            <input
              type="checkbox"
              checked={action.linkNewTab !== false}
              onChange={(e) => {
                patch({ linkNewTab: (e.target as HTMLInputElement).checked });
                playSound.primaryClick();
              }}
              class="h-4 w-4 accent-[#C2185B]"
            />
            <span class="text-xs font-bold text-black/80">
              Open web links in a new tab
            </span>
          </label>
        </div>
      )}
    </div>
  );
}
