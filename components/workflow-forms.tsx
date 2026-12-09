"use client";

import { useState } from "react";
import { Check, Sparkles, TriangleAlert } from "lucide-react";
import { calculateProfit, createCandidates, currency, estimatePricing, type Pricing, type Product, type Settings } from "@/lib/workspace";
import { NumberField, Pill, ProductIdentity } from "./ui";

export function ReviewPanel({ product, settings, onDecide }: { product: Product; settings: Settings; onDecide: (approved: boolean) => void }) {
  const match = createCandidates(product, 1)[0];
  const estimate = calculateProfit({ ...estimatePricing(product, settings.quantity), purchase: match.listPrice });
  return <div className="form-stack">
    <ProductIdentity product={product} />
    <div className="inline-form review-card">
      <h3><Sparkles size={18} /> AI 选款分析</h3>
      <dl>
        <div><dt>优势</dt><dd>亚马逊月销量约 {product.sales} 件，同规格商品可匹配供应商。</dd></div>
        <div><dt>风险</dt><dd>页面规格与实际商品可能存在差异，需核对实测规格与起订量。</dd></div>
        <div><dt>最接近货源</dt><dd>{match.name} · {currency(match.listPrice)}</dd></div>
        <div><dt>初步利润率</dt><dd>{estimate.margin.toFixed(1)}%</dd></div>
      </dl>
    </div>
    <div className="form-actions">
      <button className="button secondary" onClick={() => onDecide(false)}>驳回</button>
      <button className="button primary" onClick={() => onDecide(true)}><Check size={16} />通过并找款</button>
    </div>
  </div>;
}

export function PricingPanel({ product, settings, onConfirm }: { product: Product; settings: Settings; onConfirm: (pricing: Pricing) => void }) {
  const [value, setValue] = useState(product.pricing ?? estimatePricing(product, settings.quantity));
  const [accepted, setAccepted] = useState(false);
  const profit = calculateProfit(value);
  const below = profit.margin < settings.margin;
  const fields = [
    { key: "sale", label: "售价（¥）", min: 0.01 },
    { key: "purchase", label: "采购单价（¥）", min: 0 },
    { key: "freight", label: "国内运费 / 件（¥）", min: 0 },
    { key: "inbound", label: "头程运费 / 件（¥）", min: 0 },
    { key: "fba", label: "FBA 履约费（¥）", min: 0 },
    { key: "rate", label: "平台费率（%）", min: 0, max: 100 },
  ] as const;
  return <form className="form-stack" onSubmit={event => {
    event.preventDefault();
    if (!below || accepted) onConfirm({ ...value, confirmed: true });
  }}>
    <ProductIdentity product={product} />
    <p className="muted text-sm">{product.purchaseQuantity && `采购 ${product.purchaseQuantity} 套。 `}金额按人民币估算，亚马逊参考售价按模拟汇率 7.20 折算。</p>
    <div className="form-grid">{fields.map(field => <NumberField key={field.key} label={field.label} min={field.min}
      max={"max" in field ? field.max : undefined} step="0.01" required disabled={Boolean(product.launch)}
      value={Number.isNaN(value[field.key]) ? "" : value[field.key]}
      onChange={event => { setAccepted(false); setValue({ ...value, [field.key]: event.target.valueAsNumber }); }} />)}</div>
    <dl className="pricing-totals">
      <div><dt>平台费</dt><dd>{currency(profit.platformFee)}</dd></div>
      <div><dt>总成本</dt><dd>{currency(profit.cost)}</dd></div>
      <div><dt>单件利润</dt><dd>{currency(profit.profit)}</dd></div>
      <div><dt>利润率</dt><dd className={below ? "warn" : "good"}>{profit.margin.toFixed(1)}%</dd></div>
    </dl>
    {below && !product.launch && <div className="notice warning"><TriangleAlert size={17} /><label className="check-option">
      <input type="checkbox" checked={accepted} onChange={event => setAccepted(event.target.checked)} />低于 {settings.margin}% 红线，仍确认此售价
    </label></div>}
    {!product.launch && <div className="form-actions"><button className="button primary" type="submit" disabled={below && !accepted}>确认售价</button></div>}
  </form>;
}

const launchSteps = ["SKU 建档", "素材制作", "上架"];

export function LaunchPanel({ product, onLaunch, onAdvance }: { product: Product; onLaunch: (store: string, owner: string) => void; onAdvance: () => void }) {
  if (product.launch) {
    const current = product.launch;
    return <div className="form-stack">
      <ProductIdentity product={product} />
      <div className="check-info"><div><span>店铺</span><strong>{current.store}</strong></div><div><span>运营负责人</span><strong>{current.owner}</strong></div></div>
      <ol className="launch-list">{launchSteps.map((step, index) => <li key={step}>
        <span className={index < current.step ? "done" : ""}>{index < current.step ? <Check size={16} /> : index + 1}</span>
        <strong>{step}</strong>
        <Pill tone={index < current.step ? "green" : index === current.step ? "blue" : "neutral"}>{index < current.step ? "已完成" : index === current.step ? "进行中" : "待开始"}</Pill>
      </li>)}</ol>
      {current.step < launchSteps.length && <div className="form-actions"><button className="button primary" onClick={onAdvance}>完成{launchSteps[current.step]}</button></div>}
    </div>;
  }
  return <form className="form-stack" onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const store = String(data.get("store")).trim();
    const owner = String(data.get("owner")).trim();
    if (store && owner) onLaunch(store, owner);
  }}>
    <ProductIdentity product={product} />
    <label className="field"><span>店铺</span><input name="store" placeholder="如 Amazon 美国站" required maxLength={60} pattern=".*\S.*" /></label>
    <label className="field"><span>运营负责人</span><input name="owner" placeholder="输入运营负责人姓名" required maxLength={30} pattern=".*\S.*" /></label>
    <div className="form-actions"><button className="button primary" type="submit">确认启动上新</button></div>
  </form>;
}
