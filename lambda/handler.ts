import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { parse } from 'csv-parse/sync';
import Mustache from 'mustache';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import { parse as parseDate, format as formatDate } from 'date-fns';
import { fr } from 'date-fns/locale';
import { S3 } from 'aws-sdk';
import { v4 as uuidv4 } from 'uuid';

import achievementsHTML from "./achievements.html"

interface Competency {
  title: string;
  date: string;
  imagePath: string;
}

interface Student {
  student: string;
  competencies: Competency[];
}


interface CSVOutputData {
  category: string;
  students: Student[];
  headers: string[];
}

interface PDFInputData extends CSVOutputData {
  year: string;
  color: string;
  startDate: Date;
  endDate: Date;
}

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  try {
    if (!event.body) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'No input provided' }),
      };
    }

    // Expecting JSON body with:
    // {
    //   "csv": "<base64 encoded csv>",
    //   "start_date": "YYYY-MM-DD",
    //   "end_date": "YYYY-MM-DD",
    //   "year": "2020-2021",
    //   "color": "#000",
    //   "preview": boolean
    // }
    const body = JSON.parse(event.body);
    if (!body.csv) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'No CSV provided in request body' }),
      };
    }

    const csvData = Buffer.from(body.csv, 'base64').toString('utf-8');
    const records: string[][] = parse(csvData, { delimiter: ',' });

    const pdfData = organizeCSV(records);

    const startDate = new Date(body.start_date);
    const endDate = new Date(body.end_date);
    const year = body.year || '2020-2021';
    const color = body.color || '#000';

    const html = generateHTML({
      ...pdfData,
      startDate,
      endDate,
      year,
      color,
    });

    const preview = body.preview || false;

    if (preview) {
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'text/html' },
        body: html,
      };
    }

    const pdfBuffer = await generatePDF(html);

    // S3 CODE HERE, UPLOAD TO S3 and return URL
    const s3 = new S3({
      region: 'eu-west-3', // or the region of your bucket
    });

    const key = `generated/${uuidv4()}.pdf`;

    await s3
      .putObject({
        Bucket: 'kanjer-generated-pdfs',
        Key: key,
        Body: pdfBuffer,
        ContentType: 'application/pdf',
      })
      .promise();

    // Construct a direct URL to the PDF in S3. If your bucket is private,
    // you'll need to generate a signed URL instead.
    const s3Url = `https://kanjer-generated-pdfs.s3.eu-west-3.amazonaws.com/${key}`;

    return {
      statusCode: 200,
      body: JSON.stringify({ url: s3Url }),
    };

  } catch (error: any) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message }),
    };
  }
};

function organizeCSV(records: string[][]): CSVOutputData {
  const studentColumnOffset = 3;
  const headers = records[0];
  const category = headers[0];
  const students = headers.slice(studentColumnOffset);
  const competencies = records.slice(1);

  const studentsParsed = students.map((student, index) => {
    const studentCompetencies = competencies.filter(comp => comp[index + studentColumnOffset]);
    return {
      student,
      competencies: studentCompetencies.map(item => ({
        title: item[0],
        imagePath: 'https://kanjer-competency-assets.s3.eu-west-3.amazonaws.com/images/' + item[1],
        date: item[index + studentColumnOffset],
      })),
    };
  });

  const filteredStudents = studentsParsed.filter(s => s.competencies.length > 0);

  return {
    category,
    students: filteredStudents,
    headers,
  };
}

function generateHTML(pdfData: PDFInputData) {
  const template = achievementsHTML;

  const dateFormat = 'MM/yyyy';
  const reportDate = formatDate(pdfData.endDate, 'MMMM yyyy', { locale: fr });

  // Filter competencies by date range
  const filteredStudents = pdfData.students.reduce((aggr, student) => {
    const filteredCompetencies = student.competencies.filter(competency => {
      if (!competency.date) return false;
      const parsedDate = parseDate(competency.date, dateFormat, new Date());
      return parsedDate > pdfData.startDate && parsedDate < pdfData.endDate;
    });

    aggr.push({
      ...student,
      competencies: filteredCompetencies,
      category: pdfData.category,
      reportDate,
      year: pdfData.year,
    });

    return aggr;
  }, [] as Student[]);

  if (filteredStudents.length === 0) {
    throw new Error('No student competencies found for Reporting Dates');
  }

  // Create pages for each student, chop the pages by 15 competencies
  const pages: {
    student: Student;
    competencies: Competency[];
    pageIndicator: string;
  }[] = [];
  const pageSize = 15;
  for (const student of filteredStudents) {
    // Calculate page count, with at least 1 page
    const pageCount = Math.max(1, Math.ceil(student.competencies.length / pageSize));
    for (let i = 0; i < pageCount; i++) {
      // if there are more pages then we show an indicator or (<page>/<totalPages>)
      const pageIndicator = pageCount > 1 ? `(Page ${i + 1}/${pageCount})` : '';
      pages.push({
        ...student,
        competencies: student.competencies.slice(i * pageSize, (i + 1) * pageSize),
        pageIndicator,
      });
    }
  }

  const view = {
    ...pdfData,
    students: filteredStudents,
    pages,
  };

  return Mustache.render(template, view);
}

async function generatePDF(html: string): Promise<Buffer> {
  const browser = await puppeteer.launch({
    args: [...chromium.args, '--no-sandbox', '--disable-web-security'],
    executablePath: await chromium.executablePath('/opt/nodejs/node_modules/@sparticuz/chromium/bin'),
    defaultViewport: chromium.defaultViewport,
    headless: chromium.headless,
  });

  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'networkidle2' });
  const pdf = await page.pdf({ format: 'A4', printBackground: true });
  await browser.close();

  return Buffer.from(pdf);
}