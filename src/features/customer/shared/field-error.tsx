/** What is wrong with a field, or with the form as a whole, said where it is and at once. */
export function FieldError({ id, message }: { id?: string; message?: string | undefined }) {
  return message ? (
    <p id={id} role="alert" className="text-note text-danger-ink text-pretty">
      {message}
    </p>
  ) : null;
}
