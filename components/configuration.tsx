"use client";

import { useState } from "react";
import { messageText, questions, type Collection, type Product, type Settings, type Template } from "@/lib/workspace";
import { NumberField } from "./ui";

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="toggle-row">
    <span>{label}</span>
    <input type="checkbox" role="switch" checked={checked} onChange={event => onChange(event.target.checked)} />
    <span className="toggle-ui" aria-hidden="true" />
  </label>;
}

export function TemplateForm({ initial, product, settings, onSave }: { initial: Template; product: Product; settings: Settings; onSave: (value: Template) => void }) {
  const [value, setValue] = useState(initial);
  const patch = (change: Partial<Template>) => setValue(current => ({ ...current, ...change }));
  return <form className="form-stack" onSubmit={event => { event.preventDefault(); onSave(value); }}>
    <div className="form-grid toggle-grid">
      <Toggle label="自动询价" checked={value.auto} onChange={auto => patch({ auto })} />
      <Toggle label="话术包含规格" checked={value.specs} onChange={specs => patch({ specs })} />
      <Toggle label="定制 Logo" checked={value.logo} onChange={logo => patch({ logo })} />
      <Toggle label="要求含税" checked={value.tax} onChange={tax => patch({ tax })} />
    </div>
    <div className="form-grid">
      <NumberField label="询价数量（套）" min={1} placeholder={String(settings.quantity)} value={value.quantity ?? ""} onChange={event => patch({ quantity: event.target.value ? event.target.valueAsNumber : null })} hint="留空时使用找款配置的首批量" />
      <NumberField label="期望交期（天）" required min={1} value={value.delivery || ""} onChange={event => patch({ delivery: Number(event.target.value) })} />
      <label className="field"><span>包装要求</span><input value={value.packaging} onChange={event => patch({ packaging: event.target.value })} /></label>
      <label className="field"><span>样品要求</span><input value={value.sample} onChange={event => patch({ sample: event.target.value })} /></label>
    </div>
    <fieldset className="field">
      <legend>要问的项</legend>
      <div className="check-grid">
        {questions.map(question => <label key={question} className="check-option">
          <input type="checkbox" checked={value.questions.includes(question)} onChange={event => patch({
            questions: event.target.checked ? questions.filter(item => item === question || value.questions.includes(item)) : value.questions.filter(item => item !== question),
          })} />{question}
        </label>)}
      </div>
    </fieldset>
    <NumberField label="超时时长（小时）" required min={1} value={value.timeout || ""} onChange={event => patch({ timeout: Number(event.target.value) })} />
    <label className="field"><span>自定义话术</span>
      <textarea rows={3} placeholder="留空时自动生成" value={value.script} onChange={event => patch({ script: event.target.value })} />
      <small>{"可用变量 {商品} {数量} {规格}"}</small>
    </label>
    <div className="message-preview"><strong>话术预览</strong><p>{messageText(product, value, settings)}</p></div>
    <div className="form-actions"><button className="button primary" type="submit">保存询价模板</button></div>
  </form>;
}

export function SettingsForm({ initial, onSave }: { initial: Settings; onSave: (value: Settings) => void }) {
  const [value, setValue] = useState(initial);
  const fields = [
    { key: "limit", label: "最多候选货源（家）", min: 1, max: 8 },
    { key: "quantity", label: "首批量（套）", min: 1 },
    { key: "deviation", label: "报价偏差阈值（%）", min: 1, max: 100 },
    { key: "margin", label: "利润率红线（%）", min: 0, max: 100 },
  ] as const;
  return <form className="form-stack" onSubmit={event => { event.preventDefault(); onSave(value); }}>
    <div className="form-grid">
      {fields.map(field => <NumberField key={field.key} label={field.label} required min={field.min}
        max={"max" in field ? field.max : undefined} value={Number.isNaN(value[field.key]) ? "" : value[field.key]}
        onChange={event => setValue({ ...value, [field.key]: event.target.valueAsNumber })} />)}
    </div>
    <div className="form-actions"><button className="button primary" type="submit">保存找款配置</button></div>
  </form>;
}

export function CollectionForm({ initial, onSave }: { initial: Collection; onSave: (value: Collection) => void }) {
  const [value, setValue] = useState(initial);
  return <form className="form-stack" onSubmit={event => { event.preventDefault(); onSave(value); }}>
    <label className="field"><span>亚马逊数据源</span><select value={value.source} onChange={event => setValue({ ...value, source: event.target.value as Collection["source"] })}>
      <option>SIF + Keepa</option><option>SIF</option><option>Keepa</option>
    </select></label>
    <div className="form-grid">
      <NumberField label="最低售价（USD）" min={0} step="0.01" required defaultValue={value.minPrice} onChange={event => setValue({ ...value, minPrice: event.target.valueAsNumber })} />
      <NumberField label="最低月销量" min={0} required defaultValue={value.minSales} onChange={event => setValue({ ...value, minSales: event.target.valueAsNumber })} />
    </div>
    <div className="form-actions"><button className="button primary" type="submit">保存采集模板</button></div>
  </form>;
}
