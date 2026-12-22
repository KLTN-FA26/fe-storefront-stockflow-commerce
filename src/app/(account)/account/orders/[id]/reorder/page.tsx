import { ReorderPage } from "./reorder-page";

export default async function OrderReorderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="max-w-3xl">
      <ReorderPage orderId={id} />
    </div>
  );
}
