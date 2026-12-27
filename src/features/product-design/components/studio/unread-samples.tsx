import { Alert } from "@/components/shared";

import { RetryButton } from "../design-list-states";

/** Where the samples would be, when the library could not be read. */
export const UnreadSamples = ({ retry, retrying }: { retry: () => void; retrying: boolean }) => (
  <div role="alert" className="flex flex-col items-start gap-2">
    <Alert tone="danger">Chưa tải được mẫu.</Alert>
    <RetryButton onRetry={retry} retrying={retrying} />
  </div>
);
