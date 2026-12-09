"use client";

import { useState } from "react";
import { ArrowDownRight, ArrowLeft, Check, ClipboardCheck, Clock3, ExternalLink, MessageCircle, Plus, ScanSearch, Sparkles, Store, TriangleAlert } from "lucide-react";
import {
  canInquire, checks, currency, dateTime, deviation, initialQuantity, inquiryQuantity, quoteForBatch, recordQuotes, replyCount, sendFollowup, sendNewSupplier, sendRound, supplierStatus, timeOnly,
  type Product, type Quote, type Supplier, type Workspace,
} from "@/lib/workspace";
import { Empty, NumberField, Overlay, Pill, ProductIdentity } from "./ui";

type DetailProps = {
  product: Product;
  workspace: Workspace;
  now: number;
  save: (change: (product: Product) => Product) => void;
  notify: (message: string) => void;
  onClose: () => void;
  onPrice: () => void;
};

const updateSupplier = (product: Product, id: string, change: (supplier: Supplier) => Supplier): Product =>
  ({ ...product, suppliers: product.suppliers.map(supplier => supplier.id === id ? change(supplier) : supplier) });

export function SourcingDetail({ product, workspace, now, save, notify, onClose, onPrice }: DetailProps) {
  const [tab, setTab] = useState<"candidates" | "compare" | "check">("candidates");
  const [conversation, setConversation] = useState<string | null>(null);
  const [add, setAdd] = useState(false);
  const [confirmed, setConfirmed] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [specResult, setSpecResult] = useState<"match" | "different" | null>(null);
  const { template, settings } = workspace;
  const inquiryAllowed = canInquire(product);
  const canSendRound = inquiryAllowed && product.suppliers.some(supplier => !supplier.pending && !supplier.messages.some(message => message.sender === "供应商"));
  const replies = replyCount(product);
  const requested = inquiryQuantity(product, template.quantity ?? settings.quantity);
  const [quantityInput, setQuantityInput] = useState(String(product.purchaseQuantity ?? requested));
  const quantity = Number(quantityInput);
  const validQuantity = Number.isSafeInteger(quantity) && quantity > 0;
  const compared = product.suppliers.filter(supplier => supplier.compared).sort((a, b) => {
    const price = (supplier: Supplier) => quoteForBatch(supplier, quantity)?.price ?? (supplier.quote ? Infinity : supplier.listPrice);
    return price(a) - price(b);
  });
  const batchSizes = [...new Set(compared.flatMap(supplier => {
    const original = supplier.quoteQuantity ?? initialQuantity(supplier);
    return [...(supplier.quote && original ? [original] : []), ...Object.values(supplier.batchQuotes ?? {}).map(offer => offer.quantity)];
  }))].sort((a, b) => a - b);
  const active = product.suppliers.find(supplier => supplier.id === conversation);
  const selected = product.suppliers.find(supplier => supplier.id === product.selected);
  const canAdd = inquiryAllowed && product.suppliers.length < settings.limit;
  const tabs = [
    { key: "candidates", text: `候选货源 ${product.suppliers.length}` },
    { key: "compare", text: `比价 ${compared.length}` },
    { key: "check", text: "同款核对" },
  ] as const;

  return <Overlay drawer title={product.name} header={<ProductIdentity product={product} />} onClose={onClose}>
    {active ? <Conversation key={active.id} supplier={active} product={product} now={now} timeout={template.timeout} quantity={validQuantity ? quantity : requested}
      threshold={settings.deviation} onBack={() => setConversation(null)} onSend={message => {
        save(current => sendFollowup(current, active.id, message, Date.now()));
        notify("模拟追问已发送");
      }} onCorrect={quote => {
        const at = Date.now();
        save(current => updateSupplier(current, active.id, supplier => {
          const edited = recordQuotes(supplier, [quote], "人工修正", at);
          if (supplier.pending?.kind === "clarification" && supplier.pending.quantity === quote.quantity) edited.pending = undefined;
          return edited;
        }));
        notify("报价已修正");
      }} /> : <>
      <div className="detail-summary">
        <div className="detail-summary-icon"><Sparkles size={20} /></div>
        <div className="min-w-0">
          <strong>{product.round ? `AI 已按模板询价 · 第 ${product.round} 轮` : "待发起首轮询价"}</strong>
          <div>{product.firstRoundAt ? `首轮 ${dateTime(product.firstRoundAt)} · ` : ""}{product.suppliers.length} 家候选 · {replies} 家已回复 · {product.suppliers.length - replies} 家未回复</div>
        </div>
        {inquiryAllowed ? <button className="button primary" disabled={!canSendRound} onClick={() => {
          save(current => sendRound(current, template, settings, Date.now()));
          notify(product.round ? "已向未回复的货源发起模拟询价" : "首轮模拟询价已发出");
        }}><Sparkles size={15} />{product.round ? "再询一轮" : "AI 询一轮"}</button> : <Pill tone="green">询价已结束</Pill>}
      </div>
      <div className="detail-tabs" role="tablist" aria-label="货源详情">
        {tabs.map(item => <button key={item.key} type="button" role="tab" aria-selected={tab === item.key} onClick={() => { setTab(item.key); setAdd(false); }}>{item.text}</button>)}
      </div>
      {tab === "candidates" && <section className="detail-section" role="tabpanel" aria-label="候选货源">
        <div className="section-row">
          <h3>候选货源</h3>
          <button className="button secondary small" disabled={!canAdd} onClick={() => setAdd(current => !current)}><Plus size={15} />{add ? "收起" : "添加货源"}</button>
        </div>
        {add && <AddSupplier onAdd={supplier => {
          save(current => current.suppliers.length < settings.limit ? sendNewSupplier(current, supplier, template, settings, Date.now()) : current);
          setAdd(false);
          notify(template.auto ? "货源已添加，已发起模拟询价" : "货源已添加");
        }} />}
        {product.suppliers.length ? product.suppliers.map(supplier => <SupplierCard key={supplier.id} supplier={supplier} product={product} now={now}
          timeout={template.timeout} threshold={settings.deviation} onConversation={() => setConversation(supplier.id)}
          onCompare={() => {
            save(current => updateSupplier(current, supplier.id, value => ({ ...value, compared: true })));
            notify(supplier.quote ? "已将询价报价加入比价" : "已将页面价格加入比价");
          }} />) : <Empty detail="添加至少一家货源后即可发起询价。">暂无候选货源</Empty>}
      </section>}
      {tab === "compare" && <section className="detail-section" role="tabpanel" aria-label="比价">
        <div className="section-row"><h3>比价明细</h3>{selected && <Pill tone="green">已选定货源</Pill>}</div>
        {compared.length > 0 && <NumberField label="采购数量（套）" required min={1} step={1} value={quantityInput} disabled={!inquiryAllowed}
          onChange={event => setQuantityInput(event.target.value)} />}
        {inquiryAllowed && batchSizes.length > 1 && <div className="shortcuts" aria-label="已有报价数量">{batchSizes.map(size =>
          <button key={size} type="button" className={`button small ${quantity === size ? "soft" : "secondary"}`} aria-pressed={quantity === size}
            onClick={() => setQuantityInput(String(size))}>{size} 套</button>)}</div>}
        {compared.length ? compared.map(supplier => {
          const offer = quoteForBatch(supplier, quantity);
          const source = supplier.pricingHistory.filter(entry => entry.quantity === quantity).at(-1)?.source ?? "AI 询价";
          const usePage = !supplier.quote && !supplier.draft && quantity >= supplier.listMoq;
          const eligible = validQuantity && (offer ? quantity >= offer.moq : usePage);
          const isSelected = supplier.id === product.selected && quantity === (product.purchaseQuantity ?? requested);
          return <article className={`compare-row ${isSelected ? "is-selected" : ""}`} key={supplier.id}>
            <div><strong>{supplier.name}</strong><div className="muted text-sm mt-1">{supplier.location} · {supplier.level}</div></div>
            <div className="compare-price"><strong>{offer || usePage ? currency(offer?.price ?? supplier.listPrice) : "—"}</strong>
              <Pill tone={offer ? "blue" : "neutral"}>{offer ? source : usePage ? "页面原价" : "待确认报价"}</Pill></div>
            <div className="compare-meta">
              <span>起订 <strong>{offer?.moq ?? supplier.quote?.moq ?? supplier.listMoq} 套</strong></span>
              <span>交期 <strong>{offer ? `${offer.lead} 天` : "—"}</strong></span>
              <span>整批运费 <strong>{offer ? currency(offer.freight) : "—"}</strong></span>
            </div>
            <div className="supplier-actions">
              <button className="button secondary small" onClick={() => setConversation(supplier.id)}>价格历史</button>
              {inquiryAllowed && !eligible && validQuantity && supplier.lastSent && <button className="button soft small" disabled={Boolean(supplier.pending)} onClick={() => {
                const question = `请确认 ${quantity} 套的单价、起订量和整批运费。`;
                save(current => sendFollowup(current, supplier.id, question, Date.now()));
                setConversation(supplier.id);
              }}>补询此数量</button>}
              {isSelected ? <Pill tone="green"><Check size={13} />已选定</Pill> : <button className="button primary small" disabled={!inquiryAllowed || !eligible} onClick={() => {
                save(current => ({ ...current, selected: supplier.id, purchaseQuantity: quantity }));
                setConfirmed([]);
                setNote("");
                setSpecResult(null);
                notify("已选定采购货源");
              }}>选定货源</button>}
            </div>
          </article>;
        }) : <Empty detail="在候选货源中点击「加入比价」。">暂无比价货源</Empty>}
      </section>}
      {tab === "check" && <section className="detail-section" role="tabpanel" aria-label="同款核对">
        <div className="section-row"><h3>同款核对</h3>{product.checked && <Pill tone="green" dot>核对通过</Pill>}</div>
        {selected ? <>
          <div className="check-info">
            <div><span>采购货源</span><strong>{selected.name}</strong></div>
            <div><span>采购数量</span><strong>{product.purchaseQuantity ?? requested} 套</strong></div>
            <div><span>亚马逊页面规格</span><strong>{product.specs}</strong></div>
            <div><span>供应商实测规格</span><strong>{selected.quote?.specs || "待供应商提供"}</strong></div>
          </div>
          {product.checked ? <div className="form-stack">
            <div className="notice success"><ClipboardCheck size={17} />{dateTime(product.checked.at)} 核对通过{product.checked.note ? ` · ${product.checked.note}` : ""}</div>
            {product.stage !== "launched" && <div className="form-actions"><button className="button primary" onClick={onPrice}>前往利润定价</button></div>}
          </div> : <form className="form-stack" onSubmit={event => {
            event.preventDefault();
            if (confirmed.length !== checks.length) return;
            save(current => ({ ...current, checked: { at: Date.now(), note: note.trim() } }));
            notify("同款核对已通过");
          }}>
            {selected.quote?.specs && <div className="section-row">
              <button type="button" className="button secondary small" onClick={() => {
                const matches = selected.quote?.specs.replace(/\s/g, "") === product.specs.replace(/\s/g, "");
                setSpecResult(matches ? "match" : "different");
                if (matches) setConfirmed(current => current.includes("规格尺寸") ? current : [...current, "规格尺寸"]);
              }}><ScanSearch size={15} />自动核对规格</button>
              {specResult && <span className={specResult === "match" ? "good" : "warn"} role="status">{specResult === "match" ? "规格一致" : "规格有差异，请人工核对"}</span>}
            </div>}
            <fieldset className="field"><legend>核对清单</legend>
              <div className="check-grid">{checks.map(item => <label className="check-option" key={item}>
                <input type="checkbox" checked={confirmed.includes(item)} onChange={event => setConfirmed(current => event.target.checked ? [...current, item] : current.filter(value => value !== item))} />
                {item}
              </label>)}</div>
            </fieldset>
            <label className="field"><span>核对备注</span><textarea rows={3} value={note} onChange={event => setNote(event.target.value)} placeholder="记录规格差异或供应商确认结果" /></label>
            <div className="form-actions"><button className="button primary" disabled={confirmed.length !== checks.length} type="submit"><Check size={17} />确认核对通过</button></div>
          </form>}
        </> : <Empty detail="请在比价中选定采购货源。">尚未选定货源</Empty>}
      </section>}
    </>}
  </Overlay>;
}

