// ===================================================================
// PWA SHARE MODAL - One-click sharing with local SVG QR (zero third-party leak)
// ===================================================================

import { signal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import qrcode from "qrcode-generator";
import { ButtonCustomization } from "../types/customization.ts";
import { playSound } from "../utils/audio/soundMapping.ts";
import { hapticService } from "../utils/audio/hapticService.ts";
import { toast } from "./Toast.tsx";
import { encodeHostedButtonConfig } from "../utils/export/hostedConfigCodec.ts";

interface PWAShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  customization: ButtonCustomization;
}

const pwaUrl = signal<string>("");
const isGenerating = signal<boolean>(false);
const qrSvgDataUrl = signal<string>("");

function makeLocalQrDataUrl(text: string): string {
  // Type 0 auto-selects the smallest QR version that fits the URL.
  const qr = qrcode(0, "L");
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const margin = 2;
  const total = count + margin * 2;
  let paths = "";
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) {
        paths += `M${c + margin},${r + margin}h1v1h-1z`;
      }
    }
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#fffef7"/><path d="${paths}" fill="#1e1714"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default function PWAShareModal({
  isOpen,
  onClose,
  customization,
}: PWAShareModalProps) {
  const customizationKey = JSON.stringify(customization);

  const generatePWA = (options: { quiet?: boolean } = {}) => {
    isGenerating.value = true;

    if (!options.quiet) {
      playSound.primaryClick();
    }

    try {
      const urlSafeId = encodeHostedButtonConfig(customization);
      const baseUrl = globalThis.location.origin;
      const url = `${baseUrl}/b/${urlSafeId}`;

      pwaUrl.value = url;
      qrSvgDataUrl.value = makeLocalQrDataUrl(url);

      if (!options.quiet) {
        playSound.success();
        hapticService.buttonSuccess();
        toast.success("Tiny app link ready");
      }
    } catch (error) {
      console.error("PWA generation error:", error);
      toast.error("Failed to generate PWA");
      playSound.error();
    } finally {
      isGenerating.value = false;
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    pwaUrl.value = "";
    qrSvgDataUrl.value = "";
    isGenerating.value = false;

    generatePWA({ quiet: true });
  }, [isOpen, customizationKey]);

  if (!isOpen) return null;

  const copyLink = () => {
    navigator.clipboard.writeText(pwaUrl.value);
    playSound.success();
    hapticService.buttonSuccess();
    toast.success("Link copied");
  };

  const openOnPhone = () => {
    globalThis.open(pwaUrl.value, "_blank", "noopener,noreferrer");
  };

  return (
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-modal-title"
    >
      <div
        class="bg-[#fffef7] rounded-3xl max-w-lg w-full max-h-[88vh] overflow-y-auto border-4 border-[#1e1714]"
        style={{ boxShadow: "8px 8px 0px #1e1714" }}
      >
        {/* Header */}
        <div class="bg-[#F4C0D5] border-b-4 border-[#1e1714] p-5 text-[#1e1714]">
          <div class="flex justify-between items-start gap-3">
            <div>
              <h2
                id="pwa-modal-title"
                class="text-2xl font-black leading-tight"
              >
                Save as Tiny App
              </h2>
              <p class="text-sm font-bold text-[#1e1714]/75 mt-1">
                Give this button its own home screen icon.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              class="shrink-0 w-10 h-10 rounded-xl border-2 border-[#1e1714] bg-[#fffef7] text-[#1e1714] text-lg font-black hover:bg-[#FFF3B8] active:scale-95 transition-all"
              style={{ boxShadow: "2px 2px 0px #1e1714" }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Content */}
        <div class="p-6">
          {isGenerating.value
            ? (
              <div class="text-center py-12">
                <p class="text-[#1e1714]/75 font-black">Packing tiny app...</p>
              </div>
            )
            : pwaUrl.value
            ? (
              <div class="space-y-5">
                {/* Local SVG QR Code */}
                <div class="text-center">
                  <div
                    class="bg-[#fffef7] border-3 border-[#1e1714] rounded-2xl p-3 inline-block"
                    style={{ boxShadow: "4px 4px 0px #1e1714" }}
                  >
                    <img
                      src={qrSvgDataUrl.value}
                      alt="QR code to open this button on your phone"
                      class="w-52 h-52 mx-auto"
                    />
                  </div>
                  <p class="mt-2 text-xs font-bold text-[#1e1714]/65">
                    Generated locally in your browser — scan to open on your
                    phone.
                  </p>
                </div>

                {/* URL Display */}
                <div class="bg-[#fbf1e4] border-2 border-[#1e1714]/25 rounded-xl p-3 font-mono text-xs break-all max-h-24 overflow-y-auto text-[#1e1714]/85">
                  {pwaUrl.value}
                </div>

                {/* Action Buttons */}
                <div class="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={copyLink}
                    class="py-3.5 bg-[#1e1714] text-[#fffef7] rounded-2xl border-2 border-[#1e1714] font-black hover:bg-black/85 active:scale-95 transition-all"
                  >
                    Copy link
                  </button>

                  <button
                    type="button"
                    onClick={openOnPhone}
                    class="py-3.5 bg-[#D4E6A8] text-[#1e1714] rounded-2xl border-2 border-[#1e1714] font-black hover:bg-[#c5dc92] active:scale-95 transition-all"
                  >
                    Open button
                  </button>
                </div>

                {/* Simple Install Steps */}
                <div class="p-3.5 bg-[#fbf1e4] rounded-2xl border-2 border-[#1e1714]/30 text-sm space-y-1 text-[#1e1714]">
                  <p class="text-xs font-black uppercase tracking-wide text-[#1e1714]/70 mb-1">
                    Install steps
                  </p>
                  <div>
                    <span class="font-black">iPhone:</span>{" "}
                    Open in Safari → Share → Add to Home Screen
                  </div>
                  <div>
                    <span class="font-black">Android:</span>{" "}
                    Open in Chrome → Menu (⋮) → Install app
                  </div>
                </div>
              </div>
            )
            : (
              <div class="text-center py-12">
                <p class="text-[#1e1714]/75 font-bold">
                  Could not build tiny app link.
                </p>
                <button
                  type="button"
                  onClick={() => generatePWA()}
                  class="mt-4 px-6 py-2 bg-[#1e1714] text-[#fffef7] rounded-xl font-black"
                >
                  Try Again
                </button>
              </div>
            )}
        </div>
      </div>
    </div>
  );
}
