export const topics = ["Order Support", "License Upgrade", "Custom Request"] as const;
export type Topic = (typeof topics)[number];
export type Contact = { name: string; email: string; topic: Topic; message: string };

export function validateContact({ name, email, topic, message }: Contact) {
  const errors: Partial<Record<keyof Contact, string>> = {};
  if (!name.trim() || /[\r\n]/.test(name)) errors.name = "Enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = "Enter a valid email address.";
  if (!topics.includes(topic)) errors.topic = "Choose a support topic.";
  if (!message.trim()) errors.message = "Enter your message.";
  return errors;
}

export function supportMailto(recipient: string, contact: Contact) {
  const name = contact.name.trim();
  const subject = `[FebSpace - ${contact.topic}] Support from ${name}`;
  const body = [contact.message.trim(), "", name, contact.email.trim()].join("\n").replace(/\r?\n/g, "\r\n");
  return `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
