import { PDFDocument, StandardFonts } from 'pdf-lib'

export async function sample(balances:string[],start = 1,descriptions:string[]=[],descriptionHeader='Description',dates:string[]=[],amounts:string[]=[]) {
  const pdf = await PDFDocument.create()
  const page = pdf.addPage([600,500])
  const font = await pdf.embedFont(StandardFonts.Courier)
  const draw = (cells:string[],y:number) => cells.forEach((text,i)=>{
    if (text) page.drawText(text,{x:[20,160,320,460][i],y,size:10,font})
  })
  draw(['Date',descriptionHeader,'Amount','Balance'],420)
  balances.forEach((balance,i)=>draw([dates[i]??'2026-10-0'+(i+start),descriptions[i]??'Cafe',amounts[i]??'-500.00',balance],380-i*25))
  return {name:'fixture.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())}
}
