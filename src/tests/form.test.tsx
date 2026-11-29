import { it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { Form } from "@src/shared/components/Form";
import { Input } from "@src/shared/components/Input";
import { Button } from "@src/shared/components/Button";
it("validates fields before submitting", async () => {
  const submit = vi.fn();
  const Example = () => {
    const methods = useForm({
      defaultValues: { name: "" },
      resolver: yupResolver(
        yup.object({ name: yup.string().required("Name is required") }),
      ),
    });
    return (
      <Form methods={methods} onSubmit={submit}>
        <Input name="name" label="Name" />
        <Button htmlType="submit">Save</Button>
      </Form>
    );
  };
  render(<Example />);
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Name is required",
  );
  expect(submit).not.toHaveBeenCalled();
  await userEvent.type(screen.getByLabelText("Name"), "Alex");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(submit).toHaveBeenCalledWith({ name: "Alex" }, expect.anything());
});
