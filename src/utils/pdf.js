import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { fmtAr, fmtDate } from './format.js';

// Mazava palette — emerald 600 (#00843d) pour l'accent, ink 400 pour le muted, sage 600 pour "payée".
const brand = [0, 132, 61];
const muted = [138, 125, 104];
const paidAccent = [60, 95, 70];

function header(doc, title, subtitle) {
  doc.setFontSize(18);
  doc.setTextColor(...brand);
  doc.text('HOTEL BASE', 14, 18);
  doc.setFontSize(10);
  doc.setTextColor(...muted);
  doc.text('Gestion hôtelière', 14, 24);
  doc.setFontSize(14);
  doc.setTextColor(0, 0, 0);
  doc.text(title, 14, 36);
  if (subtitle) {
    doc.setFontSize(10);
    doc.setTextColor(...muted);
    doc.text(subtitle, 14, 42);
  }
  doc.setDrawColor(226, 232, 240);
  doc.line(14, 46, 196, 46);
}

export function invoicePdf(invoice, resa, lines, orders, roomLabel, deposit = 0) {
  const doc = new jsPDF();
  const date = fmtDate(invoice.createdAt);
  header(doc, `Facture ${invoice.id?.slice(0, 8)}`, `Client : ${invoice.guestName || '—'} · Chambre : ${roomLabel || '?'} · ${date}`);

  const rows = [];
  if (resa) {
    rows.push([`Séjour ${fmtDate(resa.checkIn)} → ${fmtDate(resa.checkOut)}`, `${resa.nights || 0} nuit(s)`, fmtAr(resa.pricePerNight || 0), fmtAr(resa.totalRooms || 0)]);
  }
  orders?.forEach((o) => {
    const names = o.items?.map((i) => `${i.qty}× ${i.name}`).join(', ') || 'Commande restaurant';
    rows.push([`Restaurant · ${names}`, '', '', fmtAr(o.total || 0)]);
  });
  lines?.forEach((l) => {
    rows.push([l.label, String(l.qty), fmtAr(l.unitPrice), fmtAr(l.qty * l.unitPrice)]);
  });

  autoTable(doc, {
    head: [['Désignation', 'Qté', 'PU', 'Total']],
    body: rows,
    startY: 52,
    styles: { fontSize: 10 },
    headStyles: { fillColor: brand, textColor: 255 },
    columnStyles: {
      0: { cellWidth: 100 },
      1: { halign: 'right', cellWidth: 20 },
      2: { halign: 'right', cellWidth: 30 },
      3: { halign: 'right', cellWidth: 30 }
    }
  });

  let y = doc.lastAutoTable.finalY + 10;
  const total = (resa?.totalRooms || 0)
    + (orders || []).reduce((s, o) => s + (o.total || 0), 0)
    + (lines || []).reduce((s, l) => s + l.qty * l.unitPrice, 0);
  const solde = total - (deposit || 0);

  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  doc.text(`Total : ${fmtAr(total)}`, 196, y, { align: 'right' });
  if (deposit > 0) {
    y += 6;
    doc.setTextColor(...muted);
    doc.text(`Acompte : -${fmtAr(deposit)}`, 196, y, { align: 'right' });
    y += 6;
    doc.setTextColor(...brand);
    doc.setFontSize(13);
    doc.text(`Solde à payer : ${fmtAr(solde)}`, 196, y, { align: 'right' });
  }

  if (invoice.status === 'paid') {
    y += 10;
    doc.setTextColor(...paidAccent);
    doc.setFontSize(12);
    doc.text(`Payée (${invoice.paymentMethod || ''}) le ${fmtDate(invoice.paidAt)}`, 14, y);
  }

  doc.save(`facture-${invoice.guestName || 'client'}-${date}.pdf`);
}

export function reservationPdf(resa, roomLabel) {
  const doc = new jsPDF();
  header(doc, 'Confirmation de réservation', `Référence : ${resa.id?.slice(0, 8)}`);

  autoTable(doc, {
    body: [
      ['Client', resa.guestName || '—'],
      ['Téléphone', resa.guestPhone || '—'],
      ['Chambre', roomLabel || '?'],
      ['Arrivée', fmtDate(resa.checkIn)],
      ['Départ', fmtDate(resa.checkOut)],
      ['Nuitées', String(resa.nights || 0)],
      ['Prix / nuit', fmtAr(resa.pricePerNight || 0)],
      ['Total séjour', fmtAr(resa.totalRooms || 0)],
      ['Acompte', fmtAr(resa.deposit || 0)],
      ['Solde à régler', fmtAr((resa.totalRooms || 0) - (resa.deposit || 0))]
    ],
    startY: 52,
    styles: { fontSize: 10 },
    columnStyles: { 0: { cellWidth: 50, textColor: muted }, 1: { fontStyle: 'bold' } }
  });

  let y = doc.lastAutoTable.finalY + 12;
  if (resa.notes) {
    doc.setFontSize(10);
    doc.setTextColor(...muted);
    doc.text('Notes :', 14, y);
    y += 6;
    doc.setTextColor(0, 0, 0);
    doc.text(doc.splitTextToSize(resa.notes, 180), 14, y);
    y += 20;
  }

  doc.setFontSize(9);
  doc.setTextColor(...muted);
  doc.text('Nous vous remercions pour votre confiance. À bientôt.', 14, y);

  doc.save(`reservation-${resa.guestName || 'client'}-${resa.checkIn || ''}.pdf`);
}
