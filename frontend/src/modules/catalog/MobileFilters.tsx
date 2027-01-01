"use client";
import { T } from "@/shared/language";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";
import { Button } from "@/shared/ui/button";

export default function MobileFilters({ children, count }: { children: React.ReactNode; count: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button className="w-full rounded-[10px] bg-white"><SlidersHorizontal size={16} /><T en="Filters &amp; sort" vi="Lọc và sắp xếp" />{count > 0 && " (" + count + ")"}</Button>
        </DialogTrigger>
        <DialogContent className="filter-drawer top-auto bottom-0 translate-y-0 max-w-full rounded-b-none pb-[max(24px,env(safe-area-inset-bottom))]">
          <DialogTitle><T en="Filters &amp; sort" vi="Lọc và sắp xếp" /></DialogTitle>
          <DialogDescription className="sr-only"><T en="Choose an option to update the shop." vi="Chọn bộ lọc để cập nhật kết quả." /></DialogDescription>
          <div onClick={event => {
            if ((event.target as Element).closest("a")) setOpen(false);
          }}>{children}</div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
