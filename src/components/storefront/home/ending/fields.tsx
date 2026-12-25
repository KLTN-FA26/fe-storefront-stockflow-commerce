/** The fields of one colour, each a path of its own (curves.ts says why). */
export const Fields = ({
  className,
  paths,
}: {
  className: string | undefined;
  paths: readonly string[];
}) => (
  <g className={className}>
    {paths.map((path) => (
      <path key={path} d={path} />
    ))}
  </g>
);
