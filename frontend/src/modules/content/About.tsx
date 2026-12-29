"use client";
import { Card as Panel } from "@/shared/ui/card";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, Copy, Clock } from "lucide-react";
import Link from "next/link";
import { Footer, email } from "@/shared/brand";
const questions = [
  [
    "Where is my download link?",
    "In your receipt email and in your account.",
    "/account",
  ],
  [
    "Can I get a refund?",
    "Yes, within 14 days if you have not downloaded it.",
    "/policies#section2",
  ],
  [
    "Can I use a document in client work?",
    "Yes, with the commercial license.",
    "/policies#section3",
  ],
  [
    "How do I get a new version?",
    "Download it again from your library.",
    "/account",
  ],
  ["Which payment methods work?", "Bank QR, e-wallet and card.", "/checkout"],
];
export default function About() {
  const [copied, copy] = useState(false),
    [topic, choose] = useState("Order Support");
  return (
    <>
      <div className="grid lg:grid-cols-[824fr_436fr] gap-5 mt-4">
        <Panel asChild>
          <article className="p-[7px]">
            <img
              src="/art/about-0.svg"
              alt=""
              className="w-full rounded-xl bg-soft"
            />
            <div className="p-4 sm:p-8">
              <h1 className="sm:text-[44px] max-w-[640px]">
                Documents I made because
                <br /> I needed them first
              </h1>
              <div className="mt-6 mb-8 space-y-4 text-[17px] leading-[29px] text-subtle max-w-[670px]">
                <p>
                  FebSpace began as a folder of study notes and templates I kept
                  for myself. Friends asked for copies, so I cleaned them up and
                  gave them a proper home.
                </p>
                <p>
                  I still work the same way. I use each document before I sell
                  it, I keep it short, and I fix it when a reader finds a
                  mistake.
                </p>
              </div>
              <div className="grid sm:grid-cols-3 gap-4 border-t border-line pt-6">
                {[
                  ["Documents Published", "64", "notes, templates and kits"],
                  ["Happy Customers", "1,280", "since 2024"],
                  ["Update Policy", "$0", "for every new version"],
                ].map(([name, num, desc]) => (
                  <div key={name}>
                    {name}
                    <h1 className="mt-1">{num}</h1>
                    <p className="note">{desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </article>
        </Panel>
        <div className="grid gap-5">
          <Panel asChild>
            <section className="pad">
              <div className="between">
                <h3>Get in touch</h3>
                <span className="row rounded-full px-4 border min-h-8 note">
                  <Clock size={14} className="text-brand" />
                  Reply in &lt; 24h
                </span>
              </div>
              <div className="between flex-wrap border border-line rounded-full pl-4 p-1.5 my-3">
                <a href={"mailto:" + email}>{email}</a>
                <Button
                  className="!bg-soft"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(email);
                      copy(true);
                    } catch {
                      window.prompt("Copy email", email);
                    }
                  }}
                >
                  <Copy size={14} />
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
              <div className="row">
                {["GitHub", "LinkedIn"].map((name) => (
                  <Button asChild key={name}>
                    <a
                      className="flex-1 !justify-between"
                      href={"https://" + name.toLowerCase() + ".com/"}
                    >
                      {name}
                      <ArrowUpRight size={14} />
                    </a>
                  </Button>
                ))}
              </div>
            </section>
          </Panel>
          <Panel asChild>
            <section className="pad">
              <h3 className="mb-3">Quick answers</h3>
              {questions.map(([q, a, url]) => (
                <Link
                  href={url}
                  key={q}
                  className="between border-t border-line py-[17px]"
                >
                  <div>
                    {q}
                    <p className="note mt-1">{a}</p>
                  </div>
                  <ArrowRight size={16} />
                </Link>
              ))}
            </section>
          </Panel>
        </div>
      </div>
      <Panel asChild>
        <section className="grid lg:grid-cols-[320px_1fr] gap-8 mt-5 px-5 sm:px-10 py-12">
          <div>
            <h2>Send a message</h2>
            <p className="text-subtle mt-4 text-[17px] max-w-[265px]">
              I read every message myself and answer by email.
            </p>
          </div>
          <form
            className="grid gap-6"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              location.href =
                "mailto:" +
                email +
                "?subject=" +
                encodeURIComponent(topic) +
                "&body=" +
                encodeURIComponent(
                  data.get("message") +
                    "\n" +
                    data.get("name") +
                    " · " +
                    data.get("email"),
                );
            }}
          >
            <div className="grid sm:grid-cols-2 gap-4">
              <label>
                Name
                <Input required name="name" placeholder="Your name" />
              </label>
              <label>
                Email
                <Input
                  required
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                />
              </label>
            </div>
            <fieldset>
              <legend className="mb-2">Topic</legend>
              <div className="row flex-wrap">
                {["Order Support", "License Upgrade", "Custom Request"].map(
                  (t) => (
                    <Button
                      key={t}
                      type="button"
                      aria-pressed={topic === t}
                      onClick={() => choose(t)}
                    >
                      {t}
                    </Button>
                  ),
                )}
              </div>
            </fieldset>
            <label>
              Message
              <Textarea
                required
                className="h-[156px]"
                name="message"
                placeholder="What went wrong? Add your order ID if you have it."
              />
            </label>
            <div className="between flex-wrap">
              <span className="note">
                Your email is used only to reply to you.
              </span>
              <Button variant="default">Send Message</Button>
            </div>
          </form>
        </section>
      </Panel>
      <Footer />
    </>
  );
}
