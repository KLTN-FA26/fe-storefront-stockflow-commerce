import { onTone } from "@/constants/tones";
import { DELIVERY } from "@/content/pages/delivery";
import { cn } from "@/lib/cn";

import { Truck } from "../../truck";
import { Unbroken } from "../unbroken";
import { DeliveryRecord } from "./record";
import record from "./record.module.css";
import css from "./scene.module.css";

/**
 * A delivery, seen from the pavement: the company's truck comes to a stand under what it costs, drives off as the page
 * is scrolled, and where it stood stands the record the receiver signs. "Giao hàng" has become "Nhận hàng".
 */
export function DeliveryScene() {
  const { title, price, receive } = DELIVERY;
  return (
    <header {...onTone("ochre")} className={cn(css.scene, "bg-bg-surface text-ink-primary")}>
      <span id={receive.id} className={css.landing} />
      <div className={css.stage}>
        <div className={cn(css.window, css.leaving)}>
          <div className={css.column}>
            <h1 className={cn("heading-page", css.words, css.title)}>{title}</h1>
            <p className={cn("heading-page text-ground-wine", css.words, css.price)}>
              <span className={cn("text-section text-ink-primary font-medium", css.fee)}>
                {price.label}
              </span>{" "}
              {price.value}
            </p>
            <p className={cn("text-lead", css.note)}>
              {price.note.map((sentence) => (
                <span key={sentence} className="block">
                  <Unbroken text={sentence} />{" "}
                </span>
              ))}
            </p>
            <Truck
              alt={DELIVERY.truck.alt}
              eager
              sizes="(min-aspect-ratio: 21/10) 60vw, 74vw"
              className={css.truck}
              rimClassName={css.rim}
            />
          </div>
        </div>
        <section aria-labelledby={`${receive.id}-title`} className={cn(css.window, css.behind)}>
          <div className={css.still}>
            <div className={css.column}>
              <h2
                id={`${receive.id}-title`}
                className={cn("heading-page", css.words, css.title, css.arrives)}
              >
                {receive.title}
              </h2>
              <p className={cn("text-lead text-balance", css.lead, css.arrives)}>{receive.lead}</p>
              <div className={record.receive}>
                <ol className="contents">
                  {receive.acts.map((act, index) => (
                    <li
                      key={act.name}
                      className={cn(record.act, css.arrives)}
                      style={{ gridRow: index + 2 }}
                    >
                      <h3 className={cn("heading-page text-chapter", record.name)}>{act.name}</h3>
                      <p className="text-read text-pretty">
                        <Unbroken text={act.text} />
                      </p>
                    </li>
                  ))}
                </ol>
                <DeliveryRecord />
              </div>
            </div>
          </div>
        </section>
      </div>
    </header>
  );
}
