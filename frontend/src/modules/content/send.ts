"use server";

import { api, ApiError } from "@/lib/api";
import { topics, validateContact, type Contact } from "./contact";

export async function sendContact(input: Contact) {
  if (!input || !topics.includes(input.topic) || [input.name,input.email,input.message].some(v=>typeof v !== "string")
    || input.name.length>100 || input.email.length>254 || input.message.length>4000
    || Object.keys(validateContact(input)).length) return "invalid";
  const { name, email, topic, message } = input;
  try {
    await api("contact",{method:"POST",auth:false,body:{name,email,topic,message},signal:AbortSignal.timeout(35000)});
    return "sent";
  } catch(error) {
    return error instanceof ApiError && error.status===429 ? "limited" : "failed";
  }
}
