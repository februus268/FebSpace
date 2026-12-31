import PaymentReturn, { type ReturnProps } from "@/modules/checkout/Return";

export default function Success(props: ReturnProps) {
  return <PaymentReturn {...props} />;
}
