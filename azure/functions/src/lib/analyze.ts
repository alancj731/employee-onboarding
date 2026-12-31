import {
  getLongRunningPoller,
  isUnexpected,
  type AnalyzeOperationOutput,
  type DocumentIntelligenceClient,
} from "@azure-rest/ai-document-intelligence";
import type { LetterContent } from "./letter";

export type AnalyzeLetter = (pdf: Buffer) => Promise<LetterContent>;

/** Reads the PDF with Document Intelligence's layout model: text and tables. */
export function createAnalyzer(client: DocumentIntelligenceClient): AnalyzeLetter {
  return async (pdf) => {
    const initial = await client.path("/documentModels/{modelId}:analyze", "prebuilt-layout").post({
      contentType: "application/json",
      body: { base64Source: pdf.toString("base64") },
    });
    if (isUnexpected(initial)) {
      throw new Error(`Document Intelligence refused the letter (${initial.status} ${initial.body.error?.code})`);
    }
    const poller = getLongRunningPoller(client, initial, { intervalInMs: 1000 });
    const { body } = await poller.pollUntilDone({ abortSignal: AbortSignal.timeout(60_000) });
    const operation = body as AnalyzeOperationOutput;
    if (operation.status !== "succeeded") throw new Error(`Reading the letter ended as ${operation.status}`);
    return toContent(operation.analyzeResult);
  };
}

export function toContent(result: AnalyzeOperationOutput["analyzeResult"]): LetterContent {
  return {
    lines: (result?.paragraphs ?? []).map((paragraph) => paragraph.content),
    rows: (result?.tables ?? []).flatMap((table) => {
      const rows = Array.from({ length: table.rowCount }, () => Array<string>(table.columnCount).fill(""));
      for (const cell of table.cells) rows[cell.rowIndex]![cell.columnIndex] = cell.content;
      return rows;
    }),
  };
}
