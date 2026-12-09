import { clarification, completedQuotes, missingFields, readQuote, type BatchQuote, type Quote, type QuoteDraft, type QuoteField } from "./quotes";
export type { Quote } from "./quotes";

export const questions = ["阶梯价", "运费", "能否降低起订量", "交期", "能否定制包装", "是否有现货"] as const;
export const checks = ["规格尺寸", "材质与结构", "SKU 与颜色", "包装要求"] as const;
export const stages = ["采集初筛", "选款确认", "1688 找款", "利润定价", "启动上新"] as const;

export type Template = {
  auto: boolean;
  quantity: number | null;
  specs: boolean;
  packaging: string;
  logo: boolean;
  tax: boolean;
  sample: string;
  delivery: number;
  questions: (typeof questions)[number][];
  timeout: number;
  script: string;
};

export type Settings = { limit: number; quantity: number; deviation: number; margin: number };
export type Collection = { source: "SIF + Keepa" | "SIF" | "Keepa"; minPrice: number; minSales: number };
export type Message = { sender: "AI 自动发送" | "采购运营（经 AI 发送）" | "供应商"; text: string; at: number };
export type Supplier = {
  id: string;
  name: string;
  location: string;
  level: string;
  listPrice: number;
  listMoq: number;
  url?: string;
  quote?: Quote;
  quoteAt?: number;
  inquiryQuantity?: number;
  quoteQuantity?: number;
  batchQuotes?: Record<number, BatchQuote>;
  draft?: QuoteDraft;
  pricingHistory: { price: number; quantity?: number; source: "AI 询价" | "人工修正"; at: number }[];
  compared: boolean;
  messages: Message[];
  round: number;
  lastSent?: number;
  pending?: { due: number; text: string; quantity?: number; kind?: "clarification" | "sample" };
  read?: boolean;
};

export type Pricing = { sale: number; purchase: number; freight: number; inbound: number; fba: number; rate: number; confirmed: boolean };
export type Product = {
  id: string;
  asin: string;
  name: string;
  category: string;
  image: number;
  specs: string;
  price: number;
  sales: number;
  source: "SIF" | "Keepa";
  stage: "collect" | "review" | "rejected" | "sourcing" | "launched";
  suppliers: Supplier[];
  round: number;
  firstRoundAt?: number;
  selected?: string;
  inquiryQuantity?: number;
  purchaseQuantity?: number;
  checked?: { at: number; note: string };
  pricing?: Pricing;
  launch?: { store: string; owner: string; step: number };
};

export type Workspace = { version: 1; template: Template; settings: Settings; collection: Collection; products: Product[]; importIndex: number };

export const initialTemplate: Template = {
  auto: true, quantity: null, specs: true, packaging: "单件独立 OPP 袋，外箱贴 SKU 标",
  logo: false, tax: false, sample: "要样，样品费可退", delivery: 15,
  questions: [...questions.slice(0, 4)], timeout: 24, script: "",
};

export const currency = (value: number) => `¥${value.toFixed(2)}`;
export const dateTime = (at: number) => new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
}).format(at).replace("/", ".");
export const timeOnly = (at: number) => new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
}).format(at);

export function messageText(product: Product, template: Template, settings: Settings) {
  const quantity = String(template.quantity ?? settings.quantity);
  const specs = template.specs ? product.specs : "";
  if (template.script.trim()) {
    return template.script.replace(/\{(商品|数量|规格)\}/g, (_, key: string) => ({ 商品: product.name, 数量: quantity, 规格: specs })[key] ?? "");
  }
  const details = [
    `${quantity} 套`, specs && `规格 ${specs}`, template.packaging,
    template.logo ? "需要定制 Logo" : "不定制", template.tax ? "含税" : "不含税", template.sample,
    `期望 ${template.delivery} 天内发货`,
  ].filter(Boolean);
  const ask = template.questions.length ? `麻烦报一下${template.questions.join("、")}。` : "麻烦提供报价，谢谢。";
  return `您好，想询 ${product.name}，${details.join("，")}。${ask}`;
}

