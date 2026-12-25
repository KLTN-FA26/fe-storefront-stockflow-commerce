/**
 * An address on a narrow line: it breaks after a comma, so the name of a ward or a city is not cut in two. A part wider
 * than the line still wraps within itself.
 */
export function AddressText({ children }: { children: string }) {
  const parts = children.split(/,\s+/);
  return parts.map((part, index) => {
    const last = index === parts.length - 1;
    return (
      // The place in the address is what a part is: two of them may read the same.
      <span key={index}>
        <span className="inline-block">
          {part}
          {last ? null : ","}
        </span>
        {last ? null : " "}
      </span>
    );
  });
}