function SupplierCard({ supplier, product, now, timeout, threshold, onConversation, onCompare }: {
  supplier: Supplier; product: Product; now: number; timeout: number; threshold: number; onConversation: () => void; onCompare: () => void;
}) {
  const quote = supplier.quote;
  const difference = deviation(supplier, product.suppliers);
  const saving = quote ? supplier.listPrice - quote.price : 0;
  return <article className="supplier-card">
    <div className="supplier-head">
      <div className="supplier-icon"><Store size={19} /></div>
      <div className="min-w-0 flex-1"><h4>{supplier.name}</h4><p>{supplier.location} · {supplier.level}</p></div>
      <Pill tone={quote ? "green" : supplier.lastSent ? "amber" : "neutral"} dot>{supplierStatus(supplier, timeout, now)}</Pill>
    </div>
    <dl className="supplier-figures">
      <div><dt>{quote ? "询价单价" : "页面单价"}</dt><dd>{currency(quote?.price ?? supplier.listPrice)}</dd></div>
      <div><dt>起订量</dt><dd>{quote?.moq ?? supplier.listMoq}<small> 套</small></dd></div>
      <div><dt>交期</dt><dd>{quote ? <>{quote.lead}<small> 天</small></> : "—"}</dd></div>
      <div><dt>运费</dt><dd>{quote ? currency(quote.freight) : "—"}</dd></div>
    </dl>
    <div className="supplier-meta">
      {supplier.round > 0 && <span>第 {supplier.round} 轮</span>}
      {saving > 0 && <span className="good"><ArrowDownRight size={14} />较页面低 {currency(saving)}</span>}
      {supplier.quoteQuantity && <span>报价数量 {supplier.quoteQuantity} 套</span>}
      {quote && <span>实测 {quote.specs}</span>}
      {supplier.url && <a href={supplier.url} target="_blank" rel="noreferrer">商品链接 <ExternalLink size={12} /></a>}
    </div>
    {difference !== null && difference > threshold && <div className="notice warning"><TriangleAlert size={16} />较其他同款报价均价偏离 {Math.round(difference)}%，建议重询</div>}
    <div className="supplier-actions">
      <button className="button secondary small" onClick={onConversation}><MessageCircle size={15} />询价记录</button>
      {supplier.compared ? <Pill tone="blue"><Check size={13} />已加入比价</Pill> : <button className="button soft small" onClick={onCompare}><Plus size={15} />加入比价</button>}
    </div>
  </article>;
}