const catalog = [
  { asin: "B0CZ7N4Q2L", name: "铝合金折叠笔记本支架", category: "电脑配件", specs: "24 × 16 × 4 cm / 620 g", price: 29.99, sales: 580, source: "Keepa" },
  { asin: "B0D1K8R5NM", name: "便携不锈钢保温杯 500ml", category: "日用家居", specs: "500 ml / 290 g", price: 24.99, sales: 460, source: "SIF" },
  { asin: "B0CWR9T6F2", name: "硅胶宠物舔食垫", category: "宠物用品", specs: "20 × 20 × 1 cm / 155 g", price: 15.99, sales: 720, source: "Keepa" },
  { asin: "B0DY3J8XK4", name: "旅行收纳袋四件套", category: "旅行收纳", specs: "4 件套 / 320 g", price: 27.99, sales: 360, source: "SIF" },
  { asin: "B0DB6H2LQ7", name: "磁吸桌面理线器", category: "桌面收纳", specs: "5 个装 / 45 g", price: 12.99, sales: 680, source: "SIF" },
  { asin: "B0DT5P9M3J", name: "桌面铝合金手机支架", category: "数码配件", specs: "10 × 8 × 12 cm / 180 g", price: 19.99, sales: 510, source: "Keepa" },
] as const;

const vendors = [
  ["深圳市卓立五金制品厂", "广东 深圳", "超级工厂"],
  ["东莞市铭锐精密科技有限公司", "广东 东莞", "实力商家"],
  ["义乌市万集日用品有限公司", "浙江 义乌", "诚信通"],
  ["宁波市诚合制造有限公司", "浙江 宁波", "实力商家"],
  ["广州市简物供应链有限公司", "广东 广州", "诚信通"],
  ["佛山市汇创实业有限公司", "广东 佛山", "实力商家"],
  ["台州市佳品日用品厂", "浙江 台州", "诚信通"],
  ["金华市启丰工贸有限公司", "浙江 金华", "诚信通"],
] as const;

export function createCandidates(product: Product, count: number): Supplier[] {
  const existing = new Set(product.suppliers.map(supplier => supplier.id));
  return vendors.map(([name, location, level], index): Supplier => ({
    id: `${product.id}-vendor-${index}`, name, location, level, round: 0,
    listPrice: Number(([29.8, 25.5, 9.8, 30, 5.8, 16.8][product.image] + index * 1.4).toFixed(2)),
    listMoq: 100 + (index % 3) * 50, compared: false, messages: [], pricingHistory: [],
  })).filter(supplier => !existing.has(supplier.id)).slice(0, Math.max(0, count));
}

export function initialQuantity(supplier: Supplier): number | undefined {
  if (supplier.inquiryQuantity) return supplier.inquiryQuantity;
  const first = supplier.messages.find(message => message.sender === "AI 自动发送");
  const legacy = first?.text.match(/，(\d+)\s*套[，。]/);
  return legacy ? Number(legacy[1]) : undefined;
}

export function inquiryQuantity(product: Product, fallback: number): number {
  if (product.inquiryQuantity) return product.inquiryQuantity;
  for (const supplier of product.suppliers) {
    const original = initialQuantity(supplier);
    if (original) return original;
  }
  return fallback;
}

export function quoteForBatch(supplier: Supplier, quantity: number): BatchQuote | undefined {
  const stored = supplier.batchQuotes?.[quantity];
  if (stored) return stored;
  if (supplier.quote && (supplier.quoteQuantity ?? initialQuantity(supplier)) === quantity) {
    return { ...supplier.quote, quantity };
  }
}

export function recordQuotes(supplier: Supplier, quotes: BatchQuote[], source: "AI 询价" | "人工修正", at: number): Supplier {
  const batchQuotes = { ...supplier.batchQuotes };
  const oldQuantity = supplier.quoteQuantity ?? initialQuantity(supplier);
  if (oldQuantity && supplier.quote) batchQuotes[oldQuantity] = { ...supplier.quote, quantity: oldQuantity };
  for (const quote of quotes) batchQuotes[quote.quantity] = quote;
  return {
    ...supplier, batchQuotes, quote: quotes[0], quoteQuantity: quotes[0].quantity, quoteAt: at, draft: undefined,
    pricingHistory: [...supplier.pricingHistory, ...quotes.map(quote => ({ price: quote.price, quantity: quote.quantity, source, at }))],
  };
}

function mockTerms(product: Product, supplier: Supplier, index: number, quantity: number, negotiate: boolean): Quote {
  const baseQuantity = initialQuantity(supplier) ?? quantity;
  const known = quoteForBatch(supplier, quantity);
  const discount = quantity >= baseQuantity ? 1.4 + (index % 3) * 0.9 : 0.4;
  const price = Math.max(0.5, (known?.price ?? supplier.listPrice - discount) - (negotiate ? 0.8 : 0));
  return {
    price: Number(price.toFixed(2)), moq: Math.max(1, Math.min(quantity, supplier.listMoq - 50)),
    lead: 7 + index % 4, freight: Math.ceil((18 + index * 3) * quantity / baseQuantity),
    specs: product.image === 0 ? "24 × 16.5 × 4 cm / 635 g" : product.specs,
  };
}

