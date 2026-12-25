import { Closing } from "./closing";
import { Hills } from "./hills";
import { Terms } from "./terms";

/**
 * Everything under the film. It ends inside the printed ink of the visitor's cup, and from there the page is that
 * print at the size of the window, read from top to bottom as on the cup: the ink with its star, the hills, and on the
 * bare paper at their foot the visitor's name.
 */
export function Ending() {
  return (
    <>
      <Terms />
      <Hills />
      <Closing />
    </>
  );
}