function Conversation({ supplier, product, now, timeout, quantity, threshold, onBack, onSend, onCorrect }: {
  supplier: Supplier; product: Product; now: number; timeout: number; quantity: number; threshold: number;
  onBack: () => void; onSend: (text: string) => void; onCorrect: (quote: Quote & { quantity: number }) => void;
}) {
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  const shortcuts = ["能再便宜点吗？", `起订量能降到 ${quantity} 套吗？`, `${quantity} 套能到多少钱？`, "可以先寄个样品吗？", "交期能提前到 7 天吗？"];
  const difference = deviation(supplier, product.suppliers);
  return <section className="detail-section">
    <button className="text-button self-start" onClick={onBack}><ArrowLeft size={16} />返回货源详情</button>
    <div className="section-row"><h3>{supplier.name}</h3><Pill dot tone={supplier.quote ? "green" : "neutral"}>{supplierStatus(supplier, timeout, now)}</Pill></div>
    <div className="history-card">
      <div className="section-row"><h4>价格历史</h4>
        {supplier.messages.some(message => message.sender === "供应商") && <button className="text-button" onClick={() => setEditing(current => !current)}>{editing ? "取消修正" : supplier.quote ? "修正报价" : "补录报价"}</button>}
      </div>
      <ul><li><span>页面原价</span><strong>{currency(supplier.listPrice)}</strong></li>
        {[...supplier.pricingHistory].reverse().map((entry, index) => <li key={`${entry.at}-${index}`}><span>{entry.source}{entry.quantity ? ` · ${entry.quantity} 套` : ""} · {dateTime(entry.at)}</span><strong>{currency(entry.price)}</strong></li>)}
      </ul>
    </div>
    {editing && <QuoteForm quantity={supplier.draft?.quantity ?? supplier.quoteQuantity ?? initialQuantity(supplier) ?? quantity}
      initial={supplier.draft?.fields ?? supplier.quote ?? { price: supplier.listPrice, moq: supplier.listMoq }} onSave={quote => { onCorrect(quote); setEditing(false); }} />}
    {difference !== null && difference > threshold && <div className="notice warning"><TriangleAlert size={16} />报价偏离同款均价 {Math.round(difference)}%，可向供应商确认</div>}
    <h4 className="section-label">完整对话</h4>
    <div className="conversation-log" aria-live="polite">
      {supplier.messages.length ? supplier.messages.map((message, index) => <div className={`message ${message.sender === "供应商" ? "incoming" : "outgoing"}`} key={`${message.at}-${index}`}>
        <div>{message.sender} <span>{timeOnly(message.at)}</span></div><p>{message.text}</p>
      </div>) : <Empty>暂无询价记录</Empty>}
    </div>
    {canInquire(product) && supplier.lastSent ? <form className="form-stack compose" onSubmit={event => {
      event.preventDefault();
      if (!text.trim() || supplier.pending) return;
      onSend(text);
      setText("");
    }}>
      <div className="shortcuts">{shortcuts.map(question => <button key={question} type="button" className="button secondary small" onClick={() => setText(question)}>{question}</button>)}</div>
      <label className="field"><span className="sr-only">追问内容</span><textarea rows={2} value={text} maxLength={1000} onChange={event => setText(event.target.value)} placeholder="输入想追问的问题" /></label>
      <div className="form-actions"><button className="button primary" disabled={!text.trim() || Boolean(supplier.pending)} type="submit">
        {supplier.pending ? <Clock3 size={16} /> : <Sparkles size={16} />}{supplier.pending ? "等待模拟回复" : "经 AI 发送"}
      </button></div>
    </form> : <div className="notice"><ClipboardCheck size={17} />{canInquire(product) ? "首轮询价后可继续追问" : "商品已核对，询价已结束"}</div>}
  </section>;
}

