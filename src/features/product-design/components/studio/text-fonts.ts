import type { BriefFonts } from "../../engine";

/**
 * The text faces of the PDFs the studio writes (`public/print/fonts`, see its README); none when they cannot be
 * read.
 */
export async function loadTextFonts(): Promise<BriefFonts | null> {
  try {
    const [regular, bold] = await Promise.all(
      ["/print/fonts/NotoSans-Regular.ttf", "/print/fonts/NotoSans-Bold.ttf"].map(async (url) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`${url}: ${response.status}`);
        return new Uint8Array(await response.arrayBuffer());
      }),
    );
    return regular && bold ? { regular, bold } : null;
  } catch {
    return null;
  }
}
