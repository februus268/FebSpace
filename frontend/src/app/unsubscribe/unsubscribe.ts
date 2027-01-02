"use server";
import { api } from "@/lib/api";
import { isId } from "@/modules/catalog/data";
export async function unsubscribe(key:string) {
  if (!isId(key)) return false;
  await api("growth/unsubscribe/"+key,{auth:false,method:"POST"});
  return true;
}
