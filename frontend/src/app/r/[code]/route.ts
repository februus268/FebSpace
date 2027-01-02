import { NextRequest, NextResponse } from "next/server";
import { api } from "@/lib/api";
import { isId } from "@/modules/catalog/data";

export async function GET(req:NextRequest,{params}:{params:Promise<{code:string}>}) {
  const {code} = await params;
  const response = new NextResponse(null,{status:303,headers:{Location:"/shop","Cache-Control":"private, no-store"}});
  if (isId(code) && req.method==="GET" && !req.headers.has("next-router-prefetch") &&
      await api<boolean>("growth/visit/"+code,{method:"POST",auth:false}).catch(()=>false)) {
    response.cookies.set("febspace_ref",code,{httpOnly:true,secure:req.nextUrl.protocol==="https:",sameSite:"lax",path:"/",maxAge:2592000});
  }
  return response;
}
