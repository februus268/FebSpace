"use client";
import { T } from "@/shared/language";

import { useEffect, useState } from "react";
import { Expand, ZoomIn, ZoomOut, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";

function PreviewFile({ src, title }: { src: string; title: string }) {
  const [file, setFile] = useState<{ url: string; pdf: boolean }>();
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let url: string | undefined;
    async function load() {
      const result = await fetch(src, { signal: controller.signal, redirect: "error" });
      if (!result.ok) throw new Error("Preview unavailable");
      const blob = await result.blob();
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setFile({ url, pdf: blob.type === "application/pdf" });
    }
    load().catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [src, attempt]);

  if (failed) return (
    <div className="grid min-h-52 place-content-center gap-4 text-center">
      <p role="alert"><T en="Preview unavailable." vi="Không tải được bản xem trước." /></p>
      <Button onClick={() => { setFailed(false); setFile(undefined); setAttempt(n => n + 1); }}><T en="Try again" vi="Thử lại" /></Button>
    </div>
  );
  if (!file) return <p role="status" className="grid min-h-52 place-items-center"><T en="Loading preview…" vi="Đang tải bản xem trước…" /></p>;
  if (file.pdf) return <iframe title={title} src={file.url} className="h-[min(74dvh,calc(94dvh-140px))] w-full" />;
  return (
    <div className="relative bg-soft">
      <div className="max-h-[min(74dvh,calc(94dvh-140px))] overflow-auto overscroll-contain">
        <img src={file.url} alt={title + " preview"} onError={() => setFailed(true)}
          className={zoom ? "block w-[180%] max-w-none" : "block h-auto w-full"} />
      </div>
      <Button className="absolute bottom-3 right-3 shadow" size="icon" onClick={() => setZoom(!zoom)}
        aria-label={zoom ? "Zoom out" : "Zoom in"}>
        {zoom ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
      </Button>
    </div>
  );
}

export function ProductPreview({ src, sources = [src], title }: {
  src: string; sources?: string[]; title: string;
}) {
  const [page, setPage] = useState(0);
  const current = sources[page] ?? src;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button className="rounded-[10px] px-5 min-h-11"><Expand size={18} /> <T en="Open preview" vi="Xem trước" />{sources.length > 1 && ` (${sources.length})`}</Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}
        overlayClassName="bg-black/60 backdrop-blur-sm motion-reduce:animate-none"
        className="gap-0 overflow-hidden p-0 sm:max-w-[min(92vw,1080px)] motion-reduce:animate-none">
        <DialogTitle className="truncate py-4 pl-5 pr-14 text-base">{title}</DialogTitle>
        <PreviewFile key={current} src={current} title={title} />
        {sources.length > 1 && (
          <div className="flex items-center justify-center gap-5 border-t py-3">
            <Button variant="outline" size="icon" aria-label="Previous preview image"
              disabled={page === 0} onClick={() => setPage(value => Math.max(0, value - 1))}>
              <ChevronLeft size={18} />
            </Button>
            <span aria-live="polite"><T en="Preview" vi="Ảnh" /> {page + 1} <T en="of" vi="trên" /> {sources.length}</span>
            <Button variant="outline" size="icon" aria-label="Next preview image"
              disabled={page === sources.length - 1}
              onClick={() => setPage(value => Math.min(sources.length - 1, value + 1))}>
              <ChevronRight size={18} />
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
