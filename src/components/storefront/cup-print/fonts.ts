import { Hanken_Grotesk } from "next/font/google";

/** Lists `vietnamese` among its subsets in Google's own metadata. */
const sans = Hanken_Grotesk({ subsets: ["latin", "vietnamese"], preload: false });

export const CUP_FACE = sans.style.fontFamily;

/** A canvas does not fetch a face by itself: wait for this before the first drawing. */
export async function loadCupFace(): Promise<void> {
  await document.fonts.load(`650 40px ${CUP_FACE}`, "StockFlow Trà Đường Phố ƯỚẾỘẴ");
}
