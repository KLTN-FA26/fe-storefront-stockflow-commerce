"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import {
  asPlaced,
  placedDpi,
  readGround,
  removeGround,
  type ImageElement,
  type PrintAreaCode,
} from "../../engine";
import { REMOVE_BACKGROUND_LABELS as L } from "../../remove-background-labels";
import { cutoutFile, readCutoutImage } from "./cutout-image";
import { replaceImage } from "./image-actions";
import { STUDIO_ANNOUNCEMENTS } from "./studio-announcer";
import { useStudio } from "./studio-context";
import { downloadAsset } from "./use-asset-images";
import { useAssetPicker } from "./use-asset-upload";

const BYTES_PER_MB = 1024 * 1024;
/** An image made smaller to be cut keeps this many times the product's least resolution, where it sits. */
const KEPT_DPI = 2;

/**
 * Lets the page paint ("Đang xóa nền…") before the thread is taken for a second. By the clock: in a tab gone to the
 * background no animation frame comes.
 */
const PAINT_MS = 50;
const nextPaint = () => new Promise<void>((resolve) => setTimeout(resolve, PAINT_MS));

/**
 * The cut of a placed image: its stored file (not the smaller copy the stage shows, which has less noise and fewer
 * pixels), the ground read on it, a preview at the settings chosen, and `apply` - cut, stored as a new PNG, put in the
 * image's place. Only this placement changes; the name and the size on the product stay, and one printed in one ink is
 * cut as the customer placed it and stays in that ink. `apply` answers whether it was done; a result that comes after
 * the dialog closed is dropped.
 */
export function useCutout(code: PrintAreaCode, element: ImageElement) {
  const { design, editor, surfaces, template, announce } = useStudio();
  const client = useQueryClient();
  const { pick, error: uploadError } = useAssetPicker();
  const [chosen, setChosen] = useState<number | null>(null);
  const [inside, setInside] = useState(false);
  const [takeShadow, setShadow] = useState(true);
  const [applying, setApplying] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => void (open.current = false);
  }, []);

  const placed = asPlaced(element);
  const source = useQuery({
    queryKey: ["design-cutout", design.id, placed.assetId],
    queryFn: async ({ signal }) => {
      const file = await downloadAsset(client, design.id, placed.assetId, signal);
      const dpi = placedDpi(placed, surfaces.byCode[code]);
      const image = await readCutoutImage(file, (KEPT_DPI * template.minDpi) / dpi);
      return { ...image, ground: readGround(image.full) };
    },
    // Tens of megabytes of pixels: held while the dialog is open, and a retry is the customer's.
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
    structuralSharing: false,
  });

  const ground = source.data?.ground;
  const shadow = takeShadow && ground?.kind === "plain" && !ground.greyShapes;
  const strength = chosen ?? (ground?.kind === "plain" ? ground.strength : 0);
  const shownStrength = useDeferredValue(strength);
  const preview = useMemo(
    () =>
      source.data?.ground.kind === "plain"
        ? removeGround(source.data.preview, {
            colour: source.data.ground.colour,
            strength: shownStrength,
            inside,
            shadow,
          })
        : null,
    [source.data, shownStrength, inside, shadow],
  );

  const run = async (): Promise<string | null> => {
    if (source.data?.ground.kind !== "plain") return L.failed;
    const { full, ground } = source.data;
    const cut = removeGround(full, { colour: ground.colour, strength, inside, shadow });
    if (cut.painted === 0) return L.nothingLeft;
    const file = await cutoutFile(cut.image, element.name || "anh");
    if (file.size > template.maxFileSizeMb * BYTES_PER_MB)
      return L.tooLarge(template.maxFileSizeMb);
    if (!open.current) return null;
    const asset = await pick(file);
    if (!asset || !open.current) return null; // `uploadError` says why
    const keep = ({ name, widthMm, heightMm }: ImageElement) => ({ name, widthMm, heightMm });
    if (!replaceImage(editor, code, element, asset, keep)) return L.changed;
    announce(STUDIO_ANNOUNCEMENTS.backgroundRemoved);
    return "";
  };
  const apply = async (): Promise<boolean> => {
    setApplying(true);
    setProblem(null);
    await nextPaint();
    const answer = await run().catch(() => L.failed);
    if (answer === "") return true;
    setProblem(answer);
    setApplying(false);
    return false;
  };

  return {
    source,
    ground,
    preview,
    strength,
    setStrength: setChosen,
    inside,
    setInside,
    takeShadow,
    setShadow,
    apply,
    applying,
    error: problem ?? uploadError,
  };
}
