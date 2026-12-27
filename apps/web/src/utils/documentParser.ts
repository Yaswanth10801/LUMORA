/**
 * Client-side document parser for Lumora AI Tutor.
 * Extracts clean textual content from PDF, DOCX, TXT, MD, CSV, and code files.
 */

export interface ParsedDocument {
  id: string
  name: string
  size: number
  type: string
  text: string
}

/**
 * Parses any supported learner file into text content.
 */
export async function parseUploadedFile(file: File): Promise<ParsedDocument> {
  const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  let text = ''

  try {
    if (ext === '.docx') {
      text = await extractDocxText(file)
    } else if (ext === '.pdf') {
      text = await extractPdfText(file)
    } else {
      // Plain text, markdown, json, csv, code files
      text = await file.text()
    }
  } catch (err) {
    console.warn(`[DocumentParser] Failed to parse ${file.name}, using text fallback:`, err)
    try {
      text = await file.text()
    } catch {
      text = `[Document: ${file.name} (${formatFileSize(file.size)}) - binary attachment]`
    }
  }

  // Sanitize and trim
  const cleanText = text.trim() || `[Uploaded file ${file.name} had no readable text]`
  const maxChars = 32000
  const truncatedText =
    cleanText.length > maxChars
      ? `${cleanText.slice(0, maxChars)}\n\n[... Remaining content truncated for tutor context limit ...]`
      : cleanText

  return {
    id: `doc-${String(Date.now())}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    size: file.size,
    type: file.type || ext.slice(1),
    text: truncatedText,
  }
}

/**
 * Extracts text from a .docx file by reading word/document.xml from the PKZip container.
 */
async function extractDocxText(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer()
  const bytes = new Uint8Array(arrayBuffer)
  const view = new DataView(arrayBuffer)

  let offset = 0
  const maxOffset = bytes.length - 30

  while (offset < maxOffset) {
    // Check for local file header signature: 0x04034b50 (PK\x03\x04)
    if (view.getUint32(offset, true) === 0x04034b50) {
      const compMethod = view.getUint16(offset + 8, true)
      const compSize = view.getUint32(offset + 18, true)
      const nameLen = view.getUint16(offset + 26, true)
      const extraLen = view.getUint16(offset + 28, true)

      const nameBytes = bytes.subarray(offset + 30, offset + 30 + nameLen)
      const filename = new TextDecoder('utf-8').decode(nameBytes)

      const dataStart = offset + 30 + nameLen + extraLen
      const dataEnd = dataStart + compSize

      if (filename === 'word/document.xml' && dataEnd <= bytes.length) {
        const compressedData = bytes.subarray(dataStart, dataEnd)
        let xmlString = ''

        if (compMethod === 8 && typeof DecompressionStream !== 'undefined') {
          // Deflated
          const ds = new DecompressionStream('deflate-raw')
          const writer = ds.writable.getWriter()
          void writer.write(compressedData)
          void writer.close()
          const response = new Response(ds.readable)
          xmlString = await response.text()
        } else if (compMethod === 0) {
          // Stored (no compression)
          xmlString = new TextDecoder('utf-8').decode(compressedData)
        }

        if (xmlString) {
          return parseWordXml(xmlString)
        }
      }

      offset = dataEnd > offset ? dataEnd : offset + 1
    } else {
      offset++
    }
  }

  // Fallback if document.xml was not located directly
  return extractPrintableStrings(bytes)
}

/**
 * Parses word/document.xml into paragraphs of readable text.
 */
function parseWordXml(xml: string): string {
  const paragraphs: string[] = []
  const pRegex = /<w:p(?:\s+[^>]*)?>([\s\S]*?)<\/w:p>/g
  let pMatch: RegExpExecArray | null

  while ((pMatch = pRegex.exec(xml)) !== null) {
    const pContent = pMatch[1] ?? ''
    const textPieces: string[] = []
    const tRegex = /<w:t(?:\s+[^>]*)?>([^<]*)<\/w:t>/g
    let tMatch: RegExpExecArray | null

    while ((tMatch = tRegex.exec(pContent)) !== null) {
      if (tMatch[1]) {
        textPieces.push(tMatch[1])
      }
    }

    const paragraphText = textPieces.join('')
    if (paragraphText.trim()) {
      paragraphs.push(paragraphText)
    }
  }

  return paragraphs.length > 0
    ? paragraphs.join('\n\n')
    : xml
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
}

/**
 * Extracts readable text streams and string operators from a PDF file.
 */
async function extractPdfText(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer()
  const bytes = new Uint8Array(arrayBuffer)
  const latinStr = new TextDecoder('latin1').decode(bytes)

  const extractedLines: string[] = []

  // 1. Look for PDF text streams: stream ... endstream
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g
  let streamMatch: RegExpExecArray | null

  while ((streamMatch = streamRegex.exec(latinStr)) !== null) {
    const streamContentRaw = streamMatch[1] ?? ''
    const streamBytes = new Uint8Array(streamContentRaw.length)
    for (let i = 0; i < streamContentRaw.length; i++) {
      streamBytes[i] = streamContentRaw.charCodeAt(i)
    }

    let decodedStreamText = ''
    try {
      if (typeof DecompressionStream !== 'undefined') {
        // Many PDF streams use FlateDecode (zlib header). Strip 2-byte header for deflate-raw
        const stripped = streamBytes.length > 2 ? streamBytes.subarray(2) : streamBytes
        const ds = new DecompressionStream('deflate-raw')
        const writer = ds.writable.getWriter()
        void writer.write(stripped)
        void writer.close()
        decodedStreamText = await new Response(ds.readable).text()
      }
    } catch {
      decodedStreamText = streamContentRaw
    }

    if (decodedStreamText) {
      // Extract (text) Tj
      const tjRegex = /\((.*?)\)\s*Tj/g
      let tjMatch: RegExpExecArray | null
      while ((tjMatch = tjRegex.exec(decodedStreamText)) !== null) {
        if (tjMatch[1]) {
          const cleaned = unescapePdfString(tjMatch[1])
          if (cleaned.trim()) extractedLines.push(cleaned)
        }
      }

      // Extract [(text) ... (text)] TJ
      const tjArrRegex = /\[(.*?)\]\s*TJ/g
      let tjArrMatch: RegExpExecArray | null
      while ((tjArrMatch = tjArrRegex.exec(decodedStreamText)) !== null) {
        const inner = tjArrMatch[1] ?? ''
        const strMatches = inner.match(/\((.*?)\)/g)
        if (strMatches) {
          const joined = strMatches.map((s) => unescapePdfString(s.slice(1, -1))).join('')
          if (joined.trim()) extractedLines.push(joined)
        }
      }
    }
  }

  if (extractedLines.length > 0) {
    return extractedLines.join('\n')
  }

  // Fallback: extract plain printable ASCII sequences from the PDF
  return extractPrintableStrings(bytes)
}

function unescapePdfString(str: string): string {
  return str
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\')
}

function extractPrintableStrings(bytes: Uint8Array): string {
  const result: string[] = []
  let currentWord = ''

  for (const code of bytes) {
    if ((code >= 32 && code <= 126) || code === 10 || code === 13) {
      currentWord += String.fromCharCode(code)
    } else {
      if (currentWord.trim().length > 4) {
        // Filter out obvious binary or PDF structural artifacts
        if (
          !/^[0-9A-Fa-f]{8,}$/.test(currentWord) &&
          !/obj|endobj|stream|xref|trailer/.test(currentWord)
        ) {
          result.push(currentWord.trim())
        }
      }
      currentWord = ''
    }
  }

  return result.join(' ')
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${String(bytes)} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
