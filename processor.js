/**
 * Parses blood pressure string "sys/dia" and returns the risk score.
 * Returns { score: number, isInvalid: boolean }
 */
function calculateBPRisk(bp) {
  if (bp === null || bp === undefined || typeof bp !== 'string' || bp.trim() === '') {
    return { score: 0, isInvalid: true };
  }

  const parts = bp.split('/');
  if (parts.length !== 2) {
    return { score: 0, isInvalid: true };
  }

  const systolic = parseFloat(parts[0]);
  const diastolic = parseFloat(parts[1]);

  if (isNaN(systolic) || isNaN(diastolic)) {
    return { score: 0, isInvalid: true };
  }

  // Determine systolic category
  let sysCat = 0;
  if (systolic < 120) sysCat = 1;
  else if (systolic >= 120 && systolic <= 129) sysCat = 2;
  else if (systolic >= 130 && systolic <= 139) sysCat = 3;
  else if (systolic >= 140) sysCat = 4;

  // Determine diastolic category
  let diaCat = 0;
  if (diastolic < 80) {
    // Note: Normal and Elevated both have diastolic < 80.
    // The prompt says:
    // Normal: Sys < 120 AND Dia < 80
    // Elevated: Sys 120-129 AND Dia < 80
    // This implies Diastolic < 80 can be category 1 or 2 based on Systolic.
    // But we need to define categories for diastolic independently to pick the max.
    // If Diastolic < 80, it's either Normal or Elevated. Let's call it category 1.
    // If Systolic is 125 (Cat 2), then Max(2, 1) = 2. Correct.
    diaCat = 1; 
  }
  else if (diastolic >= 80 && diastolic <= 89) diaCat = 3;
  else if (diastolic >= 90) diaCat = 4;

  // Final check for the specific "AND" rules
  // If Sys < 120 AND Dia < 80 => 1
  // If Sys 120-129 AND Dia < 80 => 2
  // But wait, the prompt says "If systolic and diastolic readings fall into different risk categories, use the higher risk stage".
  // Let's re-read the rules carefully:
  // Normal (Systolic <120 AND Diastolic <80): 1 pt
  // Elevated (Systolic 120-129 AND Diastolic <80): 2 pts
  // Stage 1 (Systolic 130-139 OR Diastolic 80-89): 3 pts
  // Stage 2 (Systolic >=140 OR Diastolic >=90): 4 pts

  // Let's explicitly define the score for each part:
  const getSysScore = (s) => {
    if (s < 120) return 1;
    if (s >= 120 && s <= 129) return 2;
    if (s >= 130 && s <= 139) return 3;
    if (s >= 140) return 4;
    return 0;
  };

  const getDiaScore = (d) => {
    if (d < 80) return 1; // Covers Normal and Elevated requirements
    if (d >= 80 && d <= 89) return 3;
    if (d >= 90) return 4;
    return 0;
  };

  const sysScore = getSysScore(systolic);
  const diaScore = getDiaScore(diastolic);

  // Use the higher risk stage
  return { score: Math.max(sysScore, diaScore), isInvalid: false };
}

/**
 * Calculates temperature risk score.
 */
function calculateTempRisk(temp) {
  if (temp === null || temp === undefined || temp === '') {
    return { score: 0, isInvalid: true, val: null };
  }

  const val = typeof temp === 'number' ? temp : parseFloat(temp);
  if (isNaN(val)) {
    return { score: 0, isInvalid: true, val: null };
  }

  let score = 0;
  if (val <= 99.5) score = 0;
  else if (val >= 99.6 && val <= 100.9) score = 1;
  else if (val >= 101.0) score = 2; // Prompt says ≥0.101°F, assuming 101.0

  return { score, isInvalid: false, val };
}

/**
 * Calculates age risk score.
 */
function calculateAgeRisk(age) {
  if (age === null || age === undefined || age === '') {
    return { score: 0, isInvalid: true };
  }

  const val = typeof age === 'number' ? age : parseFloat(age);
  if (isNaN(val)) {
    return { score: 0, isInvalid: true };
  }

  let score = 0;
  if (val < 40) score = 1;
  else if (val >= 40 && val <= 65) score = 1;
  else if (val > 65) score = 2;

  return { score, isInvalid: false };
}

/**
 * Processes a single patient record.
 */
function processPatient(patient) {
  const bpRisk = calculateBPRisk(patient.blood_pressure);
  const tempRisk = calculateTempRisk(patient.temperature);
  const ageRisk = calculateAgeRisk(patient.age);

  const isDataQualityIssue = bpRisk.isInvalid || tempRisk.isInvalid || ageRisk.isInvalid;
  const totalScore = bpRisk.score + tempRisk.score + ageRisk.score;

  return {
    patient_id: patient.patient_id,
    totalScore,
    isHighRisk: totalScore >= 4,
    hasFever: !tempRisk.isInvalid && tempRisk.val >= 99.6,
    isDataQualityIssue
  };
}

module.exports = {
  processPatient
};
