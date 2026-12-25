import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { LinkedPicture } from "../linked-picture";

const PHOTO = "/print/product-cup-kraft.webp";
const link = { isPending: false, isError: false, isFetching: false, data: PHOTO };
const view = { alt: "Ảnh 1 · Ly kraft", mode: "full", sizes: "100vw" } as const;
/** Stands for the glass: a control of its own round the picture. */
const glass = (picture: React.ReactNode) => <button type="button">{picture}</button>;

describe("LinkedPicture", () => {
  it("says so where the file does not load, and asks for a fresh link", async () => {
    const refetch = vi.fn();
    const { rerender } = render(
      <LinkedPicture {...view} glass={glass} link={{ ...link, refetch }} />,
    );
    fireEvent.error(screen.getByRole("img", { name: view.alt }));
    expect(screen.getByText("Chưa tải được ảnh này.")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    // The one control there is the way to ask again: no glass over a picture that is not there.
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("img", { name: view.alt })).toBeInTheDocument();

    // A link that ran out, and the fresh one that took its place.
    fireEvent.error(screen.getByRole("img", { name: view.alt }));
    rerender(
      <LinkedPicture {...view} glass={glass} link={{ ...link, refetch, isFetching: true }} />,
    );
    expect(screen.getByRole("status", { name: "Đang tải ảnh…" })).toBeInTheDocument();
    rerender(
      <LinkedPicture {...view} glass={glass} link={{ ...link, refetch, data: `${PHOTO}?2` }} />,
    );
    expect(screen.getByRole("img", { name: view.alt })).toBeInTheDocument();
  });

  it("says so when there is no link at all, a video by its name", () => {
    const none = { ...link, isError: true, data: undefined };
    const { rerender } = render(<LinkedPicture {...view} video link={none} />);
    expect(screen.getByText("Chưa tải được video này.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    // A tile is a button already: a mark, and no button in it.
    rerender(<LinkedPicture {...view} mode="thumb" link={{ ...none, refetch: vi.fn() }} />);
    expect(screen.getByRole("img", { name: "Chưa tải được ảnh này." })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
