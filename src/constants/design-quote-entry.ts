/**
 * "Xin báo giá" on an approved design in no project (UX round 3, K3): only a project asks a quote
 * (BE PR #560), so the customer picks a project or makes one, the design joins it, and the
 * project's quote request opens.
 */
export const DESIGN_QUOTE_ENTRY_LABELS = {
  cta: "Xin báo giá",
  ctaFor: (design: string) => `Xin báo giá: ${design}`,
  title: "Xin báo giá",
  description: (design: string) => design,
  projectsLabel: "Dự án đang mở",
  designCount: (count: number) => `${count} bản thiết kế`,
  choose: "Chọn dự án này",
  chooseFor: (project: string) => `Chọn dự án ${project}`,
  choosing: "Đang thêm...",
  noProjects: "Chưa có dự án đang mở.",
  newProject: "Hoặc tạo dự án mới",
  newProjectName: "Tên dự án",
  newProjectPlaceholder: "Ví dụ: Bộ ly quán Nhà Mình",
  create: "Tạo dự án và tiếp tục",
  creating: "Đang tạo...",
  nameRequired: "Nhập tên dự án để tạo mới.",
  cancel: "Huỷ",
} as const;
