const api = require('./api');
const processor = require('./processor');

async function main() {
  try {
    const patients = await api.fetchAllPatients();
    
    const high_risk_patients = [];
    const fever_patients = [];
    const data_quality_issues = [];

    patients.forEach(patient => {
      const result = processor.processPatient(patient);
      
      if (result.isHighRisk) {
        high_risk_patients.push(result.patient_id);
      }
      
      if (result.hasFever) {
        fever_patients.push(result.patient_id);
      }
      
      if (result.isDataQualityIssue) {
        data_quality_issues.push(result.patient_id);
      }
    });

    console.log(`Processing complete.`);
    console.log(`- High Risk Patients: ${high_risk_patients.length}`);
    console.log(`- Fever Patients: ${fever_patients.length}`);
    console.log(`- Data Quality Issues: ${data_quality_issues.length}`);

    const submission = {
      high_risk_patients,
      fever_patients,
      data_quality_issues
    };

    const response = await api.submitAssessment(submission);
    
    console.log('\n--- Submission Response ---');
    console.log(JSON.stringify(response.data, null, 2));

    if (response.data.success) {
      console.log(`\nFinal Score: ${response.data.results.score}%`);
      console.log(`Status: ${response.data.results.status}`);
    }

  } catch (error) {
    console.error('An error occurred during execution:');
    if (error.response) {
      console.error(`Status: ${error.response.status}`);
      console.error('Data:', JSON.stringify(error.response.data, null, 2));
    } else {
      console.error(error.message);
    }
  }
}

main();
