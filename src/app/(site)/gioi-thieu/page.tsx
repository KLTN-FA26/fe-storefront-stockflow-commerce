import { SellerDetails } from "@/features/site-info";
import { ReadingPage } from "@/components/storefront/content";
import { ABOUT } from "@/content/pages/about";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/gioi-thieu", ABOUT);

export default function AboutPage() {
  return (
    <ReadingPage
      content={ABOUT}
      cover={{
        src: "/landing/real/s8a-aerial-roof.webp",
        alt: "Nhà xưởng của công ty lúc chiều tối, xe tải đang rời cửa kho",
        position: "50% 62%",
      }}
      slots={{
        seller: () => <SellerDetails />,
      }}
    />
  );
}
