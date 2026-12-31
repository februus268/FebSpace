import PaymentReturn, { type ReturnProps } from "@/modules/checkout/Return";

export default function Cancel(props: ReturnProps) {
  return <PaymentReturn {...props} cancelled />;
}
