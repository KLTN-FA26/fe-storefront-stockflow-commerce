import { useId } from "react";

import css from "./radio-line.module.css";

/** One choice out of a few: the browser's own radio buttons, lettered. */
export function RadioLine<Value extends string | number>({
  legend,
  options,
  value,
  words = String,
  onPick,
}: {
  legend: string;
  options: readonly Value[];
  value: Value;
  words?: (value: Value) => string;
  onPick: (value: Value) => void;
}) {
  const name = useId();
  return (
    <fieldset className={css.line}>
      <legend className="sr-only">{legend}</legend>
      {options.map((each) => (
        <label key={each} data-words={words(each)} className="text-support">
          <input
            type="radio"
            name={name}
            checked={each === value}
            onChange={() => onPick(each)}
            className="sr-only"
          />
          {words(each)}
        </label>
      ))}
    </fieldset>
  );
}
