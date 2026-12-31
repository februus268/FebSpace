"use client";

import { useFormStatus } from "react-dom";
import { Button } from "./button";

export function SubmitButton({ children, pendingLabel, ...props }: React.ComponentProps<typeof Button> & {
  pendingLabel: string;
}) {
  const { pending } = useFormStatus();
  return <Button {...props} type="submit" loading={pending}>{pending ? pendingLabel : children}</Button>;
}
