import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CaptionControls } from "../src/components/editor/CaptionMenu";
import { captionFontCSS, defaultCaptionFont } from "../kit/captionFonts.js";
import { captionFamilies, defaultCaptions, effectiveCaptionFont, validOverrides } from "../src/lib/styles/lookProfile";

test("caption controls and validation share the renderer's approved families", () => {
  const html = renderToStaticMarkup(createElement(CaptionControls, { value: defaultCaptions, onChange() {} }));
  assert.match(html, /Caption font/);
  assert.match(html, /<option value="Arial Black" selected=""/);
  assert.equal(html.match(/<option value=/g)?.length, captionFamilies.length);
  for (const font of captionFamilies) {
    assert.ok(html.includes('value="' + font + '"'));
    assert.ok(validOverrides({ captions: { font } }));
    assert.ok(captionFontCSS(font).includes(font));
  }
  const inherited = renderToStaticMarkup(
    createElement(CaptionControls, {
      value: defaultCaptions,
      inheritedFont: "Georgia",
      onChange() {},
    }),
  );
  assert.match(inherited, /<option value="Georgia" selected=""/);
});

test("legacy and untrusted settings use the original canvas font and fixed local fallbacks", () => {
  const legacy = '75px "Arial Black", "Arial-Black", Arial, sans-serif';
  assert.equal(captionFontCSS(undefined), legacy);
  assert.equal(captionFontCSS("Georgia"), 'bold 75px Georgia, "Times New Roman", serif');
  assert.equal(captionFontCSS("Courier New"), 'bold 75px "Courier New", Courier, monospace');
  for (const font of [null, {}, ["Arial"], 1, "", "__proto__", "constructor", "Unknown", "Arial, serif", "</script>"]) {
    assert.equal(validOverrides({ captions: { font } }), false);
    assert.equal(captionFontCSS(font), legacy);
  }
  const candidates = ["Missing", " geORGia ", "Arial"].map((family) => ({ family, weight: "" }));
  assert.equal(effectiveCaptionFont(defaultCaptions, candidates.slice(0, 1)), defaultCaptionFont);
  assert.equal(effectiveCaptionFont(defaultCaptions, candidates), "Georgia");
  assert.equal(effectiveCaptionFont({ ...defaultCaptions, font: "Impact" }, candidates), "Impact");
});

test("the scene uses the chosen face for caption bounds and drawing", async (t) => {
  Object.assign(globalThis, { CAPTION_STYLE: { font: "Courier New", size: "Large" } });
  t.after(() => {
    Reflect.deleteProperty(globalThis, "CAPTION_STYLE");
  });
  const { captionBounds, drawCaption } = await import("../kit/captions.js");
  const measured: string[] = [];
  const canvas = {
    font: "",
    save() {},
    restore() {},
    translate() {},
    scale() {},
    strokeText() {},
    fillText() {},
    measureText() {
      measured.push(this.font);
      return { width: 125, actualBoundingBoxAscent: 50, actualBoundingBoxDescent: 10 };
    },
  };
  captionBounds(canvas, "A line");
  drawCaption(canvas, "A line");
  assert.deepEqual(measured, Array(2).fill('bold 90px "Courier New", Courier, monospace'));
});

test("a caption can highlight one word at its measured position, including punctuation", async () => {
  const { drawCaption } = await import("../kit/captions.js");
  const fills: [string, number, string][] = [];
  const canvas = {
    fillStyle: "",
    save() {},
    restore() {},
    translate() {},
    scale() {},
    strokeText() {},
    measureText(text: string) {
      return { width: text.length * 12 };
    },
    fillText(text: string, x: number) {
      fills.push([text, x, this.fillStyle]);
    },
  };
  drawCaption(canvas, "ONE MORE INCH.", false, { index: 2, color: "#e0242c" });
  assert.equal(fills.length, 2);
  assert.deepEqual(fills[1], ["INCH.", fills[0][1] + 12 * "ONE MORE ".length, "#e0242c"]);
});

test("invalid and missing sizes keep 75px, approved sizes change the export stamp", async () => {
  const { captionStyle } = await import("../src/lib/core/server");
  const { frameSettings } = await import("../src/lib/scene/cinematic");
  for (const size of [undefined, null, 80, "constructor", ["Large"], "500px"]) {
    assert.equal(captionStyle({ size })?.size, undefined);
    assert.match(captionFontCSS("Arial", size), /75px/);
  }
  const keys = new Set<string>();
  for (const [size, px] of [
    ["Small", 60],
    ["Medium", 75],
    ["Large", 90],
    ["Extra large", 105],
  ]) {
    const captions = captionStyle({ size });
    assert.equal(captions?.size, size);
    assert.ok(captionFontCSS("Georgia", captions?.size).includes(px + "px"));
    keys.add(frameSettings({ style: "", captions }).cacheKey);
  }
  assert.equal(keys.size, 4);
});
