import Image from "next/image";

import { PRINT_METHODS, type MethodProcess } from "@/content/pages/print-methods";

const MARKS: Readonly<Record<MethodProcess, string>> = {
  SCREEN: "/print/mark-screen.webp",
  DRY_OFFSET: "/print/mark-dry-offset.webp",
  OFFSET: "/print/mark-offset.webp",
  FLEXO: "/print/mark-flexo.webp",
};

/**
 * The opening of the print-method page: one picture, printed four ways and seen close, so the choice between flat
 * colour and tone is made by looking. The pictures are drawings of each process, not photographs; they are multiplied
 * onto the paper, which is the page's ground in both themes.
 */
export function PrintMarks() {
  const { title, summary, marks, methods } = PRINT_METHODS;
  return (
    <header className="bg-stock-paper text-stock-ink">
      <div className="mx-auto flex min-h-[clamp(36rem,calc(100svh-var(--header-h)),50rem)] max-w-[100rem] flex-col justify-between px-10 pt-7 pb-5">
        <div className="text-center">
          <h1 className="heading-serif text-[4.5rem] leading-[5rem]">{title}</h1>
          <p className="text-read mx-auto mt-1 max-w-[52rem] text-pretty">{summary[0]}</p>
        </div>
        <ul className="grid grid-cols-4 gap-x-6">
          {methods.map((method) => (
            <li key={method.code} className="text-center">
              <Image
                src={MARKS[method.code]}
                alt={`${marks.subject}, ${method.name.toLowerCase()}`}
                width={900}
                height={1000}
                priority
                sizes="25vw"
                className="mx-auto h-auto w-full max-w-[max(18rem,44svh)] mix-blend-multiply"
              />
              <p className="heading-serif mt-2 text-[1.75rem] leading-9">{method.name}</p>
              <p className="mx-auto mt-0.5 max-w-[21rem] text-[0.9375rem] leading-6 text-balance">
                {method.suits}
              </p>
            </li>
          ))}
        </ul>
        <p className="text-note text-center opacity-80">{marks.note}</p>
      </div>
    </header>
  );
}
