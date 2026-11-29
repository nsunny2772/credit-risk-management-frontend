import { Button as AntButton, type ButtonProps } from "antd";
import clsx from "clsx";
import styles from "./button.module.scss";
export const Button = ({
  htmlType = "button",
  className,
  loading,
  ...props
}: ButtonProps) => (
  <AntButton
    {...props}
    htmlType={htmlType}
    loading={loading}
    aria-busy={Boolean(loading)}
    className={clsx(styles.button, className)}
  />
);
