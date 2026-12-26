"use client";

import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";

import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { isRemoteImage } from "@/lib/remote-image";

import { useDownloadLink } from "../../queries";
import type { SampleLogo } from "../../samples/pieces";
import type { DesignAsset } from "../../types";
import { ImageDropzone } from "../image-dropzone";
import { ImageLibrary } from "./image-library";
import { ProjectLibraryImages } from "./project-library-images";
import { useSampleActions, useSamplesState, useSamplesStore } from "./samples-context";
import { useStudio } from "./studio-context";
import { useAddImageFile } from "./use-add-image-file";
import { haveProxy } from "./use-asset-images";
import { acceptedFormatNames, acceptedFormats } from "./use-asset-upload";
import { useLibraryPlacement } from "./use-library-placement";

/** The logo of the samples: added, changed for another one, taken away. */
export function SampleLogoField() {
  const logo = useSamplesState((state) => state.words.logo);
  const store = useSamplesStore();
  const { say } = useSampleActions();
  const [isOpen, setOpen] = useState(false);
  const chooser = useRef<HTMLButtonElement>(null);
  /** Asks for a logo; what it is given counts as long as no other one was asked for since. */
  const askLogo = () => {
    const turn = store.getState().logosAsked + 1;
    store.setState({ logosAsked: turn });
    return (next: SampleLogo | null) => {
      if (store.getState().logosAsked !== turn) return;
      say({ logo: next });
      setOpen(false);
    };
  };
  return (
    <div className="flex min-h-11 items-center pr-1 pl-3">
      <span className="text-ink-secondary w-19 shrink-0 text-sm">Logo</span>
      <Popover open={isOpen} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            ref={chooser}
            type="button"
            variant="ghost"
            aria-label={logo ? "Đổi logo" : "Thêm logo"}
            className="text-accent h-11 min-w-0 flex-1 justify-start gap-2 rounded-[var(--r-md)] px-2"
          >
            {logo ? (
              <>
                <LogoPicture assetId={logo.assetId} />
                Đổi
              </>
            ) : (
              "Thêm logo"
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          side="right"
          align="start"
          aria-label="Chọn logo"
          className="bg-bg-surface max-h-(--radix-popover-content-available-height) gap-4 overflow-y-auto rounded-[var(--r-lg)] p-[var(--card-pad)]"
        >
          <LogoSources onAsk={askLogo} />
        </PopoverContent>
      </Popover>
      {logo ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Bỏ logo"
          title="Bỏ logo"
          className="size-11 rounded-[var(--r-md)]"
          onClick={() => {
            askLogo()(null);
            // This button goes with the logo.
            chooser.current?.focus();
          }}
        >
          <X aria-hidden />
        </Button>
      ) : null}
    </div>
  );
}

function LogoPicture({ assetId }: { assetId: string }) {
  const { design } = useStudio();
  const src = useDownloadLink(design.id, assetId, true).data?.url;
  return (
    <span className="bg-bg-subtle relative size-8 shrink-0 overflow-hidden rounded-[var(--r-sm)]">
      {src ? (
        <Image
          src={src}
          alt=""
          fill
          unoptimized={isRemoteImage(src)}
          sizes="2rem"
          className="object-contain p-0.5"
        />
      ) : null}
    </span>
  );
}

/**
 * Where a logo comes from: a file, or an image the customer has already given the project, or this design. `onAsk` is
 * called as soon as one is chosen, and answers what takes it once it is stored.
 */
function LogoSources({ onAsk }: { onAsk: () => (asset: DesignAsset) => void }) {
  const { design, images, template } = useStudio();
  const client = useQueryClient();
  const { store, busy, error, forget } = useAddImageFile();
  const library = useLibraryPlacement();
  const isWaiting = busy || library.pending;
  const problem = error ?? library.refusal;

  const takeStored = async (asset: DesignAsset) => {
    const take = onAsk();
    forget();
    await haveProxy({ client, designId: design.id, images }, asset.assetId);
    take(asset);
  };
  const takeFile = (file: File) => {
    library.clearRefusal();
    void store(file, onAsk());
  };
  const takeFromProject = (itemId: string) => {
    const take = onAsk();
    forget();
    void library.take(itemId, (asset) => {
      take(asset);
      return null;
    });
  };
  return (
    <>
      <ImageDropzone
        accept={acceptedFormats(template)}
        hint={`${acceptedFormatNames(template).join(", ")}, tối đa ${template.maxFileSizeMb} MB`}
        disabled={isWaiting}
        onFile={takeFile}
      />
      {isWaiting ? (
        <p role="status" className="text-ink-secondary text-sm">
          Đang tải ảnh lên…
        </p>
      ) : null}
      {problem ? (
        <div role="alert">
          <Alert tone="danger">{problem}</Alert>
        </div>
      ) : null}
      {design.project ? (
        <ProjectLibraryImages
          project={design.project}
          disabled={isWaiting}
          onPlace={takeFromProject}
        />
      ) : (
        <ImageLibrary
          designId={design.id}
          disabled={isWaiting}
          onPick={(asset) => void takeStored(asset)}
        />
      )}
    </>
  );
}
