import Image from "next/image";

import { BRAND } from "@/constants";
import { DELIVERY } from "@/content/pages/delivery";
import { cn } from "@/lib/cn";

import { Buyer } from "../buyer";
import css from "./record.module.css";

/** The delivery record as it comes with the goods: made out to the visitor, and not a word of the receiver on it yet. */
export function DeliveryRecord() {
  const { record } = DELIVERY;
  const cartons = record.lines.reduce((sum, line) => sum + line.cartons, 0);
  const empty = <span className="sr-only">{record.blank}</span>;
  return (
    <figure
      data-sheet=""
      aria-label={`${record.title}. ${record.sample}`}
      className={cn(css.sheet, "text-ink-primary")}
    >
      <Image
        src="/print/delivery-record.webp"
        alt=""
        width={2063}
        height={1467}
        loading="eager"
        sizes="(min-aspect-ratio: 21/10) 46vw, 57vw"
        className={css.paper}
      />
      <div>
        <div className={css.bar}>
          <p className={cn("heading-page", css.form)}>{record.title}</p>
          <p className={css.small}>{record.sample}</p>
        </div>
        <p className={cn(css.small, css.today)}>{record.today}</p>
        <dl className={css.parties}>
          <div>
            <dt className={css.small}>{record.sender}</dt>
            <dd className="heading-page">{BRAND.shortName}</dd>
          </div>
          <div>
            <dt className={css.small}>{record.receiver}</dt>
            <dd>
              <Buyer
                anybody={record.anybody}
                size={1.9}
                room={23.5}
                unit="--s"
                className="block text-(--tried-ink)"
              />
            </dd>
          </div>
        </dl>
      </div>
      <table className={css.goods}>
        <thead>
          <tr>
            {record.head.map((cell) => (
              <th key={cell} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {record.lines.map((line) => (
            <tr key={line.goods}>
              <td>{line.goods}</td>
              <td className="tabular-nums">{line.cartons}</td>
              <td>{empty}</td>
            </tr>
          ))}
          <tr className={css.total}>
            <td>{record.total}</td>
            <td className="tabular-nums">{cartons}</td>
            <td>{empty}</td>
          </tr>
        </tbody>
      </table>
      <div>
        <p className="font-semibold">{record.state}</p>
        <ul className={css.states}>
          <li>
            <span aria-hidden="true" className={css.box} />
            {record.whole(cartons)}
          </li>
          <li className={css.differs}>
            <span aria-hidden="true" className={css.box} />
            {record.differs}
            <span aria-hidden="true" className={css.line} />
          </li>
        </ul>
      </div>
      <ul className={css.signatures}>
        {record.signatures.map((who) => (
          <li key={who}>
            <p className="font-semibold">{who}</p>
            <p className={css.small}>{record.sign}</p>
          </li>
        ))}
      </ul>
    </figure>
  );
}
