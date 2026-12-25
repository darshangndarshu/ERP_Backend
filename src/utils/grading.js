/**
 * CBSE-standard percentage to letter grade conversion.
 */
const calculateGrade = (marksObtained, maxMarks = 100) => {
  if (!maxMarks || maxMarks <= 0) return 'N/A';
  const pct = (Number(marksObtained) / Number(maxMarks)) * 100;

  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C+';
  if (pct >= 40) return 'C';
  if (pct >= 33) return 'D';
  return 'F';
};

const getGradeRemark = (grade) => {
  const remarks = {
    'A+': 'Outstanding',
    A: 'Excellent',
    'B+': 'Very Good',
    B: 'Good',
    'C+': 'Above Average',
    C: 'Satisfactory',
    D: 'Needs Improvement',
    F: 'Failed',
  };
  return remarks[grade] || 'N/A';
};

module.exports = {
  calculateGrade,
  getGradeRemark,
};
