// OCR/Parser Worker for OGR PDF
const fs = require('fs');
const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');
const Tesseract = require('tesseract.js');
const path = require('path');

async function extractTextFromPDF(pdfPath) {
  const data = new Uint8Array(fs.readFileSync(pdfPath));
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  let text = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    text += content.items.map(item => item.str).join(' ');
  }
  return text;
}

async function extractTextWithOCR(imagePath) {
  // Only use for image files (png, jpg, jpeg)
  const ext = path.extname(imagePath).toLowerCase();
  if (!['.png', '.jpg', '.jpeg'].includes(ext)) {
    throw new Error('OCR fallback only supported for image files');
  }
  const result = await Tesseract.recognize(imagePath, 'eng');
  return result.data.text;
}

function parseStudentRows(rawText) {
  // Try to split by lines first
  const lines = rawText.split(/\r?\n/).filter(l => l.trim().length > 0);
  // Find header line
  const headerRegex = /Matric.*Name.*Course Code.*Score.*Grade.*Credit Unit/i;
  const headerIdx = lines.findIndex(l => headerRegex.test(l));
  if (headerIdx !== -1) {
    // Parse each row after header
    const students = [];
    for (let i = headerIdx + 1; i < lines.length; i++) {
      const row = lines[i].trim();
      const parts = row.split(/\s{2,}|\t/);
      if (parts.length < 6) continue;
      students.push({
        matric: parts[0],
        name: parts[1],
        courseCode: parts[2],
        score: parseInt(parts[3], 10),
        grade: parts[4],
        creditUnit: parseInt(parts[5], 10)
      });
    }
    if (students.length > 0) return students;
  }
  // If no lines, try regex on single-line text
  const studentRegex = /(FUTO\/\d{4}\/\d{5})\s+([A-Za-z ]+)\s+(IFT304)\s+(\d+)\s+([A-F])\s+(\d+)/g;
  let match;
  const students = [];
  while ((match = studentRegex.exec(rawText)) !== null) {
    students.push({
      matric: match[1],
      name: match[2].trim(),
      courseCode: match[3],
      score: parseInt(match[4], 10),
      grade: match[5],
      creditUnit: parseInt(match[6], 10)
    });
  }
  return students;
}

function groupByMatric(studentsFlat) {
  const grouped = {};
  for (const s of studentsFlat) {
    if (!grouped[s.matric]) {
      grouped[s.matric] = {
        matric: s.matric,
        name: s.name,
        courses: []
      };
    }
    grouped[s.matric].courses.push({
      code: s.courseCode,
      score: s.score,
      grade: s.grade,
      creditUnit: s.creditUnit
    });
  }
  return Object.values(grouped);
}

async function parseOgrPDF(pdfPath) {
  let text = await extractTextFromPDF(pdfPath);
  if (!text || text.trim().length < 20) {
    text = '[PDF text extraction failed or too short]';
  }
  // Parse student rows from extracted text
  const studentsFlat = parseStudentRows(text);
  const students = groupByMatric(studentsFlat);
  return { rawText: text, students };
}

module.exports = { parseOgrPDF };
