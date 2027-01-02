"use client";
import { useState } from "react";
import { unsubscribe } from "./unsubscribe";
import { useVietnamese } from "@/shared/language";
import { Button } from "@/shared/ui/button";

export default function Unsubscribe(){
  const vi = useVietnamese();
  const [status,setStatus] = useState("ready");
  return <section className="mx-auto max-w-xl py-16 grid gap-6">
    <h1>{vi?"Ngừng nhận email giới thiệu và nhắc đơn":"Stop offers and checkout reminders"}</h1>
    {status==="done" ? <p role="status">{vi?"Đã xử lý yêu cầu.":"Request processed."}</p> :
    <Button disabled={status==="busy"} onClick={async()=>{
      setStatus("busy");
      setStatus(await unsubscribe(location.hash.slice(1)).catch(()=>false)?"done":"error");
    }}>{vi?"Xác nhận hủy đăng ký":"Confirm unsubscribe"}</Button>}
    {status==="error" && <p role="alert">{vi?"Hãy mở lại liên kết trong email.":"Please reopen the link from your email."}</p>}
  </section>;
}
