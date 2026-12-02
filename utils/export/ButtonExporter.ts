// ===================================================================
// BUTTON EXPORTER - Clean export engine for ButtonSpa
// ===================================================================

import { ButtonCustomization } from "../../types/customization.ts";
import { ExportOptions, PWAManifest } from "./types.ts";
import { generateStandaloneHTML } from "./templates/html-standalone.ts";

interface ButtonExporterOptions extends ExportOptions {
  apiKey?: string;
  customPrompt?: string;
  manifestPath?: string;
  serviceWorkerPath?: string;
  icon192Path?: string;
  icon512Path?: string;
  appleTouchIconPath?: string;
}

export class ButtonExporter {
  customization: ButtonCustomization;
  customPrompt?: string;

  constructor(
    customization?: ButtonCustomization,
    options?: ButtonExporterOptions,
  ) {
    if (customization && !options) {
      this.customization = customization;
    } else if (options) {
      this.customization = customization!;
      this.customPrompt = options.customPrompt;
    } else {
      this.customization = {} as ButtonCustomization;
    }
  }

  // ===================================================================
  // HTML STANDALONE EXPORT - Self-contained file
  // ===================================================================

  generateHTML(
    customization: ButtonCustomization,
    options: ButtonExporterOptions = {},
  ) {
    this.customization = customization;
    this.customPrompt = options.customPrompt ?? this.customPrompt;

    const html = generateStandaloneHTML(customization, {
      includeAI: options.includeAI ?? true,
      customPrompt: options.customPrompt ?? this.customPrompt,
      customBranding: options.customBranding,
    });

    return {
      html,
      filename: this.generateFilename("html"),
    };
  }

  // ===================================================================
  // PWA MANIFEST & HOSTED HTML
  // ===================================================================

  generatePWAManifest(
    appName: string,
    options: {
      startUrl?: string;
      scope?: string;
      icon192?: string;
      icon512?: string;
      iconType?: string;
    } = {},
  ): PWAManifest {
    const themeColor = this.customization.appearance.fillType === "solid"
      ? this.customization.appearance.solidColor
      : this.customization.appearance.gradient.start;
    const icon192 = options.icon192 || "icon-192.png";
    const icon512 = options.icon512 || "icon-512.png";
    const iconType = options.iconType || "image/png";

    return {
      name: appName,
      short_name: appName.slice(0, 12),
      description: `ButtonSpa button app: ${appName}`,
      start_url: options.startUrl || "./",
      scope: options.scope || "./",
      display: "standalone",
      display_override: ["window-controls-overlay", "standalone", "minimal-ui"],
      background_color: "#f7f0e2",
      theme_color: themeColor,
      orientation: "portrait-primary",
      categories: ["productivity", "utilities"],
      lang: "en-US",
      dir: "ltr",
      icons: [
        {
          src: icon192,
          sizes: "192x192",
          type: iconType,
          purpose: "any",
        },
        {
          src: icon512,
          sizes: "512x512",
          type: iconType,
          purpose: "any",
        },
        {
          src: icon192,
          sizes: "192x192",
          type: iconType,
          purpose: "maskable",
        },
        {
          src: icon512,
          sizes: "512x512",
          type: iconType,
          purpose: "maskable",
        },
      ],
    };
  }

  generatePWAHTML(
    appName: string,
    options: ButtonExporterOptions,
  ): string {
    const manifestPath = options.manifestPath || "./manifest.json";
    const serviceWorkerPath = options.serviceWorkerPath || "./sw.js";
    const icon192Path = options.icon192Path || "./icon-192.png";
    const icon512Path = options.icon512Path || "./icon-512.png";
    const appleTouchIconPath = options.appleTouchIconPath || icon192Path;
    const safeAppName = escapeHTML(appName);
    const themeColorAttr = escapeHTML(
      this.customization.appearance.fillType === "solid"
        ? this.customization.appearance.solidColor
        : this.customization.appearance.gradient.start,
    );
    const baseHTML = generateStandaloneHTML(this.customization, {
      includeAI: options.includeAI ?? true,
      customPrompt: options.customPrompt ?? this.customPrompt,
      customBranding: options.customBranding,
      autoStart: options.autoStart,
      autoCopy: options.autoCopy,
      autoStopOnSilence: options.autoStopOnSilence,
      silenceDuration: options.silenceDuration,
      showInstallGuide: true,
    });
    const pwaAssetUrls = JSON.stringify([
      manifestPath,
      icon192Path,
      icon512Path,
      appleTouchIconPath,
    ]);

    return baseHTML.replace(
      "<head>",
      `<head>
    <!-- PWA Meta Tags -->
    <link rel="manifest" href="${manifestPath}">
    <meta name="theme-color" content="${themeColorAttr}">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="default">
    <meta name="apple-mobile-web-app-title" content="${safeAppName}">
    <link rel="apple-touch-icon" href="${appleTouchIconPath}">
    <link rel="apple-touch-icon" sizes="180x180" href="${appleTouchIconPath}">
    <link rel="apple-touch-icon" sizes="192x192" href="${icon192Path}">
    <link rel="apple-touch-icon" sizes="512x512" href="${icon512Path}">

    <!-- Service Worker Registration -->
    <script>
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
          navigator.serviceWorker.register('${serviceWorkerPath}')
            .then((registration) => {
              navigator.serviceWorker.ready.then((readyRegistration) => {
                const worker = readyRegistration.active || registration.active || navigator.serviceWorker.controller;
                worker?.postMessage({
                  type: 'CACHE_URLS',
                  urls: [window.location.href, ...${pwaAssetUrls}],
                });
              });
            })
            .catch(() => {});
        });
      }
    </script>`,
    );
  }

  private generateFilename(extension: string): string {
    const name = this.customization.content.value ||
      this.customization.content.label || "buttonspa-button";
    const timestamp = new Date().toISOString().slice(0, 10);
    return `${
      this.sanitizeFilename(name) || "buttonspa"
    }-${timestamp}.${extension}`;
  }

  private sanitizeFilename(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
  }
}

function escapeHTML(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return char;
    }
  });
}
