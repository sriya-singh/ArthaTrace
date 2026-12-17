import { PDFDocument, StandardFonts } from 'pdf-lib'

export async function statement(layout: 'split' | 'signed') {
  const pdf = await PDFDocument.create()
  const seed = 202607
  const epoch = new Date('2026-07-01T00:00:00Z')
  pdf.setCreationDate(epoch)
  pdf.setModificationDate(epoch)
  const font = await pdf.embedFont(StandardFonts.Courier)
  const money = (paise: number) => (paise / 100).toFixed(2)
  let balance = 100000
  for (let month = 7; month <= 12; month++) {
    const page = pdf.addPage([610, 480])
    const put = (text: string, x: number, y: number) => page.drawText(text, { font, size: 11, x, y })
    const date = '2026-' + String(month).padStart(2, '0')
    put('ArthaTrace  /  SYNTHETIC STATEMENT  /  Asha  /  INR  /  ' + date, 30, 430)
    put('Opening ' + money(balance), 30, 400)
    const split = layout === 'split'
    const columns = split ? [30,120,292,390,490] : [30,205,355,475]
    const line = (cells: string[], y: number) => cells.forEach((text,i) => put(text, columns[i], y))
    line(split ? ['Date','Description','Debit','Credit','Balance'] : ['Description','Date','Amount','Balance'], 360)
    const raised = month >= 11
    const entries: [string, number][] = [
      ['Salary',60000], ['Rent',-18000], ['Food',raised ? -8100 : -6600],
      ['Metro',raised ? -4500 : -3600], ['EMI',-6300], ['Stream Plus',raised ? -249 : -199],
      ['Cloud Box',raised ? -1551 : -1301], ['Other',raised ? -3800 : -3300],
    ]
    if (month < 10) entries.push(['Tuition',-17700])
    if (month === 9) entries.push(['Shop',-500], ['Shop',-500], ['Refund',1000])
    entries.forEach(([name, rupees], i) => {
      const amount = rupees * 100
      balance += amount
      const day = date + '-' + String(1 + i * 2 + (seed + month) % 2).padStart(2,'0')
      line(split
        ? [day,name,amount < 0 ? money(-amount) : '',amount > 0 ? money(amount) : '',money(balance)]
        : [name,day,money(amount),money(balance)], 330 - i * 23)
    })
    put('Closing ' + money(balance),30,30)
  }
  return pdf.save()
}
