import fs from "fs";
import { createRequire } from "module";

const require = createRequire(import.meta.url);

const pdfParse = require("pdf-parse/lib/pdf-parse.js");

export async function extractPdfText(filePath) {

    const dataBuffer = fs.readFileSync(filePath);

    const data = await pdfParse(dataBuffer);

    return data.text;
}