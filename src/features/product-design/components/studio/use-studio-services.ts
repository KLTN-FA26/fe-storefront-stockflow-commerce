"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react";

import { createSizer, createSurfaces, type FontRegistry } from "../../engine";
import { DESIGN_STATUS_META } from "../../lifecycle";
import { templateOf } from "../../selectors";
import type { Design, DesignAsset, DesignDocumentRecord, PrintConfig } from "../../types";
import { createCanvasExportRenderer, type ExportRenderer } from "./export-renderer";
import { STUDIO_ANNOUNCEMENTS, useStudioAnnouncer } from "./studio-announcer";
import type { StudioServices } from "./studio-context";
import { createStudioKit } from "./studio-kit";
import { releaseScratchLayer } from "./studio-paint";
import { useTextEditingState } from "./text-editing";
import { useAssetImages } from "./use-asset-images";
import { useDesignFontCodes } from "../../queries";
import { useAutosave } from "./use-autosave";
import { useArtworkForm } from "./use-artwork-form";
import { useEditor } from "./use-editor";
import { useImageInks, withWhiteGrounds } from "./use-image-inks";
import { useOneInkDesign } from "./use-one-ink-design";
import { useOneInkFiles } from "./use-one-ink-files";
import { useStatusFollow } from "./use-status-follow";
import { useStudioFonts } from "./use-studio-fonts";
import { normalizeInks } from "../../engine/document/inks";

export type StudioWorkspaceProps = {
  design: Design;
  /** The stored document the editor opens with; autosave starts from its version. */
  record: DesignDocumentRecord;
  /** The variant's print configuration: its template, with the limits of its file rules, is the studio's. */
  printConfig: PrintConfig;
  assets: readonly DesignAsset[];
  fonts: FontRegistry;
  productPhoto?: ReactNode;
  onServices?: ((services: StudioServices) => void) | undefined;
  exportRenderer?: ExportRenderer | undefined;
  /** The product's 3D file failed or took too long: a draft is not opened (`ProductPictureProvider`). */
  onModelFailed?: (() => void) | undefined;
};

/**
 * The loaded studio's editor and everything its panels share (`StudioServices`): the template of
 * the print configuration, the surfaces, images, fonts, autosave, the status follow and the export
 * renderer. A design that is not a DRAFT is read-only (spec §6.4): nothing is saved.
 */
export function useStudioServices(props: StudioWorkspaceProps) {
  const { design, printConfig, fonts } = props;
  // The file rules decide the upload limits, the DPI floor and the formats (ruling R20). It changes with what it is
  // made of only: another read of the same product must not build the surfaces and the 3D view anew.
  const { template: printed, fileRules } = printConfig;
  const template = useMemo(
    () => templateOf({ template: printed, fileRules }),
    [printed, fileRules],
  );
  const { status } = design;
  const readOnly = !DESIGN_STATUS_META[status].editable;
  // A v2 document upgraded by the BE (a print choice made on a v1) has an empty ink list: filled in here (FE-02 §A4).
  const editor = useEditor({ template, document: normalizeInks(props.record.document), readOnly });
  const [kit] = useState(() => createStudioKit(template, editor));
  const { measure, images, layerCache, repaint, livePreview, viewerRef } = kit;
  // The cup is laid out as the chosen print method asks (RECT_MEDIAN or the sector): the same u and v either way, so
  // switching the method redraws the wall without moving an element. Layers rasterised on the old form go with it.
  const form = useArtworkForm(editor, printConfig.printOptions);
  const surfaces = useMemo(() => createSurfaces(template, form), [template, form]);
  useEffect(() => () => layerCache.clear(), [surfaces, layerCache]);
  const sizer = useMemo(() => createSizer(fonts, measure), [fonts, measure]);
  const assets = useMemo(
    () => new Map(props.assets.map((asset) => [asset.assetId, asset])),
    [props.assets],
  );

  // BE-18: if the font list cannot be read, the registry alone decides: the studio is not blocked.
  const servedFontCodes = useDesignFontCodes().data ?? null;
  const fontState = useStudioFonts({ fonts, editor, surfaces, repaint });
  const { status: loadStatus, retryFailed: retryImages } = useAssetImages({
    designId: design.id,
    editor,
    assets,
    images,
    repaint,
  });
  const stageRef = useRef<HTMLDivElement>(null);
  const { announcement, announce } = useStudioAnnouncer();
  const autosave = useAutosave(design, editor, {
    stored: props.record,
    onSaved: () => announce(STUDIO_ANNOUNCEMENTS.saved),
    readOnly, // never saved; a design that leaves DRAFT shows what is stored
  });
  const { ownMove: ownStatusMove } = useStatusFollow(design);
  const {
    flush,
    setVersion,
    resume,
    conflict,
    latestState,
    storedChecksum,
    knownVersion,
    storeShown,
  } = autosave;
  const textEditing = useTextEditingState(editor);
  const client = useQueryClient();
  const readings = useImageInks({
    designId: design.id,
    editor,
    template,
    printOptions: printConfig.printOptions,
    readOnly,
    announce,
  });
  const assetStatus = useMemo(() => withWhiteGrounds(loadStatus, readings), [loadStatus, readings]);
  useOneInkDesign({ editor, template, images, readOnly });
  const oneInkFiles = useOneInkFiles({
    designId: design.id,
    editor,
    template,
    surfaces,
    images,
    readOnly,
  });
  // The review files are drawn on real canvases unless a test hands its own renderer in.
  const exportRenderer = useMemo(
    () =>
      props.exportRenderer ??
      createCanvasExportRenderer({
        ...kit,
        surfaces,
        editor,
        template,
        model3d: printConfig.model3d,
        sizer,
        fonts,
        designId: design.id,
        client,
      }),
    [
      props.exportRenderer,
      kit,
      surfaces,
      editor,
      template,
      printConfig,
      sizer,
      fonts,
      design.id,
      client,
    ],
  );

  const services = useMemo<StudioServices>(
    () => ({
      editor,
      template,
      surfaces,
      sizer,
      fonts,
      servedFontCodes,
      measure,
      images,
      assets,
      design,
      status,
      readOnly,
      printConfig,
      announce,
      assetStatus,
      retryImages,
      oneInkFiles,
      fontStatus: fontState.status,
      layerCache,
      repaint,
      livePreview,
      autosave: {
        flush,
        setVersion,
        resume,
        conflict,
        latestState,
        storedChecksum,
        knownVersion,
        storeShown,
      },
      ownStatusMove,
      stageRef,
      viewerRef,
      exportRenderer,
    }),
    [
      editor,
      template,
      surfaces,
      sizer,
      fonts,
      servedFontCodes,
      measure,
      images,
      assets,
      design,
      status,
      readOnly,
      printConfig,
      announce,
      assetStatus,
      retryImages,
      oneInkFiles,
      fontState.status,
      layerCache,
      repaint,
      livePreview,
      flush,
      setVersion,
      resume,
      conflict,
      latestState,
      storedChecksum,
      knownVersion,
      storeShown,
      ownStatusMove,
      viewerRef,
      exportRenderer,
    ],
  );
  const reportServices = useEffectEvent((next: StudioServices) => props.onServices?.(next));
  useEffect(() => reportServices(services), [services]);
  // The paints share one composite canvas at module level: let its bitmap go with the studio.
  useEffect(() => releaseScratchLayer, []);

  return { services, autosave, announcement, textEditing, fontsReady: fontState.ready };
}
