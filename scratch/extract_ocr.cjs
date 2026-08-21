const fs = require('fs');

const transcriptPath = 'C:\\Users\\saga\\.gemini\\antigravity\\brain\\65504169-3bca-4b5a-8278-5a2e9f07d4fd\\.system_generated\\logs\\transcript_full.jsonl';
const lines = fs.readFileSync(transcriptPath, 'utf8').split('\n');

let allOcrLines = [];

for (const line of lines) {
  if (!line.trim()) continue;
  try {
    const entry = JSON.parse(line);
    let content = '';
    
    // Sometimes content is a string, sometimes it's an array of parts
    if (typeof entry.content === 'string') {
        content = entry.content;
    } else if (Array.isArray(entry.content)) {
        for (const part of entry.content) {
            if (part.type === 'text') content += part.text + '\n';
        }
    } else if (entry.tool_calls) {
        // Maybe in tool calls? Unlikely
    }

    if (!content) continue;

    // Split content by actual newlines to find NFSE lines
    const cLines = content.split('\n');
    let inOcr = false;
    for (const cLine of cLines) {
        if (cLine.includes('==Start of OCR')) {
            inOcr = true;
        } else if (cLine.includes('==End of OCR')) {
            inOcr = false;
        } else if (inOcr) {
            if (cLine.includes('NFSE.')) {
                allOcrLines.push(cLine.trim());
            }
        }
    }

  } catch (e) {}
}

fs.writeFileSync('scratch/nfse_raw.txt', allOcrLines.join('\n'));
console.log('Extracted lines:', allOcrLines.length);
