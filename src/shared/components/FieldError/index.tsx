export const FieldError = ({
  id,
  message,
}: {
  id: string;
  message?: string;
}) =>
  message ? (
    <span id={id} role="alert">
      {message}
    </span>
  ) : null;
