"use client";
import { Label, T, useVietnamese } from "@/shared/language";
import { NumberTicker } from "@/shared/magicui/number-ticker";
import { useToast } from "@/shared/ui/toast";
import { Card as Panel } from "@/shared/ui/card";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";
import { useEffect, useState, type FormEvent } from "react";
import { sendContact } from "./send";
import { topics, validateContact, type Contact } from "./contact";
import { ArrowRight, ArrowUpRight, Copy, Mail } from "lucide-react";
import Link from "next/link";
import { email } from "@/shared/brand";
const questions = [
  [
    "Where is my download link?",
    "Delivered directly to your registered email along with your PDF receipt (no public download links).",
    "/account/orders",
  ],
  [
    "Can I get a refund?",
    "No refunds are issued once the digital file and PDF receipt have been emailed, unless the file is corrupted.",
    "/policies#section2",
  ],
  [
    "Can I use a document in client work?",
    "Personal use only. Contact us before using a document in client work.",
    "/policies#section3",
  ],
  [
    "How do I get a new version?",
    "Download the latest version from My orders at no extra cost.",
    "/account/orders",
  ],
  ["Which payment methods work?", "Instant VietQR bank transfer via PayOS.", "/shop"],
];
export default function About({ published }: { published: number | null }) {
  const notify = useToast();
  const [copied, setCopied] = useState(false);
  const [contact, setContact] = useState<Contact>({
    name: "", email: "", topic: "Order Support", message: "",
  });
  const [errors, setErrors] = useState<ReturnType<typeof validateContact>>({});
  const vi = useVietnamese();
  const [status,setStatus] = useState("");
  const [busy,setBusy] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  function update<K extends keyof Contact>(key: K, value: Contact[K]) {
    setContact(previous => ({ ...previous, [key]: value }));
    setErrors(previous => ({ ...previous, [key]: undefined }));
    setStatus("");
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const issues = validateContact(contact);
    setErrors(issues);
    setStatus("");
    const first = Object.keys(issues)[0];
    if (first) {
      const field = event.currentTarget.elements.namedItem(first);
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const result = await sendContact(contact);
      setStatus(result);
      if (result === "sent") setContact(previous => ({...previous,message:""}));
    } catch { setStatus("failed"); }
    finally { setBusy(false); }
  }

  return (
    <>
      <div className="grid lg:grid-cols-[824fr_436fr] gap-5 mt-4">
        <Panel asChild>
          <article className="p-2">
            <img
              src="/art/about-0.svg?v=2"
              alt="A collection of templates and notes by Februus"
              className="w-full rounded-xl bg-soft"
            />
            <div className="p-4 sm:p-8">
              <h1 className="sm:text-[44px] max-w-[640px]">
                <T en="Why I started FebSpace" vi="Vì sao mình tạo FebSpace" />
              </h1>
              <div className="mt-6 mb-8 space-y-4 text-base leading-7 text-subtle max-w-[670px]">
                <p>
                  <T en="FebSpace began as a folder of study notes and templates I kept for myself. Friends asked for copies, so I cleaned them up and gave them a proper home." vi="FebSpace bắt đầu từ thư mục ghi chú và biểu mẫu mình tự dùng. Khi bạn bè hỏi xin, mình sắp xếp lại để mọi người dễ tìm hơn." />
                </p>
                <p>
                  <T en="I still work the same way. I use each document before I sell it, I keep it short, and I fix it when a reader finds a mistake." vi="Mình dùng thử từng tài liệu trước khi đăng bán, viết ngắn gọn và sửa lỗi khi bạn đọc góp ý." />
                </p>
              </div>
              <div className="grid sm:grid-cols-3 gap-4 border-t border-line pt-6">
                {[
                  [published ?? "—", published === 1 ? "Document published" : "Documents published"],
                  ["100%", "Automated email delivery"],
                  ["Free", "Lifetime updates"],
                ].map(([value, label]) => (
                  <div key={label}>
                    <strong className="block text-3xl mb-1">{typeof value === "number" ? <NumberTicker value={value} /> : <Label text={String(value)} />}</strong>
                    <span className="note"><Label text={String(label)} /></span>
                  </div>
                ))}
              </div>
            </div>
          </article>
        </Panel>
        <div className="grid gap-5">
          <Panel asChild>
            <section className="pad">
              <div className="between flex-wrap">
                <h3><T en="Get in touch" vi="Liên hệ" /></h3>
                <span className="row note">
                  <Mail size={16} />
                  <T en="Email support" vi="Email hỗ trợ" />
                </span>
              </div>
              {email ? (
                <div className="between gap-2 border border-line rounded-2xl pl-3 p-2 my-3">
                  <a className="min-w-0 break-all" href={"mailto:" + email}>{email}</a>
                  <Button
                    className="!bg-soft shrink-0"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(email);
                        setCopied(true);
                        notify(vi ? "Đã sao chép email." : "Support email copied.");
                      } catch {
                        window.prompt("Copy email", email);
                      }
                    }}
                  >
                    <Copy size={16} />
                    <span aria-live="polite">{vi ? (copied ? "Đã sao chép!" : "Sao chép") : (copied ? "Copied!" : "Copy")}</span>
                  </Button>
                </div>
              ) : <p className="note my-4"><T en="Email support is currently unavailable." vi="Email hỗ trợ tạm thời chưa có." /></p>}
              <div className="row">
                {["GitHub", "LinkedIn"].map((name) => (
                  <Button asChild key={name}>
                    <a
                      className="flex-1 !justify-between max-sm:px-2"
                      href={"https://" + name.toLowerCase() + ".com/"}
                    >
                      {name}
                      <ArrowUpRight size={16} />
                    </a>
                  </Button>
                ))}
              </div>
            </section>
          </Panel>
          <Panel asChild>
            <section className="pad">
              <h3 className="mb-3"><T en="Quick answers" vi="Câu hỏi thường gặp" /></h3>
              {questions.map(([q, a, url]) => (
                <Link
                  href={url}
                  key={q}
                  className="between border-t border-line py-4"
                >
                  <div>
                    <Label text={q} />
                    <p className="note mt-1"><Label text={a} /></p>
                  </div>
                  <ArrowRight size={16} />
                </Link>
              ))}
            </section>
          </Panel>
        </div>
      </div>
      <Panel asChild>
        <section className="grid lg:grid-cols-[320px_minmax(0,1fr)] gap-8 mt-5 p-5 sm:p-10">
          <div>
            <h2><T en="Send a message" vi="Gửi tin nhắn" /></h2>
            <p className="text-subtle mt-4 text-base max-w-[265px]">
              <T en="Send your message here. I’ll reply by email." vi="Gửi tin nhắn tại đây. Mình sẽ trả lời qua email." />
            </p>
          </div>
          <form className="grid min-w-0 gap-6" noValidate onSubmit={send}>
            <div className="grid sm:grid-cols-2 gap-4">
              <label>
                <T en="Name" vi="Họ và tên" />
                <Input required name="name" maxLength={100} autoComplete="name" placeholder={vi ? "Họ và tên" : "Your name"}
                  value={contact.name} onChange={e => update("name", e.target.value)}
                  aria-invalid={!!errors.name} aria-describedby={errors.name ? "name-error" : undefined} />
                {errors.name && <span className="text-red-700 text-sm" role="alert" id="name-error"><Label text={errors.name} /></span>}
              </label>
              <label>
                Email
                <Input required type="email" name="email" maxLength={254} autoComplete="email" placeholder="you@example.com"
                  value={contact.email} onChange={e => update("email", e.target.value)}
                  aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} />
                {errors.email && <span className="text-red-700 text-sm" role="alert" id="email-error"><Label text={errors.email} /></span>}
              </label>
            </div>
            <fieldset>
              <legend className="mb-2"><T en="Topic" vi="Chủ đề" /></legend>
              <div className="row flex-wrap">
                {topics.map(topic => (
                  <Button key={topic} type="button" aria-pressed={contact.topic === topic}
                    onClick={() => update("topic", topic)}>
                    <Label text={topic} />
                  </Button>
                ))}
              </div>
              {errors.topic && <p className="text-red-700 text-sm" role="alert">{errors.topic}</p>}
            </fieldset>
            <label>
              <T en="Message" vi="Nội dung" />
              <Textarea required className="h-[156px]" name="message" maxLength={4000}
                value={contact.message} onChange={e => update("message", e.target.value)}
                aria-invalid={!!errors.message} aria-describedby={errors.message ? "message-error" : undefined}
                placeholder={vi ? "Mô tả yêu cầu và mã đơn nếu có." : "Tell us how we can help. Include your order ID if you have one."} />
              {errors.message && <span className="text-red-700 text-sm" role="alert" id="message-error"><Label text={errors.message} /></span>}
            </label>
            <div className="between flex-wrap gap-3">
              <span className="note"><T en="Your email is used only to reply to you." vi="Email của bạn chỉ dùng để trả lời tin nhắn." /></span>
              <Button type="submit" loading={busy} variant="default"><T en="Send message" vi="Gửi tin nhắn" /></Button>
            </div>
            {status && <p role="status" className="rounded-xl bg-soft p-4">
              {status === "sent" ? (vi ? "Đã gửi tin nhắn. FebSpace sẽ trả lời qua email." : "Message sent. We’ll reply by email.")
                : status === "limited" ? (vi ? "Bạn đã gửi nhiều yêu cầu. Vui lòng thử lại sau." : "Too many messages. Try again later.")
                : (vi ? "Không gửi được. Vui lòng thử lại hoặc liên hệ " : "Unable to send. Try again or contact ") + email}
            </p>}
          </form>
        </section>
      </Panel>
    </>
  );
}