function replyFields(terms: Quote): Record<QuoteField, string> {
  return {
    price: `单价 ${terms.price.toFixed(2)} 元/套`, moq: `${terms.moq} 套起订`, lead: `${terms.lead} 天内发货`,
    freight: `整批运费 ${terms.freight} 元`, specs: `实测规格 ${terms.specs}`,
  };
}

function supplierReply(product: Product, supplier: Supplier, index: number, quantity: number, negotiate = false, partial = false) {
  const terms = mockTerms(product, supplier, index, quantity, negotiate);
  const fields = replyFields(terms);
  const facts = [fields.price, fields.moq, fields.lead];
  if (!partial) facts.push(fields.freight, fields.specs);
  const bulkPrice = Math.max(0.1, terms.price * 0.95).toFixed(2);
  return `${quantity} 套：${facts.join("。")}。另订${quantity * 2} 套：单价 ${bulkPrice} 元，整批运费 ${Math.ceil(terms.freight * 1.6)} 元。`;
}

function withReply(product: Product, supplier: Supplier, index: number, reply: string, at: number, quantity: number): Supplier {
  const next: Supplier = {
    ...supplier, pending: undefined, read: true,
    messages: [...supplier.messages, { sender: "供应商", text: reply, at }],
  };
  if (supplier.pending?.kind === "sample" || (!supplier.pending?.kind && reply.startsWith("可以寄样"))) return next;
  const isSupplement = supplier.pending?.kind === "clarification";
  const draft = readQuote(reply, quantity, isSupplement ? supplier.draft : undefined);
  const quotes = completedQuotes(draft);
  if (quotes.length) {
    if (canInquire(product) && quotes[0].moq < supplier.listMoq && quotes[0].moq !== supplier.quote?.moq) {
      next.messages.push({ sender: "AI 自动发送", text: "收到，小单价格和起订量已记录，样品稍后由人确认是否要。", at });
    }
    return recordQuotes(next, quotes, "AI 询价", at);
  }
  next.draft = draft;
  if (!isSupplement && canInquire(product)) {
    next.messages.push({ sender: "AI 自动发送", text: clarification(draft), at });
    const facts = replyFields(mockTerms(product, supplier, index, quantity, false));
    next.pending = { due: at + 2300, quantity, kind: "clarification", text: missingFields(draft).map(key => facts[key]).join("。") + "。" };
  }
  return next;
}

export const canInquire = (product: Product) => product.stage === "sourcing" && !product.checked;
export const replyCount = (product: Product) => product.suppliers.filter(supplier => supplier.messages.some(message => message.sender === "供应商")).length;
export const progress = (product: Product) => Number(product.suppliers.length > 0) + Number(Boolean(product.selected)) + Number(Boolean(product.checked)) + Number(Boolean(product.launch));

export function sendRound(product: Product, template: Template, settings: Settings, now: number): Product {
  if (!canInquire(product)) return product;
  const recipients = product.suppliers.filter(supplier => !supplier.pending && !supplier.messages.some(message => message.sender === "供应商"));
  if (!recipients.length) return product;
  const targetIds = new Set(recipients.map(supplier => supplier.id));
  const round = product.round + 1;
  const quantity = inquiryQuantity(product, template.quantity ?? settings.quantity);
  return {
    ...product, round, inquiryQuantity: quantity, firstRoundAt: product.firstRoundAt ?? now,
    suppliers: product.suppliers.map((supplier, index) => {
      if (!targetIds.has(supplier.id)) return supplier;
      const text = supplier.lastSent ? `您好，跟进一下上一轮关于 ${product.name} 的询价，方便提供报价和交期吗？` : messageText(product, { ...template, quantity }, settings);
      const pending = (index + round) % 3 !== 0 ? { due: now + 1800 + index * 550, quantity, text: supplierReply(product, supplier, index, quantity, false, index === 0) } : undefined;
      return { ...supplier, inquiryQuantity: quantity, round, lastSent: now, read: Boolean(index % 2), pending, messages: [...supplier.messages, { sender: "AI 自动发送", text, at: now }] };
    }),
  };
}

