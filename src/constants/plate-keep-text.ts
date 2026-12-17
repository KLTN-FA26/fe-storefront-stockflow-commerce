/** "Khuôn lưu đến" (BE CustomerPlateKeep): a day only, never a cost. */
export const PLATE_KEEP_TEXT = {
  keptUntil: (day: string) => `Khuôn lưu đến ${day}`,
  expired: (day: string) => `Hết hạn lưu khuôn ${day}`,
} as const;
