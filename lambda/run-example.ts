import { generateStudentsPDF } from "./handler";
import { LocalFileUploadHandler } from "./handler";

async function runExample() {
  // Sample CSV data (base64 encoded)
  const sampleCSV = Buffer.from(`
category,image,student1,student2
Math,math.png,01/2023,02/2023
Science,science.png,03/2023,04/2023
`).toString('base64');

  try {
    const result = await generateStudentsPDF(
      {
        csv: sampleCSV,
        start_date: '2023-01-01',
        end_date: '2023-12-31',
        year: '2023-2024',
        color: '#FF0000',
      },
      new LocalFileUploadHandler('./output')
    );

    console.log('PDF generated successfully!');
    console.log('Output path:', result.url);
  } catch (error) {
    console.error('Error generating PDF:', error);
  }
}

runExample();


