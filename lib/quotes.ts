export type Quote = { price: number; moq: number; lead: number; freight: number; specs: string };
export type QuoteField = keyof Quote;
export type BatchQuote = Quote & { quantity: number };
export type QuoteDraft = {
  quantity: number;
  fields: Partial<Quote>;
  alternatives: { quantity: number; price: number; freight: number }[];
};

const fieldNames: Record<QuoteField, string> = {
  price: "单价", moq: "起订量", lead: "交期", freight: "整批运费", specs: "实测规格",
};

export function missingFields(draft: QuoteDraft): QuoteField[] {
  return (Object.keys(fieldNames) as QuoteField[]).filter(key => draft.fields[key] === undefined);
}

export function clarification(draft: QuoteDraft) {
  return `关于 ${draft.quantity} 套的报价，请补充${missingFields(draft).map(key => fieldNames[key]).join("、")}。`;
}

// Each quotation belongs to the batch being discussed. An alternate lot has its own freight.
export function readQuote(text: string, quantity: number, previous?: QuoteDraft): QuoteDraft {
  const [primary, ...alternates] = text.split("另订");
  const draft: QuoteDraft = {
    quantity, fields: previous?.quantity === quantity ? { ...previous.fields } : {},
    alternatives: previous?.quantity === quantity ? [...previous.alternatives] : [],
  };
  const statedQuantity = primary.match(/(\d+)\s*(?:套|件|个)\s*(?:[：:]|按|单价)/);
  if (statedQuantity && Number(statedQuantity[1]) !== quantity) return draft;
  const price = primary.match(/(?:单价|按)\s*[¥￥]?\s*(\d+(?:\.\d+)?)\s*(?:元|\/套)/);
  const moq = primary.match(/(\d+)\s*(?:套|件|个)\s*起订/) ?? primary.match(/最低\s*(\d+)\s*(?:套|件|个)/);
  const lead = primary.match(/(\d+)\s*天(?:内)?发货/);
  const freight = primary.match(/运费\s*[¥￥]?\s*(\d+(?:\.\d+)?)\s*元?(?=[，。；,;\s]|$)/);
  const specs = primary.match(/实测规格\s*([^。\n]+)/);
  if (price && Number(price[1]) > 0) draft.fields.price = Number(price[1]);
  if (moq && Number(moq[1]) > 0) draft.fields.moq = Number(moq[1]);
  if (lead) draft.fields.lead = Number(lead[1]);
  if (freight) draft.fields.freight = Number(freight[1]);
  if (specs) draft.fields.specs = specs[1].trim();
  for (const line of alternates) {
    const row = line.match(/^(\d+)\s*套[：:]\s*单价\s*(\d+(?:\.\d+)?)\s*元[，,]\s*整批运费\s*(\d+(?:\.\d+)?)\s*元/);
    if (!row) continue;
    const batch = { quantity: Number(row[1]), price: Number(row[2]), freight: Number(row[3]) };
    if (batch.quantity > 0 && batch.price > 0 && batch.quantity !== quantity) {
      draft.alternatives = [...draft.alternatives.filter(item => item.quantity !== batch.quantity), batch];
    }
  }
  return draft;
}

export function completedQuotes(draft: QuoteDraft): BatchQuote[] {
  const { price, moq, lead, freight, specs } = draft.fields;
  if (price === undefined || moq === undefined || lead === undefined || freight === undefined || !specs) return [];
  const base = { quantity: draft.quantity, price, moq, lead, freight, specs };
  return [base, ...draft.alternatives.map(item => ({ ...base, ...item }))];
}
