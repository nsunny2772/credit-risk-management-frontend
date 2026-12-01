import { Input as AntInput, type InputProps } from "antd";
import { Controller, useFormContext } from "react-hook-form";
import { FieldError } from "@src/shared/components/FieldError";
import styles from "./input.module.scss";
interface Props extends Omit<InputProps, "name"> {
  name: string;
  label: string;
}
export const Input = ({ name, label, id = name, ...props }: Props) => {
  const { control } = useFormContext();
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <div className={styles.field}>
          <label htmlFor={id}>{label}</label>
          <AntInput
            {...props}
            {...field}
            id={id}
            value={field.value ?? ""}
            status={fieldState.error ? "error" : undefined}
            aria-invalid={Boolean(fieldState.error)}
            aria-describedby={fieldState.error ? `${id}-error` : undefined}
          />
          <FieldError id={`${id}-error`} message={fieldState.error?.message} />
        </div>
      )}
    />
  );
};
