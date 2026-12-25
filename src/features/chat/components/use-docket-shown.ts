import { useLocalStorage } from "usehooks-ts";

import { STORAGE_KEYS } from "@/constants/storage-keys";

/**
 * Whether the docket lies beside the talk (owner, 2026-12-05: it can be put away, and stays away). Shown on the server
 * and in the first render; the stored choice is read after mount, so nothing differs while the page comes alive.
 */
export function useDocketShown() {
  const [collapsed, setCollapsed] = useLocalStorage<boolean>(
    STORAGE_KEYS.storefrontChatPanelCollapsed,
    false,
    { initializeWithValue: false },
  );
  return [!collapsed, (shown: boolean) => setCollapsed(!shown)] as const;
}
