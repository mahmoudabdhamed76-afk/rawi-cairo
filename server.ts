import { Database } from "bun:sqlite";
import { mkdir, rm } from "node:fs/promises";
import { timingSafeEqual, createHash } from "node:crypto";
const root = process.env.RAILWAY_VOLUME_MOUNT_PATH || process.env.DATA_DIR || "./data";
await mkdir(root,{recursive:true});
const db = new Database(root+"/books.sqlite",{create:true});
db.exec("PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS books (id TEXT PRIMARY KEY,title TEXT,author TEXT,cover TEXT,audio TEXT)");
const html = await Bun.file(import.meta.dir+"/index.html").text();
const art = (name:string) => Bun.file(import.meta.dir+"/assets/"+name+".webp");
const digest = (value:string) => createHash("sha256").update(value).digest();
const key=process.env.PUBLISHER_KEY;
const json = (value:unknown,status=200) => Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
function extension(bytes:Buffer,kind:string){
  const prefix=bytes.toString("ascii",0,12);
  if(kind==="cover"){
    if(bytes.subarray(0,8).toString("hex")==="89504e470d0a1a0a")return "png";
    if(bytes.subarray(0,3).toString("hex")==="ffd8ff")return "jpg";
    if(prefix.startsWith("RIFF")&&prefix.endsWith("WEBP"))return "webp";
  }else{
    if(prefix.startsWith("ID3")||(bytes[0]===255&&(bytes[1]&224)===224))return "mp3";
    if(prefix.slice(4,8)==="ftyp")return "m4a";
    if(prefix.startsWith("OggS"))return "ogg";
    if(prefix.startsWith("RIFF")&&prefix.endsWith("WAVE"))return "wav";
  }
}
Bun.serve({port:Number(process.env.PORT||3000),maxRequestBodySize:210*1024*1024,idleTimeout:240,async fetch(req){
 const path=new URL(req.url).pathname;
 if(req.method==="POST"&&path==="/api/books"){
  if(!key||!timingSafeEqual(digest(key),digest(req.headers.get("X-Publisher-Key")||"")))return new Response("غير مصرح",{status:401});
  const form=await req.formData().catch(()=>null);
  const title=String(form?.get("title")||"").trim(),author=String(form?.get("author")||"").trim();
  const cover=form?.get("cover"),audio=form?.get("audio");
  if(!title||title.length>120||author.length>100||!(cover instanceof File)||!(audio instanceof File)||cover.size>8*1024*1024||audio.size>200*1024*1024)return new Response("راجع العنوان وحجم الملفات",{status:400});
  const c=extension(Buffer.from(await cover.slice(0,16).arrayBuffer()),"cover"),a=extension(Buffer.from(await audio.slice(0,16).arrayBuffer()),"audio");
  if(!c||!a)return new Response("استخدم صورة JPG أو PNG أو WebP وصوت MP3 أو M4A أو WAV أو OGG",{status:415});
  const id=crypto.randomUUID(),dir=root+"/"+id,book={id,title,author,cover:"/media/"+id+"/cover."+c,audio:"/media/"+id+"/audio."+a};
  await mkdir(dir);
  try{await Bun.write(dir+"/cover."+c,cover);await Bun.write(dir+"/audio."+a,audio);db.query("INSERT INTO books VALUES(?,?,?,?,?)").run(id,title,author,book.cover,book.audio)}catch(err){await rm(dir,{recursive:true,force:true});throw err}
  return json(book,201);
 }
 if(req.method!=="GET"&&req.method!=="HEAD")return new Response(null,{status:405});
 if(path==="/")return new Response(html,{headers:{"Content-Type":"text/html; charset=utf-8"}});
 if(path==="/api/books")return json(db.query("SELECT * FROM books ORDER BY rowid DESC").all());
 if (/^\/ui\/(app\.js|style\.css|Noto(SansArabic-Regular|NaskhArabic-Bold)\.woff)$/.test(path))return new Response(Bun.file(import.meta.dir+path));
 const match=path.match(/^\/art\/(feature|hero|mobile|side|panorama|plate[0-3]|[0-8])$/);
 if(match)return new Response(art(match[1]),{headers:{"Content-Type":"image/webp","Cache-Control":"public,max-age=86400"}});
 if(/^\/media\/[a-f0-9-]{36}\/(cover\.(jpg|png|webp)|audio\.(mp3|m4a|ogg|wav))$/.test(path)){
  const file=Bun.file(root+path.slice(6));
  if(await file.exists()){
   const h=new Headers({"Content-Type":path.endsWith(".m4a")?"audio/mp4":file.type,"Accept-Ranges":"bytes","X-Content-Type-Options":"nosniff"});
   const range=req.headers.get("range");
   if(range){const m=/^bytes=(\d*)-(\d*)$/.exec(range);let start=m?.[1]?Number(m[1]):Math.max(0,file.size-Number(m?.[2]));let end=m?.[1]&&m[2]?Math.min(file.size-1,Number(m[2])):file.size-1;if(!m||(!m[1]&&!m[2])||!Number.isSafeInteger(start)||start>end)return new Response(null,{status:416,headers:{"Content-Range":"bytes */"+file.size}});h.set("Content-Range","bytes "+start+"-"+end+"/"+file.size);h.set("Content-Length",String(end-start+1));return new Response(req.method==="HEAD"?null:file.slice(start,end+1),{status:206,headers:h})}
   h.set("Content-Length",String(file.size));return new Response(req.method==="HEAD"?null:file,{headers:h});
  }
 }
 return new Response(null,{status:404});
}});
