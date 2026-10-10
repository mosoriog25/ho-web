import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { SavedBudget } from "@/lib/budget";

export async function makeBudgetPdf(b: SavedBudget): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const logo = await doc.embedPng(await readFile(join(process.cwd(), "public/images/brand/logo-ho-motors-carbon.png")));
  const orange = rgb(1, .294, .043), black = rgb(.07, .08, .08);
  // Standard PDF fonts cover Spanish/Latin-1. Normalize unsupported emoji rather than failing the document.
  const text = (v: string) => v.normalize("NFC").replace(/[^\x20-\x7e\xa0-\xff]/g, " ");
  const money = (v: number) => "$ " + v.toLocaleString("es-CL");
  const wrap = (value: string, max: number, size = 11) => {
    const lines: string[] = []; let line = "";
    for (const word of text(value).split(/\s+/)) {
      if (font.widthOfTextAtSize(word, size) > max) {
        if (line) { lines.push(line); line = ""; }
        let chunk = "";
        for (const ch of word) { if (font.widthOfTextAtSize(chunk + ch, size) > max) { lines.push(chunk); chunk = ""; } chunk += ch; }
        line = chunk;
      } else if (line && font.widthOfTextAtSize(line + " " + word, size) > max) { lines.push(line); line = word; }
      else line += (line ? " " : "") + word;
    }
    if (line) lines.push(line); return lines;
  };
  let page = doc.addPage([595.28, 841.89]), y = 0, pageNumber = 0;
  const draw = (value: string, x: number, at: number, size = 11, heavy = false) => page.drawText(text(value), { x, y: at, size, font: heavy ? bold : font, color: black });
  const right = (value: string, x: number, at: number, heavy = false) => draw(value, x - (heavy ? bold : font).widthOfTextAtSize(text(value), 11), at, 11, heavy);
  const footer = () => {
    draw("Diego +56 9 4598 2085    Cristóbal +56 9 3252 9949", 48, 49, 9);
    draw("homotors.cl", 48, 34, 9); right(String(pageNumber), 547, 34);
  };
  const header = () => {
    pageNumber++;page.drawImage(logo,{x:48,y:733,width:180,height:180*logo.height/logo.width});
    draw("PRESUPUESTO",330,780,17,true);draw(b.quote_code,330,760);
    draw(new Date(b.created_at).toLocaleDateString("es-CL",{timeZone:"America/Santiago"}),330,744);
    page.drawRectangle({x:48,y:720,width:499,height:3,color:orange}); y=697;
    for(const value of [`Cliente: ${b.customer_name}`, `Vehículo: ${b.vehicle || "No informado"}`, `Servicio: ${b.service_name}`]) { for(const line of wrap(value,499)){draw(line,48,y);y-=15;} y-=4; }
    y-=13;page.drawRectangle({x:48,y:y-8,width:499,height:28,color:rgb(.94,.94,.93)});
    draw("Repuesto / trabajo",58,y,11,true);draw("Cantidad",358,y,11,true);right("Precio",537,y,true);y-=30;
  };
  header();
  for(const row of b.items){const lines=wrap(row.description,282);const h=Math.max(30,lines.length*15+12);if(y-h<150){footer();page=doc.addPage([595.28,841.89]);header();}
    lines.forEach((line,i)=>draw(line,58,y-i*15));right(String(row.quantity),400,y);right(money(row.quantity*row.unitPrice),537,y);
    page.drawLine({start:{x:48,y:y-h+10},end:{x:547,y:y-h+10},thickness:.5,color:rgb(.83,.83,.83)});y-=h;
  }
  if(y<190){footer();page=doc.addPage([595.28,841.89]);header();}
  y-=12;page.drawRectangle({x:48,y:y-10,width:499,height:35,color:orange});draw("TOTAL",58,y+1,13,true);right(money(b.total),537,y+1,true);
  draw("¡Gracias por su confianza!",48,y-48,13,true);draw(`Preparado por ${b.created_by_name}`,48,y-70,10);
  footer();doc.setTitle(`Presupuesto H&O ${b.quote_code}`);return doc.save();
}