export function sendNewSupplier(product: Product, added: Supplier, template: Template, settings: Settings, now: number): Product {
  const next = { ...product, suppliers: [...product.suppliers, added] };
  if (!template.auto || !canInquire(product)) return next;
  if (!product.round) return sendRound(next, template, settings, now);
  const quantity = inquiryQuantity(product, template.quantity ?? settings.quantity);
  const sent: Supplier = {
    ...added, inquiryQuantity: quantity, round: 1, lastSent: now, messages: [{ sender: "AI 自动发送", text: messageText(product, { ...template, quantity }, settings), at: now }],
    pending: { due: now + 2400, quantity, text: supplierReply(product, added, next.suppliers.length - 1, quantity) },
  };
  return { ...product, suppliers: [...product.suppliers, sent] };
}

export function sendFollowup(product: Product, supplierId: string, text: string, now: number): Product {
  if (!canInquire(product) || !text.trim()) return product;
  const index = product.suppliers.findIndex(supplier => supplier.id === supplierId);
  const target = product.suppliers[index];
  if (!target?.lastSent || target.pending) return product;
  const explicit = text.match(/(\d+)\s*(?:套|件|个)/);
  const quantity = explicit ? Number(explicit[1]) : target.quoteQuantity ?? initialQuantity(target) ?? product.inquiryQuantity ?? 100;
  if (!Number.isSafeInteger(quantity) || quantity <= 0) return product;
  const sample = /样品|寄样/.test(text);
  return {
    ...product,
    round: Math.max(1, product.round),
    firstRoundAt: product.firstRoundAt ?? now,
    suppliers: product.suppliers.map(supplier => {
      if (supplier.id !== supplierId || !supplier.lastSent || supplier.pending) return supplier;
      return {
        ...supplier, round: Math.max(supplier.round, 1), lastSent: now,
        messages: [...supplier.messages, { sender: "采购运营（经 AI 发送）", text: text.trim(), at: now }],
        pending: {
          due: now + 2100, quantity, kind: sample ? "sample" : undefined,
          text: sample ? "可以寄样，样品费 20 元，大货确认后可退。" : supplierReply(product, supplier, index, quantity, /便宜|优惠|降价/.test(text)),
        },
      };
    }),
  };
}

export function syncReplies(workspace: Workspace, now: number): Workspace {
  let changed = false;
  const products = workspace.products.map(product => {
    if (!product.suppliers.some(supplier => supplier.pending && supplier.pending.due <= now)) return product;
    changed = true;
    return {
      ...product,
      suppliers: product.suppliers.map((supplier, index) =>
        supplier.pending && supplier.pending.due <= now ? withReply(product, supplier, index, supplier.pending.text, supplier.pending.due,
          supplier.pending.quantity ?? initialQuantity(supplier) ?? workspace.settings.quantity) : supplier),
    };
  });
  return changed ? { ...workspace, products } : workspace;
}

export function supplierStatus(supplier: Supplier, timeout: number, now: number) {
  if (supplier.draft) return supplier.pending ? "正在补询" : "待补录报价";
  if (supplier.quote) return "已回复";
  if (supplier.messages.some(message => message.sender === "供应商")) return "待补录报价";
  if (!supplier.lastSent) return "待询价";
  if (supplier.pending) return "等待回复";
  const hours = Math.max(0, Math.floor((now - supplier.lastSent) / 3_600_000));
  if (hours >= timeout) return `${hours} 小时未回复`;
  return supplier.read ? "已读，等回复" : "等待回复";
}

export function deviation(supplier: Supplier, siblings: Supplier[]) {
  const quantity = supplier.quoteQuantity ?? initialQuantity(supplier);
  if (!quantity) return null;
  const prices = siblings.filter(item => item.id !== supplier.id)
    .flatMap(item => { const offer = quoteForBatch(item, quantity); return offer && offer.moq <= quantity ? [offer.price] : []; });
  if (!supplier.quote || !prices.length) return null;
  const mean = prices.reduce((total, price) => total + price, 0) / prices.length;
  return mean > 0 ? Math.abs(supplier.quote.price - mean) / mean * 100 : null;
}

export function estimatePricing(product: Product, firstBatch: number): Pricing {
  const supplier = product.suppliers.find(supplier => supplier.id === product.selected);
  const quantity = product.purchaseQuantity ?? supplier?.quoteQuantity ?? (supplier && initialQuantity(supplier)) ?? firstBatch;
  const historic = supplier && !product.purchaseQuantity && !supplier.batchQuotes ? supplier.quote : undefined;
  const quote = (supplier && quoteForBatch(supplier, quantity)) ?? historic;
  const lotSize = historic ? Math.max(quantity, historic.moq) : quantity;
  return {
    sale: Math.round(product.price * 7.2), purchase: quote?.price ?? supplier?.listPrice ?? 0,
    freight: Number(((quote?.freight ?? 0) / lotSize).toFixed(2)),
    inbound: 18, fba: 27, rate: 15, confirmed: false,
  };
}

