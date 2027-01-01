import { cookies } from "next/headers";

export async function vietnamese() {
  return (await cookies()).get("febspace_lang")?.value !== "en";
}
