import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

import { CLASS_TYPE_LABELS } from "../api/api";
import { NOTO_SANS_REGULAR_BASE64, NOTO_SANS_BOLD_BASE64 } from "./fonts/notoSansFont";

const BOJA_PRIMARNA = [30, 58, 95];
const FONT_NAZIV = "NotoSans";

// Standardni jsPDF fontovi (Helvetica i sl.) koriste WinAnsi enkodiranje koje
// nema cirilicu i ne sadrzi č/ć/đ/š/ž - a podaci o predmetima/studentima u ovoj
// aplikaciji koriste oba pisma. Zato se za PDF export registruje Noto Sans
// (subset sa ćirilicom i latinicnom dijakritikom, vidi fonts/notoSansFont.js).
function noviPdfDokument() {
  const doc = new jsPDF();
  doc.addFileToVFS("NotoSans-Regular.ttf", NOTO_SANS_REGULAR_BASE64);
  doc.addFont("NotoSans-Regular.ttf", FONT_NAZIV, "normal");
  doc.addFileToVFS("NotoSans-Bold.ttf", NOTO_SANS_BOLD_BASE64);
  doc.addFont("NotoSans-Bold.ttf", FONT_NAZIV, "bold");
  doc.setFont(FONT_NAZIV, "normal");
  return doc;
}

export function formatDatum(datum) {
  if (!datum) return "";
  const [godina, mjesec, dan] = datum.split("-");
  return `${dan}.${mjesec}.${godina}.`;
}

function sigurnoIme(tekst) {
  return String(tekst || "").replace(/[^a-zA-Z0-9_-]+/g, "_");
}

function podaciSesije(course, session) {
  return [
    ["Naziv predmeta", course.name],
    ["Šifra predmeta", course.code],
    ["Studijski program", course.study_program],
    ["Semestar", course.semester],
    ["Godina studija", course.study_year],
    ["Oblik nastave", CLASS_TYPE_LABELS[session.activity_type] || session.activity_type],
    ["Grupa", session.group_number ?? course.group_name ?? "-"],
    ["Nastavnik/asistent", session.created_by_email],
    ["Datum sesije", formatDatum(session.date)],
  ];
}

function podaciPredmeta(course) {
  return [
    ["Naziv predmeta", course.name],
    ["Šifra predmeta", course.code],
    ["Studijski program", course.study_program],
    ["Semestar", course.semester],
    ["Godina studija", course.study_year],
  ];
}

export function exportSessionToExcel(course, session, students) {
  const redovi = [
    ...podaciSesije(course, session),
    [],
    students.length > 0
      ? ["Ime", "Prezime", "Broj indeksa", "E-mail"]
      : ["Nema prisutnih studenata na ovoj sesiji."],
    ...students.map((s) => [s.first_name, s.last_name, s.index_number, s.email]),
  ];

  const list = XLSX.utils.aoa_to_sheet(redovi);
  list["!cols"] = [{ wch: 18 }, { wch: 18 }, { wch: 16 }, { wch: 28 }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, list, "Sesija");
  XLSX.writeFile(workbook, `Export_${sigurnoIme(course.code)}_${session.date}.xlsx`);
}

export function exportSessionToPdf(course, session, students) {
  const doc = noviPdfDokument();

  doc.setFontSize(15);
  doc.setTextColor(...BOJA_PRIMARNA);
  doc.text(course.name, 14, 17);

  autoTable(doc, {
    startY: 23,
    theme: "plain",
    styles: { font: FONT_NAZIV, fontSize: 9, cellPadding: 1.2 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 42 } },
    body: podaciSesije(course, session),
  });

  const startYTabela = doc.lastAutoTable.finalY + 6;

  if (students.length === 0) {
    doc.setFont(FONT_NAZIV, "normal");
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text("Nema prisutnih studenata na ovoj sesiji.", 14, startYTabela);
  } else {
    autoTable(doc, {
      startY: startYTabela,
      head: [["Ime", "Prezime", "Broj indeksa", "E-mail"]],
      body: students.map((s) => [s.first_name, s.last_name, s.index_number, s.email]),
      headStyles: { font: FONT_NAZIV, fontStyle: "bold", fillColor: BOJA_PRIMARNA },
      styles: { font: FONT_NAZIV, fontSize: 9 },
    });
  }

  doc.save(`Export_${sigurnoIme(course.code)}_${session.date}.pdf`);
}

export function exportCumulativeToExcel(course, students) {
  const redovi = [
    ...podaciPredmeta(course),
    [],
    ["Ime", "Prezime", "Broj indeksa", "E-mail", "Broj dolazaka", "Broj izostanaka", "Procenat prisustva"],
    ...students.map((s) => [
      s.first_name,
      s.last_name,
      s.index_number,
      s.email,
      s.dolasci,
      s.izostanci,
      `${s.procenat.toFixed(1)}%`,
    ]),
  ];

  const list = XLSX.utils.aoa_to_sheet(redovi);
  list["!cols"] = [{ wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 26 }, { wch: 14 }, { wch: 14 }, { wch: 16 }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, list, "Kumulativno");
  XLSX.writeFile(workbook, `Kumulativni_export_${sigurnoIme(course.code)}.xlsx`);
}

export function exportCumulativeToPdf(course, students) {
  const doc = noviPdfDokument();

  doc.setFontSize(15);
  doc.setTextColor(...BOJA_PRIMARNA);
  doc.text(course.name, 14, 17);

  autoTable(doc, {
    startY: 23,
    theme: "plain",
    styles: { font: FONT_NAZIV, fontSize: 9, cellPadding: 1.2 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 42 } },
    body: podaciPredmeta(course),
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 6,
    head: [["Ime", "Prezime", "Broj indeksa", "E-mail", "Dolasci", "Izostanci", "Prisustvo"]],
    body: students.map((s) => [
      s.first_name,
      s.last_name,
      s.index_number,
      s.email,
      s.dolasci,
      s.izostanci,
      `${s.procenat.toFixed(1)}%`,
    ]),
    headStyles: { font: FONT_NAZIV, fontStyle: "bold", fillColor: BOJA_PRIMARNA },
    styles: { font: FONT_NAZIV, fontSize: 9 },
  });

  doc.save(`Kumulativni_export_${sigurnoIme(course.code)}.pdf`);
}
