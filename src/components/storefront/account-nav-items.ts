import {
  FileText,
  Images,
  Landmark,
  Lock,
  MapPin,
  Package,
  Undo2,
  UserRound,
  type LucideIcon,
} from "lucide-react";

import { STORE_ROUTES } from "@/constants";
import { PRINT_SAMPLE_LABELS } from "@/constants/print-samples";

export interface AccountNavItem {
  href: string;
  label: string;
  /** Short helper text; the compact sidebar renders one-line items and does not show it. */
  description: string;
  icon: LucideIcon;
  /** Only highlight on the exact path (the account home would otherwise match every child route). */
  exact?: boolean;
  /** A count the item carries: the print sample rounds waiting for the customer's answer. */
  badge?: "printSamples";
}

// Plain module (not "use client") so Server Components can read the list too.
export const accountNavItems: readonly AccountNavItem[] = [
  {
    href: STORE_ROUTES.account.home,
    label: "Hồ sơ của tôi",
    description: "Thông tin liên hệ",
    icon: UserRound,
    exact: true,
  },
  {
    href: STORE_ROUTES.account.quotes.list,
    label: "Báo giá",
    description: "Báo giá Sale gửi cho bạn",
    icon: FileText,
  },
  {
    href: STORE_ROUTES.printSamples.list,
    label: PRINT_SAMPLE_LABELS.navLabel,
    description: PRINT_SAMPLE_LABELS.navDescription,
    icon: Images,
    badge: "printSamples",
  },
  {
    href: STORE_ROUTES.account.orders.list,
    label: "Đơn hàng",
    description: "Theo dõi & lịch sử mua",
    icon: Package,
  },
  {
    href: STORE_ROUTES.account.contracts,
    label: "Hợp đồng",
    description: "Hợp đồng",
    icon: FileText,
  },
  {
    href: STORE_ROUTES.account.invoices,
    label: "Hoá đơn",
    description: "Hoá đơn điện tử",
    icon: FileText,
  },
  {
    href: STORE_ROUTES.account.payments,
    label: "Thanh toán",
    description: "Các đợt thanh toán theo hợp đồng",
    icon: Landmark,
  },
  {
    href: STORE_ROUTES.account.returns.list,
    label: "Trả hàng",
    description: "Yêu cầu trả hàng & hoàn tiền",
    icon: Undo2,
  },
  {
    href: STORE_ROUTES.account.addresses,
    label: "Sổ địa chỉ",
    description: "Địa chỉ giao hàng",
    icon: MapPin,
  },
  {
    href: STORE_ROUTES.account.security,
    label: "Bảo mật",
    description: "Mật khẩu & đăng nhập",
    icon: Lock,
  },
];

export const accountNavGroups = [
  {
    title: "Mua hàng",
    items: accountNavItems.filter(
      (item) =>
        item.href === STORE_ROUTES.account.quotes.list ||
        item.href === STORE_ROUTES.account.orders.list,
    ),
  },
  {
    title: "Giấy tờ & tiền",
    items: accountNavItems.filter(
      (item) =>
        item.href === STORE_ROUTES.account.payments ||
        item.href === STORE_ROUTES.account.contracts ||
        item.href === STORE_ROUTES.account.invoices,
    ),
  },
  {
    title: "Khác",
    items: accountNavItems.filter(
      (item) =>
        item.href !== STORE_ROUTES.account.quotes.list &&
        item.href !== STORE_ROUTES.account.orders.list &&
        item.href !== STORE_ROUTES.account.payments &&
        item.href !== STORE_ROUTES.account.contracts &&
        item.href !== STORE_ROUTES.account.invoices,
    ),
  },
] as const;
