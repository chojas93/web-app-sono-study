import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import type { Topic } from "@/src/data/types";
import { INK_W, type InkNote } from "@/src/store/my-notes";
import { strokePoints } from "@/src/utils/ink";

type Item = { section: { id: string; title: string }; text: string; ink?: InkNote };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Handwriting as inline SVG, cropped to just below the lowest stroke so blank pad space isn't printed.
function inkSvg(page: InkNote, paper: string) {
  const bottom = Math.max(...page.strokes.flatMap((s) => strokePoints(s.d, 40).map((p) => p[1] + s.width)));
  const h = Math.min(page.h, Math.ceil(bottom + 30));
  const paths = [...page.strokes.filter((s) => s.color.startsWith("rgba(")), ...page.strokes.filter((s) => !s.color.startsWith("rgba("))]
    .map((s) => `<path d="${s.d}" stroke="${s.color}" stroke-width="${s.width}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`)
    .join("");
  return `<svg class="ink" style="background:${paper}" viewBox="0 0 ${INK_W} ${h}" xmlns="http://www.w3.org/2000/svg">${paths}</svg>`;
}

function notesHtml(topic: Topic, items: Item[], paper: string) {
  const date = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  const body = items
    .map(
      ({ section, text, ink }) => `<section>
  <h2>${esc(section.title)}</h2>
  ${text ? `<p class="text">${esc(text).replace(/\n/g, "<br/>")}</p>` : ""}
  ${ink ? inkSvg(ink, paper) : ""}
</section>`,
    )
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<style>
  @page { margin: 18mm 16mm; }
  body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1A1918; }
  header { border-bottom: 2px solid #1A1918; padding-bottom: 8px; margin-bottom: 18px; }
  header small { color: #6B6B6B; letter-spacing: 1px; text-transform: uppercase; font-size: 11px; }
  h1 { font-size: 24px; margin: 4px 0 2px; }
  header p { margin: 0; color: #6B6B6B; font-size: 12px; }
  section { margin-bottom: 22px; }
  h2 { font-size: 16px; margin: 0 0 8px; }
  .text { font-size: 13px; line-height: 1.55; margin: 0 0 10px; white-space: normal; }
  .ink { width: 100%; height: auto; border: 1px solid #DDD; border-radius: 6px; display: block; break-inside: avoid; }
</style></head><body>
<header><small>Sono Study · My notes</small><h1>${esc(topic.title)}</h1><p>${items.length} section${items.length === 1 ? "" : "s"} · ${date}</p></header>
${body}
</body></html>`;
}

// Save/share (phone, tablet) or print (web: the browser's print dialog has "Save as PDF") one chapter's notes.
export async function exportChapterNotes(topic: Topic, items: Item[], paper: string) {
  const html = notesHtml(topic, items, paper);
  if (Platform.OS === "web") {
    // expo-print on web only prints the current page, so print the notes from their own tab/frame
    // (the browser's print dialog offers "Save as PDF").
    const win = window.open("", "_blank");
    if (win) {
      win.document.write(html.replace("</body>", "<script>window.onload=()=>setTimeout(()=>window.print(),300)</script></body>"));
      win.document.close();
      return;
    }
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
    document.body.appendChild(frame);
    frame.contentDocument?.write(html);
    frame.contentDocument?.close();
    setTimeout(() => {
      frame.contentWindow?.print();
      setTimeout(() => frame.remove(), 60000);
    }, 300);
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: `${topic.title} notes` });
  } else {
    await Print.printAsync({ uri });
  }
}
