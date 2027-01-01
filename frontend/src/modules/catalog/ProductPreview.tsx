"use client";

import { useEffect, useState } from "react";
import { Expand, ZoomIn, ZoomOut } from "lucide-react";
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
      <p role="alert">Preview unavailable.</p>
      <Button onClick={() => { setFailed(false); setFile(undefined); setAttempt(n => n + 1); }}>Try again</Button>
    </div>
  );
  if (!file) return <p role="status" className="grid min-h-52 place-items-center">Loading preview…</p>;
  if (file.pdf) return <iframe title={title} src={file.url} className="h-[74dvh] w-full" />;
  return (
    <div className="relative bg-soft">
      <div className="max-h-[74dvh] overflow-auto overscroll-contain">
        <img src={file.url} alt={title + " preview"} onError={() => setFailed(true)}
          className={zoom ? "block w-[180%] max-w-none" : "block mx-auto max-h-[74dvh] object-contain"} />
      </div>
      <Button className="absolute bottom-3 right-3 shadow" size="icon" onClick={() => setZoom(!zoom)}
        aria-label={zoom ? "Zoom out" : "Zoom in"}>
        {zoom ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
      </Button>
    </div>
  );
}

export function ProductPreview({ src, title }: { src: string; title: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button className="ml-auto rounded-[10px] px-3 sm:px-5">Open preview <Expand size={18} /></Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}
        overlayClassName="bg-black/60 backdrop-blur-sm motion-reduce:animate-none"
        className="gap-0 overflow-hidden p-0 sm:max-w-[min(92vw,1080px)] motion-reduce:animate-none">
        <DialogTitle className="truncate py-4 pl-5 pr-14 text-base">{title}</DialogTitle>
        <PreviewFile src={src} title={title} />
      </DialogContent>
    </Dialog>
  );
}
