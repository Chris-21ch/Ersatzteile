// Local PDF export using the standard PDF Helvetica font.
function saveInvoicePdf() {
  const invoice = JSON.parse(localStorage.getItem('kern-ersatzteile-rechnung') || 'null');
  if (!invoice) return;
  const field = key => document.querySelector(`[data-field="${key}"]`)?.textContent.trim() || '';
  const money = n => Number(n).toFixed(2).replace('.', ',') + ' €';
  const pages = [];
  let commands = '', y = 790;
  const hex = s => Array.from(String(s).normalize('NFC'), c => {
    const special = { '€': 128, '–': 150, '—': 151, '„': 132, '“': 147, '”': 148 };
    const n = special[c] ?? c.charCodeAt(0);
    return (n <= 255 ? n : 63).toString(16).padStart(2, '0');
  }).join('');
  const draw = (s, x, at, size = 11, bold = false) => {
    commands += `BT /${bold ? 'F2' : 'F1'} ${size} Tf 1 0 0 1 ${x} ${at} Tm <${hex(s)}> Tj ET\n`;
  };
  const rule = at => { commands += `0.75 G 40 ${at} m 555 ${at} l S 0 g\n`; };
  const next = () => { pages.push(commands); commands = ''; y = 790; };
  const line = (s, size = 11, bold = false) => { if (y < 55) next(); draw(s, 40, y, size, bold); y -= size + 7; };
  const wrapped = s => String(s).split(/\n/).forEach(part => {
    let rest = part;
    while (rest.length > 78) { let cut = rest.lastIndexOf(' ', 78); if (cut < 1) cut = 78; line(rest.slice(0, cut)); rest = rest.slice(cut).trimStart(); }
    if (rest) line(rest);
  });
  if (typeof invoiceLogo !== 'undefined') {
    const width = 175, height = width * invoiceLogo.height / invoiceLogo.width;
    commands += `q ${width} 0 0 ${height.toFixed(2)} 40 ${(y - height).toFixed(2)} cm /Logo Do Q\n`;
    y -= height + 18;
  }
  line('Rechnung', 24, true);
  line('KERN-Ersatzteile', 14, true);
  wrapped(field('sellerAddress'));
  line('UID: ' + field('sellerUid'));
  y -= 14; rule(y); y -= 24;
  line('Rechnungsnummer: ' + field('number'), 12, true);
  line('Ausstellungsdatum: ' + invoice.date);
  line('Lieferdatum: ' + field('deliveryDate'));
  y -= 12; line('Rechnungsempfänger', 12, true);
  wrapped(field('customer'));
  line('UID: ' + field('customerUid'));
  y -= 12;
  const header = () => { draw('Artikel / Bezeichnung', 40, y, 10, true); draw('Menge', 300, y, 10, true); draw('Einzelpreis', 365, y, 10, true); draw('Gesamt', 465, y, 10, true); y -= 10; rule(y); y -= 19; };
  header();
  invoice.items.forEach(item => {
    if (y < 85) { next(); line('Rechnung ' + field('number'), 14, true); header(); }
    draw(String(item.articleNumber).slice(0, 35), 40, y, 10);
    draw(item.quantity, 300, y, 10); draw(money(item.price), 365, y, 10); draw(money(item.totalPrice), 465, y, 10);
    y -= 15;
    const name = String(item.articleName);
    for (let i = 0; i < name.length; i += 42) { if (y < 55) next(); draw(name.slice(i, i + 42), 40, y, 10); y -= 14; }
    y -= 5;
  });
  if (y < 180) next();
  rule(y); y -= 24;
  const net = invoice.items.reduce((sum, item) => sum + Number(item.totalPrice), 0);
  line('Nettobetrag: ' + money(net));
  line('Umsatzsteuer 20 %: ' + money(net * .2));
  line('Rechnungsbetrag brutto: ' + money(net * 1.2), 14, true);
  y -= 12; line('Fällig am: ' + field('dueDate')); line('IBAN: ' + field('iban'));
  pages.push(commands);
  const objects = ['', '<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  const logoId = typeof invoiceLogo !== 'undefined' ? objects.length : null;
  if (logoId) {
    const imageStream = invoiceLogo.hex + '>';
    objects.push(`<< /Type /XObject /Subtype /Image /Width ${invoiceLogo.width} /Height ${invoiceLogo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${imageStream.length} >>\nstream\n${imageStream}\nendstream`);
  }
  const kids = [];
  pages.forEach(stream => {
    const pageId = objects.length, streamId = pageId + 1;
    kids.push(`${pageId} 0 R`);
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> ${logoId ? `/XObject << /Logo ${logoId} 0 R >>` : ''} >> /Contents ${streamId} 0 R >>`);
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
  });
  objects[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
  let pdf = '%PDF-1.4\n', offsets = [0];
  for (let i = 1; i < objects.length; i++) { offsets.push(pdf.length); pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`; }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach(offset => { pdf += `${String(offset).padStart(10, '0')} 00000 n \n`; });
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
  const link = document.createElement('a'); link.href = url;
  link.download = 'Rechnung-' + field('number').replace(/[^a-zA-Z0-9_-]/g, '_') + '.pdf';
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