function QuoteForm({ initial, quantity, onSave }: { initial: Partial<Quote>; quantity: number; onSave: (quote: Quote & { quantity: number }) => void }) {
  const fields = [
    { key: "price", label: "单价（¥）", min: 0.01, step: "0.01" },
    { key: "moq", label: "起订量（套）", min: 1, step: "1" },
    { key: "lead", label: "交期（天）", min: 0, step: "1" },
    { key: "freight", label: "运费（¥）", min: 0, step: "0.01" },
  ] as const;
  return <form className="form-stack inline-form" onSubmit={event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const specs = String(form.get("specs")).trim();
    if (!specs) return;
    onSave({ quantity: Number(form.get("quantity")), price: Number(form.get("price")), moq: Number(form.get("moq")), lead: Number(form.get("lead")), freight: Number(form.get("freight")), specs });
  }}>
    <NumberField label="本次报价数量（套）" name="quantity" defaultValue={quantity} min={1} required />
    <div className="form-grid">{fields.map(field => <NumberField key={field.key} name={field.key} label={field.label} min={field.min} step={field.step} defaultValue={initial[field.key]} required />)}</div>
    <label className="field"><span>实测规格</span><input name="specs" defaultValue={initial.specs} required /></label>
    <div className="form-actions"><button className="button primary small" type="submit">保存报价</button></div>
  </form>;
}

