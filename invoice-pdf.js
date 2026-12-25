// Export the same invoice markup and styles shown in the preview.
async function saveInvoicePdf() {
  const sheet = document.querySelector('.invoice-sheet');
  if (!sheet) return;
  const button = sheet.querySelector('.invoice-controls button');
  const originalLabel = button.textContent;
  button.disabled = true;
  button.textContent = 'PDF wird erstellt …';
  const stage = document.createElement('div');
  stage.style.cssText = 'position:fixed;left:-10000px;top:0;width:760px;pointer-events:none;';
  document.body.appendChild(stage);
  try {
    const copy = sheet.cloneNode(true);
    copy.querySelector('.invoice-controls')?.remove();
    copy.style.cssText = 'width:760px;max-width:none;box-sizing:border-box;padding:32px;background:white;border:1px solid #dce5e5;border-radius:14px;box-shadow:none;';
    copy.querySelector('.invoice-head').style.flexDirection = 'row';
    copy.querySelector('.invoice-no').style.textAlign = 'right';
    copy.querySelector('.invoice-grid').style.gridTemplateColumns = '1fr 1fr';
    copy.querySelectorAll('.table-wrap').forEach(el => { el.style.overflow = 'visible'; });
    const logo = copy.querySelector('.invoice-logo');
    if (logo && typeof invoiceLogo !== 'undefined') {
      logo.src = 'data:image/jpeg;base64,' + btoa(invoiceLogo.hex.match(/../g).map(pair => String.fromCharCode(parseInt(pair, 16))).join(''));
    }
    stage.appendChild(copy);
    if (logo) await logo.decode();
    const bounds = copy.getBoundingClientRect();
    const width = Math.ceil(bounds.width), height = Math.ceil(bounds.height);
    if (height > 15000) throw new Error('Die Rechnung ist für diesen Export zu lang.');
    const cuts = Array.from(copy.querySelectorAll('tr, .invoice-head, .invoice-grid, .invoice-totals, .invoice-note'))
      .map(el => Math.ceil(el.getBoundingClientRect().bottom - bounds.top)).filter(n => n > 0);
    const freezeStyles = el => {
      const style = getComputedStyle(el);
      let css = '';
      for (const prop of style) css += prop + ':' + style.getPropertyValue(prop) + ';';
      el.setAttribute('style', css);
      Array.from(el.children).forEach(freezeStyles);
    };
    freezeStyles(copy);
    copy.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
    const markup = new XMLSerializer().serializeToString(copy);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '"><foreignObject width="100%" height="100%">' + markup + '</foreignObject></svg>';
    const image = new Image();
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await image.decode();
    const pageHeight = Math.floor(width * 794 / 547);
    const images = [];
    for (let start = 0; start < height;) {
      let end = Math.min(start + pageHeight, height);
      if (end < height) {
        const safe = cuts.filter(n => n > start + pageHeight * .65 && n <= end);
        if (safe.length) end = Math.max(...safe);
      }
      const canvas = document.createElement('canvas');
      const scale = 2;
      canvas.width = width * scale;
      canvas.height = (end - start) * scale;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, -start * scale, width * scale, height * scale);
      const jpeg = canvas.toDataURL('image/jpeg', .96).split(',')[1];
      if (!jpeg) throw new Error('Das Rechnungsbild konnte nicht erstellt werden.');
      images.push({ width: canvas.width, height: canvas.height, hex: Array.from(atob(jpeg), c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('') });
      start = end;
    }
    const pdf = invoiceImagesToPdf(images);
    const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Rechnung-' + (sheet.querySelector('[data-field="number"]')?.textContent.trim() || '').replace(/[^a-zA-Z0-9_-]/g, '_') + '.pdf';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    alert('PDF konnte nicht erstellt werden. ' + error.message);
  } finally {
    stage.remove();
    button.disabled = false;
    button.textContent = originalLabel;
  }
}

function invoiceImagesToPdf(images) {
  const objects = ['', '<< /Type /Catalog /Pages 2 0 R >>', ''];
  const kids = [];
  images.forEach(image => {
    const page = objects.length, picture = page + 1, content = page + 2;
    kids.push(page + ' 0 R');
    const height = 547 * image.height / image.width;
    const stream = 'q 547 0 0 ' + height.toFixed(2) + ' 24 ' + (818 - height).toFixed(2) + ' cm /Im0 Do Q\n';
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ' + picture + ' 0 R >> >> /Contents ' + content + ' 0 R >>');
    objects.push('<< /Type /XObject /Subtype /Image /Width ' + image.width + ' /Height ' + image.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ' + (image.hex.length + 1) + ' >>\nstream\n' + image.hex + '>\nendstream');
    objects.push('<< /Length ' + stream.length + ' >>\nstream\n' + stream + 'endstream');
  });
  objects[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>';
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 1; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += i + ' 0 obj\n' + objects[i] + '\nendobj\n';
  }
  const xref = pdf.length;
  pdf += 'xref\n0 ' + objects.length + '\n0000000000 65535 f \n';
  offsets.slice(1).forEach(offset => { pdf += String(offset).padStart(10, '0') + ' 00000 n \n'; });
  return pdf + 'trailer\n<< /Size ' + objects.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
}