export function calculateProfit(pricing: Pricing) {
  const platformFee = pricing.sale * pricing.rate / 100;
  const cost = pricing.purchase + pricing.freight + pricing.inbound + pricing.fba + platformFee;
  const profit = pricing.sale - cost;
  return { platformFee, cost, profit, margin: pricing.sale > 0 ? profit / pricing.sale * 100 : 0 };
}

const defaultSettings: Settings = { limit: 5, quantity: 100, deviation: 20, margin: 20 };
const sampleTime = Date.parse("2026-12-08T09:24:00+08:00");
const productBase = (index: number, id: string): Product => ({
  ...catalog[index], id, image: index, stage: "collect", suppliers: [], round: 0,
});

export function initialWorkspace(): Workspace {
  const counts = [5, 4, 3, 4, 3, 3];
  const replies = [4, 2, 3, 3, 0, 3];
  const products = counts.map((count, index): Product => {
    const product: Product = { ...productBase(index, `P-${1001 + index}`), stage: "sourcing", inquiryQuantity: 100 };
    const firstRoundAt = sampleTime - index * 330_000;
    const round = index === 0 ? 2 : 1;
    const suppliers = createCandidates(product, count).map((supplier, vendorIndex) => {
      const first: Supplier = {
        ...supplier, round: 1, lastSent: firstRoundAt, read: vendorIndex % 2 === 0,
        messages: [{ sender: "AI 自动发送", text: messageText(product, initialTemplate, defaultSettings), at: firstRoundAt }],
      };
      if (index === 0 && vendorIndex >= 3) {
        first.round = 2;
        first.lastSent = firstRoundAt + 14_400_000;
        first.messages.push({ sender: "AI 自动发送", text: "您好，跟进一下上一轮询价，方便提供报价和交期吗？", at: first.lastSent });
      }
      return vendorIndex < replies[index] ? {
        ...withReply(product, first, vendorIndex, supplierReply(product, supplier, vendorIndex, 100), (first.lastSent ?? firstRoundAt) + 1_020_000, 100),
        compared: vendorIndex < (index === 0 ? 2 : 1),
      } : first;
    });
    const selected = [2, 3, 5].includes(index) ? suppliers[0].id : undefined;
    const checked = [3, 5].includes(index) ? { at: firstRoundAt + 21_600_000, note: "已确认供应商实测规格与包装要求。" } : undefined;
    const sourced: Product = { ...product, suppliers, selected, checked, round, firstRoundAt, stage: index === 5 ? "launched" : "sourcing" };
    return index === 5 ? {
      ...sourced, pricing: { ...estimatePricing(sourced, 100), confirmed: true },
      launch: { store: "Amazon 美国站", owner: "陈晨", step: 0 },
    } : sourced;
  });
  products.push(
    { ...productBase(0, "P-1007"), asin: "B0DQ4Y1WC7", name: "便携折叠平板电脑支架" },
    { ...productBase(3, "P-1008"), asin: "B0DR8K7XY2", name: "轻量旅行收纳袋六件套" },
    { ...productBase(1, "P-1009"), asin: "B0DP2W6RZ9", name: "不锈钢真空保温杯 350ml", stage: "review" },
    { ...productBase(4, "P-1010"), asin: "B0DX8S4WZ5", name: "桌面磁吸线材固定夹", stage: "review" },
  );
  return {
    version: 1, template: initialTemplate, settings: defaultSettings,
    collection: { source: "SIF + Keepa", minPrice: 12, minSales: 250 },
    products, importIndex: 0,
  };
}

export function collectProducts(workspace: Workspace) {
  const products = catalog.map((_, index): Product => {
    const variant = workspace.importIndex + 1;
    const product = productBase(index, `M-${variant}-${index}`);
    return { ...product, name: `${product.name} · 候选 ${variant}`, asin: `B0M${String(variant * 10 + index).padStart(7, "0")}` };
  }).filter(product => (workspace.collection.source === "SIF + Keepa" || product.source === workspace.collection.source)
    && product.price >= workspace.collection.minPrice && product.sales >= workspace.collection.minSales);
  return { ...workspace, importIndex: workspace.importIndex + 1, products: [...workspace.products, ...products] };
}
