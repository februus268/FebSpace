"use client";
import { Label, useVietnamese, T } from "@/shared/language";

import { ReviewPanel, type ReviewProps } from "./Reviews";

import Link from "next/link";
import { CalendarDays, ChevronDown, FileText, KeyRound, Mail } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";

import { categories, type Product } from "./data";
import { ProductPreview } from "./ProductPreview";

function Overview({ item, format }: { item: Product; format?: string }) {
  const date = new Intl.DateTimeFormat(useVietnamese() ? "vi-VN" : "en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });
  const specs = [
    { icon: FileText, label: "Document", value: format || categories[item.category] },
    { icon: Mail, label: "Delivery", value: "Email & My orders" },
    { icon: CalendarDays, label: "Last updated", value: date.format(new Date(item.updatedAt)) },
    { icon: KeyRound, label: "License", value: <Link href="/policies#section3" className="underline underline-offset-4 decoration-line"><T en="Personal" vi="Cá nhân" /></Link> },
  ];
  return (
    <>
      <h2><T en="Document details" vi="Thông tin tài liệu" /></h2>
      <dl className="mt-6 grid grid-cols-2 gap-y-6 sm:grid-cols-4">
        {specs.map(({ icon: Icon, label, value }) => (
          <div key={label} className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 pr-2 sm:not-first:border-l sm:not-first:pl-5 lg:not-first:pl-8">
            <Icon size={18} className="mt-1 row-span-2 text-subtle max-[380px]:hidden" />
            <dt className="text-subtle max-[380px]:col-span-full"><Label text={label} /></dt>
            <dd className="font-medium sm:text-base max-[380px]:col-span-full">{typeof value === "string" ? <Label text={value} /> : value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

const questions = [
  ["How do I get my document?", <><T en="Once your order is complete, check your email or open" vi="Sau khi đơn hoàn tất, kiểm tra email hoặc mở" /> <Link className="text-brand" href="/account/orders"><T en="My orders" vi="Đơn hàng" /></Link> <T en="to download your document." vi="để tải tài liệu." /></>],
  ["Can I download it again?", "Yes. Sign in with the account you used for your order and open My orders."],
  ["Can I share my copy?", <><T en="The" vi="Với" /> <Link href="/policies#section3" className="text-brand"><T en="personal license" vi="giấy phép cá nhân" /></Link> <T en="covers one person. You can print your copy for yourself. Sharing or reselling the file is not allowed." vi="bạn có thể in để sử dụng riêng. Không được chia sẻ hoặc bán lại." /></>],
] as const;

export function ProductInfo({ item, reviews, owned, mine, customer, tab, select }: ReviewProps & {
  item: Product; tab: string; select: (value: string) => void;
}) {
  return (
    <Tabs id="document-info" value={tab} onValueChange={select} className="document-info scroll-mt-5">
      <TabsList variant="line" aria-label="Document information"
        className="w-full justify-between sm:justify-start sm:gap-10 p-0 border-b group-data-[orientation=horizontal]/tabs:h-12">
        {["Overview", "Contents", "Reviews", "FAQ"].map(label => (
          <TabsTrigger value={label} key={label}
            className="text-[13px] max-[380px]:text-xs max-[380px]:px-0 sm:text-base text-subtle motion-safe:transition-colors data-[state=active]:!text-brand"><Label text={label} /></TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="Overview"><Overview item={item} format={reviews?.format} /></TabsContent>
      <TabsContent value="Contents">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h2><T en="Inside this document" vi="Nội dung tài liệu" /></h2>
          {item.previewUrl && <ProductPreview src={item.previewUrl}
            sources={item.previewUrls?.length ? item.previewUrls : [item.previewUrl]} title={item.title} />}
        </div>
        {item.previewUrl && !item.previewIsPdf ? (
          <div className="mt-6 mx-auto grid max-w-3xl gap-6">
            {(item.previewUrls?.length ? item.previewUrls : [item.previewUrl]).map((src, index) => (
              <img key={src} src={src} alt={`${item.title} sample image ${index + 1}`}
                loading="lazy" className="block h-auto w-full border shadow-sm" />
            ))}
          </div>
        ) : (
          <p className="mt-4 max-w-prose text-base leading-7 whitespace-pre-wrap break-words">
            {item.description.replace(/^[-*] /gm, "• ").replace(/^> /gm, "")}
          </p>
        )}
      </TabsContent>
      <TabsContent value="Reviews">
        <ReviewPanel id={item.id} reviews={reviews} mine={mine} customer={customer} owned={owned} />
      </TabsContent>
      <TabsContent value="FAQ">
        <h2><T en="Frequently asked questions" vi="Câu hỏi thường gặp" /></h2>
        {questions.map(([question, answer]) => (
          <details className="group border-b py-4" key={question}>
            <summary className="flex items-center justify-between gap-3 min-h-8 font-medium text-base">
              <Label text={question} /><ChevronDown size={18} className="group-open:rotate-180" />
            </summary>
            <p className="max-w-prose text-subtle mt-2 leading-6">{typeof answer === "string" ? <Label text={answer} /> : answer}</p>
          </details>
        ))}
      </TabsContent>
    </Tabs>
  );
}
