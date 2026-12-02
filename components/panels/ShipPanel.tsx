import { signal } from "@preact/signals";
import {
  ButtonCustomization,
  compactCustomizationForExport,
  resolveButtonAction,
  sanitizeActionLinkUrl,
  sanitizeWebhookUrl,
} from "../../types/customization.ts";
import { ButtonExporter } from "../../utils/export/ButtonExporter.ts";
import { toast } from "../Toast.tsx";
import { playSound } from "../../utils/audio/soundMapping.ts";
import { hapticService } from "../../utils/audio/hapticService.ts";
import PWAShareModal from "../PWAShareModal.tsx";
import { encodeHostedButtonConfig } from "../../utils/export/hostedConfigCodec.ts";

interface ShipPanelProps {
  customization: ButtonCustomization;
}

const showPWAModal = signal(false);

export default function ShipPanel({ customization }: ShipPanelProps) {
  const action = resolveButtonAction(customization);
  const exportCustomization = compactCustomizationForExport(customization);

  const validateReady = (): string | null => {
    if (action.mode === "webhook" && !sanitizeWebhookUrl(action.webhookUrl)) {
      return "Add a valid http(s) webhook URL in Action first.";
    }
    if (action.mode === "link" && !sanitizeActionLinkUrl(action.linkUrl)) {
      return "Add a valid link or shortcut URL in Action first.";
    }
    return null;
  };

  const handleOpenPWA = () => {
    const issue = validateReady();
    if (issue) {
      toast.error(issue);
      playSound.error();
      return;
    }
    playSound.primaryClick();
    showPWAModal.value = true;
  };

  const handleExport = async (type: "html" | "share") => {
    const issue = validateReady();
    if (issue) {
      toast.error(issue);
      playSound.error();
      return;
    }

    const exporter = new ButtonExporter();

    try {
      playSound.primaryClick();
      hapticService.buttonPress();

      if (type === "html") {
        const result = exporter.generateHTML(exportCustomization, {
          includeAI: action.mode === "voice",
          customPrompt: action.customPrompt,
        });
        const blob = new Blob([result.html], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = result.filename;
        a.click();
        URL.revokeObjectURL(url);
        toast.success("Standalone HTML downloaded");
      } else if (type === "share") {
        const shareUrl = `${globalThis.location.origin}/b/${
          encodeHostedButtonConfig(exportCustomization)
        }`;
        await navigator.clipboard.writeText(shareUrl);
        toast.success("Tiny app link copied");
      }

      playSound.success();
      hapticService.buttonSuccess();
    } catch (error) {
      toast.error(`Export failed: ${(error as Error).message}`);
      playSound.error();
      hapticService.generalError();
    }
  };

  return (
    <div class="space-y-3">
      <div>
        <h4 class="text-lg font-black text-gray-900 mb-1">Ship Your Button</h4>
        <p class="text-sm text-gray-600 mb-3">
          Turn this button into a home-screen app, a link, or a single HTML
          file.
        </p>

        <div class="space-y-2">
          <button
            onClick={handleOpenPWA}
            onMouseEnter={() => playSound.hover()}
            type="button"
            class="w-full h-12 px-6 rounded-2xl border-2 font-bold text-sm transition-all hover:shadow-md active:scale-95 bg-yellow-200 hover:bg-yellow-300 text-black"
            style={{
              borderColor: "rgba(0,0,0,0.85)",
              boxShadow: "4px 4px 0px rgba(0,0,0,0.85)",
            }}
          >
            Save to phone
          </button>

          <button
            onClick={() => handleExport("share")}
            onMouseEnter={() => playSound.hover()}
            type="button"
            class="w-full h-12 px-6 rounded-2xl border-2 font-bold text-sm transition-all hover:shadow-md active:scale-95 bg-yellow-200 hover:bg-yellow-300 text-black"
            style={{
              borderColor: "rgba(0,0,0,0.85)",
              boxShadow: "4px 4px 0px rgba(0,0,0,0.85)",
            }}
          >
            Copy app link
          </button>

          <button
            onClick={() => handleExport("html")}
            onMouseEnter={() => playSound.hover()}
            type="button"
            class="w-full h-12 px-6 rounded-2xl border-2 font-bold text-sm transition-all hover:shadow-md active:scale-95 bg-yellow-200 hover:bg-yellow-300 text-black"
            style={{
              borderColor: "rgba(0,0,0,0.85)",
              boxShadow: "4px 4px 0px rgba(0,0,0,0.85)",
            }}
          >
            Download standalone HTML
          </button>
        </div>
      </div>

      <div class="p-3 bg-yellow-50 rounded-xl border-2 border-yellow-300 text-xs sm:text-sm space-y-1.5 text-gray-800">
        <h5 class="font-black text-xs uppercase tracking-wide text-black/75">
          How it runs
        </h5>
        {action.mode === "voice"
          ? (
            <p class="font-medium leading-snug">
              <strong>Save to phone</strong>{" "}
              runs zero-key via ButtonSpa (20/day free).{" "}
              <strong>Standalone HTML</strong>{" "}
              works anywhere using your own OpenRouter key stored locally in the
              browser.
            </p>
          )
          : (
            <p class="font-medium leading-snug text-emerald-900">
              <strong>100% self-contained.</strong>{" "}
              Works as a phone app or dropped onto any static site with zero
              ButtonSpa server needed.
            </p>
          )}
      </div>

      <PWAShareModal
        isOpen={showPWAModal.value}
        onClose={() => showPWAModal.value = false}
        customization={exportCustomization}
      />
    </div>
  );
}