function AddSupplier({ onAdd }: { onAdd: (supplier: Supplier) => void }) {
  const [error, setError] = useState("");
  return <form className="form-stack inline-form" onSubmit={event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    const url = String(form.get("url")).trim();
    if (!name) { setError("请输入供应商名称"); return; }
    if (url && !/^https?:\/\//i.test(url)) { setError("请输入 HTTP 或 HTTPS 商品链接"); return; }
    onAdd({
      id: globalThis.crypto?.randomUUID?.() ?? `manual-${Date.now()}-${Math.random().toString(36).slice(2)}`, name, url, location: "人工添加", level: "待核实",
      listPrice: Number(form.get("price")), listMoq: Number(form.get("moq")), round: 0, compared: false, messages: [], pricingHistory: [],
    });
  }}>
    <label className="field"><span>供应商名称</span><input name="name" required maxLength={80} /></label>
    <label className="field"><span>商品链接（选填）</span><input name="url" type="url" placeholder="https://" /></label>
    <div className="form-grid">
      <NumberField label="页面单价（¥）" name="price" min={0.01} step="0.01" required />
      <NumberField label="页面起订量" name="moq" min={1} defaultValue={100} required />
    </div>
    {error && <div className="notice warning" role="alert">{error}</div>}
    <div className="form-actions"><button className="button primary small" type="submit">保存货源</button></div>
  </form>;
}
