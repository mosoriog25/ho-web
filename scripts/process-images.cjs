const s=require("sharp");
const D=process.argv[2], O="public/images/";
const crops={
 "hero/taller":[18,0,612,923,691],
 "gallery/vw-antes":[16,0,270,923,688],
 "gallery/vw-despues":[16,0,960,923,818],
 "gallery/aveo-antes":[17,0,262,923,630],
 "gallery/aveo-despues":[17,0,960,923,818],
 "gallery/revision-suzuki":[5,0,380,923,760],
 "gallery/revision-ranger":[7,0,470,923,760],
 "gallery/revision-hyundai":[10,0,540,923,760],
 "gallery/revision-bmw":[6,0,430,923,820],
 "gallery/revision-ch-r":[14,0,480,923,880],
};
(async()=>{
 for(const [k,[n,l,t,w,h]] of Object.entries(crops)){
  await s(`${D}/${n}.webp`).extract({left:l,top:t,width:w,height:h}).webp({quality:84}).toFile(`${O}${k}.webp`);
 }
 // wordmark with alpha keyed from luminance
 const {data,info}=await s(D+"/4.jpg").extract({left:190,top:35,width:775,height:310}).raw().toBuffer({resolveWithObject:true});
 const out=Buffer.alloc(info.width*info.height*4);
 for(let i=0;i<info.width*info.height;i++){
  const r=data[i*3],g=data[i*3+1],b=data[i*3+2];
  const lum=Math.max(r,g,b);
  const a=Math.max(0,Math.min(1,(lum-55)/90));
  out[i*4]=r;out[i*4+1]=g;out[i*4+2]=b;out[i*4+3]=Math.round(a*255);
 }
 await s(out,{raw:{width:info.width,height:info.height,channels:4}}).png().toFile(O+"branding/logo-wordmark.png");
 // badge circle
 const cx=590,cy=562,r=392,size=r*2;
 const mask=Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${r}" cy="${r}" r="${r-2}" fill="#fff"/></svg>`);
 await s(D+"/3.jpg").extract({left:cx-r,top:cy-r,width:size,height:size}).resize(512,512).composite([{input:await s(mask).resize(512,512).png().toBuffer(),blend:"dest-in"}]).png().toFile(O+"branding/badge.png");
})();
