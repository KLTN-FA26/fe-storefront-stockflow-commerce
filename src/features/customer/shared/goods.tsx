import { goodsName } from "@/lib/domain/goods-name";
import { useOrderFace, type OrderFace } from "@/lib/orders/face";

function nameOf(face: OrderFace | undefined): string | null {
  if (!face) return null;
  const [designName, productName, variantName, sku] = face.said;
  return goodsName({ designName, productName, variantName }) ?? sku ?? null;
}

/** An order as the customer knows it, by its goods: their picture, for `GoodsPicture`, and what they are called. */
export function useGoods(orderId: string, enabled = true) {
  const { data, isPending } = useOrderFace(orderId, enabled);
  return {
    picture: { said: data?.said ?? [], src: data?.src, pending: isPending },
    name: nameOf(data),
  };
}
type Goods = ReturnType<typeof useGoods>;

/**
 * What the goods are called, or the order's number where they cannot be told. A bar until that is known: a number that
 * turned into a name under the customer's eyes would read as two things.
 */
export function GoodsName({ goods, orderNumber }: { goods: Goods; orderNumber: string }) {
  if (!goods.picture.pending) return goods.name ?? `Đơn ${orderNumber}`;
  return (
    <>
      <span className="sr-only">Đơn {orderNumber}</span>
      <span
        aria-hidden="true"
        className="bg-bg-muted inline-block h-[0.75em] w-[9em] max-w-full rounded-[var(--r-sm)]"
      />
    </>
  );
}

/** Whether the order's number still has to be said beside them. */
export const isNamed = ({ name, picture }: Goods) => name !== null || picture.pending;
