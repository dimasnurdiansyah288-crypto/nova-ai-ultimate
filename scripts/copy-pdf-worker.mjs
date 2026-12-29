import { copyFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const source = resolve('node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs');
const destinationDirectory = resolve('public');
const destination = resolve(destinationDirectory, 'pdf.worker.mjs');

await mkdir(destinationDirectory, { recursive: true });
await copyFile(source, destination);
console.log('Prepared local PDF.js worker.');
