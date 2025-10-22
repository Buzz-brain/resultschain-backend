// GPA/CGPA computation engine
// Input: [{ matric, courses: [{ code, score, grade, creditUnit }] }]
// Output: [{ matric, gpa, cgpa, classOfDegree }]

function gradePoint(grade) {
  const map = { A: 5, B: 4, C: 3, D: 2, E: 1, F: 0 };
  return map[grade] ?? 0;
}

function computeGPA(courses) {
  let totalPoints = 0;
  let totalUnits = 0;
  for (const c of courses) {
    totalPoints += gradePoint(c.grade) * c.creditUnit;
    totalUnits += c.creditUnit;
  }
  return totalUnits ? (totalPoints / totalUnits).toFixed(2) : '0.00';
}

function classOfDegree(cgpa) {
  cgpa = parseFloat(cgpa);
  if (cgpa >= 4.5) return 'First Class';
  if (cgpa >= 3.5) return 'Second Class Upper';
  if (cgpa >= 2.5) return 'Second Class Lower';
  if (cgpa >= 1.5) return 'Third Class';
  return 'Fail';
}

function computeResults(students) {
  // For demo, CGPA = GPA
  return students.map(s => {
    const gpa = computeGPA(s.courses);
    const cgpa = gpa; // Replace with real CGPA logic if available
    return {
      matric: s.matric,
      gpa,
      cgpa,
      classOfDegree: classOfDegree(cgpa)
    };
  });
}

module.exports = { computeResults };
