/** One handler that runs `first`, then `second`: each decides for itself whether the event is its own. */
export const both =
  <E>(first: (event: E) => void, second: (event: E) => void) =>
  (event: E) => {
    first(event);
    second(event);
  };
