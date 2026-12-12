export type PlatformResult = "ok" | "rejected" | "unavailable";
export type PlatformPath = "session"|"local"|"google"|"logout";
export interface PlatformResponse { result: PlatformResult; status?:number; reason?: "network"|"invalid-response"|"http"; }
export async function platformRequestDetails(path:PlatformPath,body:Record<string,unknown>={}):Promise<PlatformResponse>{
  try{
    const response=await fetch("/auth/"+path,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(12000)});
    if(response.ok && response.headers.get("content-type")?.includes("application/json"))return {result:"ok",status:response.status};
    if(response.status === 401 || (path !== "session" && [403,429].includes(response.status)))return {result:"rejected",status:response.status};
    return {result:"unavailable",status:response.status,reason:response.ok?"invalid-response":"http"};
  }catch{return {result:"unavailable",reason:"network"};}
}
export async function platformRequestResult(path:PlatformPath,body:Record<string,unknown>={}):Promise<PlatformResult>{
  return (await platformRequestDetails(path,body)).result;
}
export async function platformRequest(path:"session"|"local"|"google"|"logout",body:Record<string,unknown>={}):Promise<boolean>{
  return (await platformRequestResult(path,body))==="ok";
}
