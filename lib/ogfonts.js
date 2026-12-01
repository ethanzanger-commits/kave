// Brand fonts for generated share images (Young Serif, Instrument Sans). Falls back to the default font if a file can't be read.
export async function ogFonts() {
  try {
    const get = (f) => fetch(new URL("./fonts/" + f, import.meta.url)).then((r) => r.arrayBuffer());
    const [serif, sans, sansBold] = await Promise.all([get("young-serif.woff"), get("instrument-sans-400.woff"), get("instrument-sans-600.woff")]);
    return [{ name: "Young Serif", data: serif, weight: 400, style: "normal" }, { name: "Instrument Sans", data: sans, weight: 400, style: "normal" }, { name: "Instrument Sans", data: sansBold, weight: 600, style: "normal" }];
  } catch { return []; }
}
