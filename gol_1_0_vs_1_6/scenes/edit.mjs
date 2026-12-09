import { readFileSync, writeFileSync } from "node:fs";
const cfg = JSON.parse(readFileSync("/home/user/F-brica-de-reels-/config.json","utf8"));
const [inp,out,seed,prompt]=process.argv.slice(2);
const body=new FormData(); body.append("prompt",prompt); body.append("width",process.env.W||"1024"); body.append("height",process.env.H||"1024"); body.append("seed",seed);
body.append("input_image_0", new Blob([readFileSync(inp)],{type:"image/jpeg"}), "in.png");
const r=await fetch(`https://api.cloudflare.com/client/v4/accounts/${cfg.cloudflare_account_id}/ai/run/${cfg.cloudflare_modelo}`,{method:"POST",headers:{Authorization:"Bearer proxy-injected"},body});
const d=await r.json().catch(()=>({})); if(d.result?.image){writeFileSync(out,Buffer.from(d.result.image,"base64"));console.log("ok",out)} else console.log(r.status,JSON.stringify(d).slice(0,300));
